import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Animated,
  Pressable,
  Platform,
  RefreshControl,
  Modal,
  Image,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Rajdhani_600SemiBold } from '@expo-google-fonts/rajdhani/600SemiBold';
import { Rajdhani_700Bold } from '@expo-google-fonts/rajdhani/700Bold';
import { useFonts } from 'expo-font';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { TOKEN_KEY } from '../services/api';
import { vibrate } from '../services/settings';
import {
  listFriends,
  listPending,
  searchUsers,
  sendFriendRequest,
  respondToRequest,
} from '../services/friends';
import { colorFor, statusInfo, OFFLINE_DOT } from '../services/friendHelpers';
import { showAlert } from '../components/AppModal';
import PressableScale from '../components/PressableScale';
import FadeIn from '../components/FadeIn';
import AnimatedRow from '../components/AnimatedRow';
import EmptyState from '../components/EmptyState';
import {
  FONT_SEMI,
  FONT_BOLD,
  BG_TOP,
  BG_BOTTOM,
  SURFACE,
  SURFACE_LIGHT,
  ACCENT,
  BUTTON_PURPLE,
  WHITE,
  TEXT_MUTED,
  GREEN,
  ERROR,
} from '../constants/palette';

const NATIVE = Platform.OS !== 'web';

// Cor usada só nesta tela
const REQUEST_BG = '#352C5E';

// Brilho roxo: no Android (elevation) vira mancha escura, então só usamos nas outras plataformas
const GLOW =
  Platform.OS === 'android'
    ? {}
    : {
        shadowColor: ACCENT,
        shadowOpacity: 0.5,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 0 },
      };

const STATUS_ORDER = { playing: 0, online: 1, offline: 2 };

// Avatar: foto (se tiver) ou inicial, com anel colorido e ponto quando está online/jogando
function Avatar({ name, size = 42, info, photo }) {
  const color = colorFor(name);
  const offline = info && info.dot === OFFLINE_DOT;
  const ring = info && !offline;
  return (
    <View style={{ width: size, height: size, flexShrink: 0 }}>
      <View
        style={[
          styles.avatar,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color + (offline ? '18' : '30'),
            borderColor: ring ? color : color + (offline ? '33' : '66'),
            borderWidth: ring ? 2.5 : 1.5,
          },
        ]}
      >
        {photo ? (
          <Image
            source={{ uri: photo }}
            style={{ width: size, height: size, opacity: offline ? 0.6 : 1 }}
            resizeMode="cover"
            onError={(e) => console.log('IMG ERROR:', photo, e.nativeEvent?.error)}
          />
        ) : (
          <Text
            style={[
              styles.avatarText,
              { color, fontSize: Math.round(size * 0.48), opacity: offline ? 0.55 : 1 },
            ]}
          >
            {(name || '?').trim().charAt(0).toUpperCase()}
          </Text>
        )}
      </View>
      {info && <View style={[styles.onlineDot, { backgroundColor: info.dot }]} />}
    </View>
  );
}

// Section title with a counter (same look in every section)
function SectionHeader({ title, count, highlight, onPress, open }) {
  const content = (
    <View style={styles.sectionHeader}>
      <Text style={styles.section}>{title}</Text>
      <View style={[styles.badge, highlight && styles.badgeHighlight]}>
        <Text style={[styles.badgeText, !highlight && { color: TEXT_MUTED }]}>{count}</Text>
      </View>
      {onPress && (
        <View style={styles.chevronWrap}>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={TEXT_MUTED} />
        </View>
      )}
    </View>
  );
  if (!onPress) return content;
  return <Pressable onPress={onPress}>{content}</Pressable>;
}

function AddButton({ sent, onPress }) {
  const scale = useRef(new Animated.Value(1)).current;
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (sent) {
      scale.setValue(0.7);
      Animated.spring(scale, { toValue: 1, useNativeDriver: NATIVE, speed: 14, bounciness: 20 }).start();
    }
  }, [sent]);

  return (
    <PressableScale onPress={onPress} disabled={sent} scale={0.88}>
      <Animated.View style={[styles.button, sent && styles.buttonSent, { transform: [{ scale }] }]}>
        {sent && <Ionicons name="checkmark" size={16} color={GREEN} />}
        <Text style={[styles.buttonText, sent && { color: GREEN }]}>{sent ? 'Enviado' : 'Adicionar'}</Text>
      </Animated.View>
    </PressableScale>
  );
}

function InfoStat({ icon, value, label }) {
  return (
    <View style={styles.infoStat}>
      <Ionicons name={icon} size={20} color={ACCENT} />
      <Text style={styles.infoStatValue}>{value}</Text>
      <Text style={styles.infoStatLabel}>{label}</Text>
    </View>
  );
}

export default function FriendsScreen({ navigation }) {
  const [fontsLoaded] = useFonts({ Rajdhani_600SemiBold, Rajdhani_700Bold });

  const [loggedIn, setLoggedIn] = useState(true);
  const [friends, setFriends] = useState([]);
  const [pending, setPending] = useState([]);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pendingOpen, setPendingOpen] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [animKey, setAnimKey] = useState(0);
  const [selected, setSelected] = useState(null);
  const [userStats, setUserStats] = useState({ matches: '-', rank: '-' });

  const focusAnim = useRef(new Animated.Value(0)).current;
  const searchTimer = useRef(null);

  async function load() {
    try {
      const list = await listFriends();
      console.log('FRIENDS AVATARS:', list.map((f) => [f.username, f.avatar]));
      setFriends(list);
      setPending(await listPending());
    } catch (e) {
      console.log('LOAD ERROR:', e?.response?.status, e?.response?.data, e?.message);
    }
  }

  useEffect(() => {
    async function start() {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) {
        setLoggedIn(false);
        return;
      }
      load();
    }
    start();
  }, []);

  async function onRefresh() {
    setRefreshing(true);
    vibrate(20);
    await load();
    setAnimKey((k) => k + 1);
    setRefreshing(false);
  }

  function handleSearch(text) {
    setSearch(text);
    clearTimeout(searchTimer.current);
    if (text.trim().length < 2) {
      setResults([]);
      return;
    }
    searchTimer.current = setTimeout(async () => {
      try {
        const list = await searchUsers(text.trim());
        setResults(list.map((u) => ({ ...u, requestSent: u.relation === 'sent' })));
      } catch (e) {
        console.log('SEARCH ERROR:', e?.response?.status, e?.response?.data, e?.message);
        showAlert('Busca', e?.response?.data?.message || 'Não foi possível buscar usuários.');
      }
    }, 350);
  }

  function toggleSearch() {
    vibrate(15);
    if (searchOpen) {
      setSearchOpen(false);
      handleSearch('');
    } else {
      setSearchOpen(true);
    }
  }

  async function sendRequest(id) {
    vibrate(30);
    try {
      await sendFriendRequest(id);
      setResults((prev) =>
        prev.map((u) => (u.id === id ? { ...u, requestSent: true, relation: 'sent' } : u))
      );
    } catch (e) {
      console.log('REQUEST ERROR:', e?.response?.status, e?.response?.data, e?.message);
      showAlert('Erro', e?.response?.data?.message || 'Não foi possível enviar o convite.');
    }
  }

  async function answerRequest(id, status) {
    vibrate(30);
    try {
      await respondToRequest(id, status);
      load();
    } catch (e) {
      console.log('RESPOND ERROR:', e?.response?.status, e?.response?.data, e?.message);
    }
  }

  function displayName(user) {
    return user.username || user.name || 'User';
  }

  // Opens Rooms and creates a room for this friend
  function inviteToRoom(friend) {
    vibrate(30);
    navigation.navigate('Rooms', { invite: displayName(friend), ts: Date.now() });
  }

  // Opens the user card and loads that user's stats
  async function openUser(user, info, isFriend) {
    vibrate(15);
    setUserStats({ matches: '-', rank: '-' });
    setSelected({ user, info, isFriend });
    if (!user.username) return;
    try {
      const res = await api.get('/leaderboard/profile/' + user.username);
      const d = res.data && res.data.data;
      if (d) {
        setUserStats({
          matches: String(d.totalMatches || 0),
          rank: d.rank ? '#' + d.rank : '-',
        });
      }
    } catch (e) {}
  }

  function closeUser() {
    setSelected(null);
  }

  function focusSearch() {
    Animated.timing(focusAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
  }

  function blurSearch() {
    Animated.timing(focusAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
  }

  const searchBorder = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(142,124,240,0)', ACCENT],
  });
  const searchBackground = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [SURFACE, SURFACE_LIGHT],
  });

  const searching = search.trim() !== '';

  // Playing first, then online, then offline
  const sortedFriends = [...friends].sort(
    (a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3)
  );
  const onlineCount = friends.filter((f) => f.status === 'online' || f.status === 'playing').length;

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: BG_TOP }} />;

  const selUser = selected && selected.user;
  const selInfo = selected && selected.info;
  const selOffline = selUser && selUser.status === 'offline';

  return (
    <LinearGradient colors={[BG_TOP, BG_BOTTOM]} style={{ flex: 1 }}>
      <View style={styles.container}>
        <FadeIn style={styles.top}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Amigos</Text>
            {loggedIn && friends.length > 0 && (
              <View style={styles.summary}>
                <View style={[styles.summaryDot, onlineCount === 0 && { backgroundColor: OFFLINE_DOT }]} />
                <Text style={styles.summaryText}>
                  {onlineCount === 0 ? 'Ninguém online agora' : onlineCount + ' online agora'}
                </Text>
              </View>
            )}
          </View>
          {loggedIn && (
            <PressableScale onPress={toggleSearch} style={styles.searchToggle} scale={0.88}>
              <Ionicons name={searchOpen ? 'close' : 'search'} size={20} color={WHITE} />
            </PressableScale>
          )}
        </FadeIn>

        {!loggedIn ? (
          <EmptyState
            icon="lock-closed-outline"
            text="Entre na sua conta para ver seus amigos"
            style={styles.emptySpace}
            textStyle={styles.emptyTextCenter}
          />
        ) : (
          <>
            {searchOpen && (
              <FadeIn style={{ marginBottom: 4 }}>
                <Animated.View
                  style={[styles.search, { borderColor: searchBorder, backgroundColor: searchBackground }]}
                >
                  <Ionicons name="search" size={18} color={TEXT_MUTED} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Buscar usuários"
                    placeholderTextColor={TEXT_MUTED}
                    value={search}
                    onChangeText={handleSearch}
                    onFocus={focusSearch}
                    onBlur={blurSearch}
                    autoCapitalize="none"
                    autoFocus
                  />
                  {search !== '' && (
                    <PressableScale onPress={() => handleSearch('')} scale={0.8}>
                      <Ionicons name="close-circle" size={20} color={TEXT_MUTED} />
                    </PressableScale>
                  )}
                </Animated.View>
              </FadeIn>
            )}

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 160 }}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={WHITE}
                  colors={[BUTTON_PURPLE]}
                  progressBackgroundColor={SURFACE}
                />
              }
            >
              {searching && <SectionHeader title="Resultados" count={results.length} />}

              {searching &&
                results.map((user, i) => (
                  <AnimatedRow key={'search-' + user.id} index={i}>
                    <View style={styles.row}>
                      <Pressable onPress={() => openUser(user, null, false)} hitSlop={6}>
                        <Avatar name={displayName(user)} photo={user.avatar} />
                      </Pressable>
                      <Text style={styles.name} numberOfLines={1}>
                        {displayName(user)}
                      </Text>
                      {user.relation === 'friend' ? (
                        <Text style={styles.status}>Amigos</Text>
                      ) : user.relation === 'received' ? (
                        <Text style={styles.status}>Convite recebido</Text>
                      ) : (
                        <AddButton sent={!!user.requestSent} onPress={() => sendRequest(user.id)} />
                      )}
                    </View>
                  </AnimatedRow>
                ))}

              {searching && results.length === 0 && (
                <EmptyState
                  key="no-results"
                  icon="person-outline"
                  text="Nenhum usuário encontrado"
                  style={styles.emptySpace}
                  textStyle={styles.emptyTextCenter}
                />
              )}

              {!searching && pending.length > 0 && (
                <>
                  <SectionHeader
                    title="Pedidos"
                    count={pending.length}
                    highlight
                    open={pendingOpen}
                    onPress={() => {
                      vibrate(15);
                      setPendingOpen(!pendingOpen);
                    }}
                  />
                  {pendingOpen &&
                    pending.map((request, i) => {
                      const sender = request.sender || request.user || request;
                      const name = displayName(sender);
                      return (
                        <AnimatedRow key={'request-' + animKey + '-' + request.id} index={i}>
                          <View style={[styles.row, styles.rowRequest]}>
                            <Pressable onPress={() => openUser(sender, null, false)} hitSlop={6}>
                              <Avatar name={name} size={36} photo={sender.avatar} />
                            </Pressable>
                            <Text style={styles.name} numberOfLines={1}>
                              {name}
                            </Text>
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                              <PressableScale
                                onPress={() => answerRequest(request.id, 'accepted')}
                                style={[styles.iconButton, { backgroundColor: BUTTON_PURPLE }]}
                                scale={0.8}
                              >
                                <Ionicons name="checkmark" size={18} color={WHITE} />
                              </PressableScale>
                              <PressableScale
                                onPress={() => answerRequest(request.id, 'rejected')}
                                style={[styles.iconButton, { backgroundColor: SURFACE_LIGHT }]}
                                scale={0.8}
                              >
                                <Ionicons name="close" size={18} color={ERROR} />
                              </PressableScale>
                            </View>
                          </View>
                        </AnimatedRow>
                      );
                    })}
                </>
              )}

              {!searching && (
                <>
                  <SectionHeader title="Amigos" count={friends.length} />
                  {friends.length === 0 && (
                    <EmptyState
                      key="no-friends"
                      icon="people-outline"
                      text="Nenhum amigo ainda"
                      style={styles.emptySpace}
                      textStyle={styles.emptyTextCenter}
                    />
                  )}
                  {sortedFriends.map((friend, i) => {
                    const info = statusInfo(friend);
                    const offline = friend.status === 'offline';
                    return (
                      <AnimatedRow key={'friend-' + animKey + '-' + friend.id} index={i}>
                        <PressableScale
                          style={[styles.row, offline && styles.rowOffline]}
                          onPress={() => navigation.navigate('Chat', { friend })}
                          scale={0.97}
                        >
                          <Pressable onPress={() => openUser(friend, info, true)} hitSlop={6}>
                            <Avatar name={displayName(friend)} info={info} photo={friend.avatar} />
                          </Pressable>
                          <View style={styles.friendInfo}>
                            <Text style={styles.nameInline} numberOfLines={1}>
                              {displayName(friend)}
                            </Text>
                            {info && (
                              <Text style={[styles.status, { color: info.color }]} numberOfLines={1}>
                                {info.label}
                              </Text>
                            )}
                          </View>
                          {!offline && (
                            <PressableScale
                              onPress={() => inviteToRoom(friend)}
                              style={styles.playButton}
                              scale={0.88}
                            >
                              <Ionicons name="game-controller" size={16} color={WHITE} />
                              <Text style={styles.buttonText}>Jogar</Text>
                            </PressableScale>
                          )}
                          <Ionicons name="chatbubble-outline" size={20} color={TEXT_MUTED} />
                        </PressableScale>
                      </AnimatedRow>
                    );
                  })}
                </>
              )}
            </ScrollView>
          </>
        )}
      </View>

      {/* ---------- Cartão do usuário ---------- */}
      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={closeUser}>
        <Pressable style={styles.modalBackdrop} onPress={closeUser}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            {selUser && (
              <>
                <View style={styles.modalHandle} />
                <View style={{ alignItems: 'center' }}>
                  <Avatar name={displayName(selUser)} size={88} info={selInfo} photo={selUser.avatar} />
                  <Text style={styles.modalName} numberOfLines={1}>
                    {selUser.name || displayName(selUser)}
                  </Text>
                  {!!selUser.username && <Text style={styles.modalUsername}>@{selUser.username}</Text>}
                  {selInfo && (
                    <Text style={[styles.status, { color: selInfo.color, fontSize: 15, marginTop: 4 }]}>
                      {selInfo.label}
                    </Text>
                  )}
                </View>

                <View style={styles.infoRow}>
                  <InfoStat icon="game-controller" value={userStats.matches} label="PARTIDAS" />
                  <InfoStat icon="trophy" value={userStats.rank} label="RANKING" />
                </View>

                {selected.isFriend && (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable
                      style={[styles.modalButton, { backgroundColor: SURFACE_LIGHT }]}
                      onPress={() => {
                        const f = selUser;
                        closeUser();
                        navigation.navigate('Chat', { friend: f });
                      }}
                    >
                      <Ionicons name="chatbubble-outline" size={18} color={WHITE} />
                      <Text style={styles.buttonText}>Conversar</Text>
                    </Pressable>
                    {!selOffline && (
                      <Pressable
                        style={[styles.modalButton, { backgroundColor: BUTTON_PURPLE }]}
                        onPress={() => {
                          const f = selUser;
                          closeUser();
                          inviteToRoom(f);
                        }}
                      >
                        <Ionicons name="game-controller" size={18} color={WHITE} />
                        <Text style={styles.buttonText}>Jogar</Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 50,
  },

  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingRight: 56,
  },
  title: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 28, letterSpacing: 0.5 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: GREEN },
  summaryText: { fontFamily: FONT_SEMI, color: TEXT_MUTED, fontSize: 14 },
  searchToggle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
  },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    height: 44,
  },
  searchInput: { flex: 1, height: '100%', color: WHITE, fontFamily: FONT_SEMI, fontSize: 17 },

  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 10 },
  section: {
    fontFamily: FONT_BOLD,
    color: TEXT_MUTED,
    fontSize: 14,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: SURFACE_LIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeHighlight: {
    backgroundColor: BUTTON_PURPLE,
    ...GLOW,
  },
  badgeText: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 12 },
  chevronWrap: { flex: 1, alignItems: 'flex-end' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: SURFACE,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 14,
    height: 64,
    marginBottom: 10,
  },
  rowOffline: { opacity: 0.6 },
  rowRequest: {
    height: 54,
    borderRadius: 18,
    marginBottom: 8,
    paddingHorizontal: 12,
    backgroundColor: REQUEST_BG,
    borderColor: 'rgba(142,124,240,0.6)',
    ...GLOW,
  },

  avatar: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: { fontFamily: FONT_BOLD },
  onlineDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: SURFACE,
  },

  // Nome sozinho na linha (ocupa o espaço do meio)
  name: { flex: 1, fontFamily: FONT_BOLD, color: WHITE, fontSize: 18 },
  // Nome dentro da coluna nome + status (sem flex, para não esticar na vertical)
  friendInfo: { flex: 1, justifyContent: 'center' },
  nameInline: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 18 },
  status: { fontFamily: FONT_SEMI, color: TEXT_MUTED, fontSize: 13, marginTop: 1 },

  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BUTTON_PURPLE,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: BUTTON_PURPLE,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  buttonSent: { backgroundColor: 'rgba(74,222,128,0.14)' },
  buttonText: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 15 },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Cartão do usuário
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: BG_BOTTOM,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 36,
  },
  modalHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginBottom: 16,
  },
  modalName: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 24, marginTop: 12 },
  modalUsername: { fontFamily: FONT_SEMI, color: TEXT_MUTED, fontSize: 15 },
  infoRow: { flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 16 },
  infoStat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    backgroundColor: SURFACE,
    borderRadius: 18,
    paddingVertical: 14,
  },
  infoStatValue: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 24 },
  infoStatLabel: { fontFamily: FONT_BOLD, color: TEXT_MUTED, fontSize: 11, letterSpacing: 1 },
  modalButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 16,
  },

  // Ajustes do EmptyState compartilhado, para ficar igual ao que esta tela tinha antes
  emptySpace: { paddingTop: 50, paddingBottom: 50 },
  emptyTextCenter: { textAlign: 'center' },
});