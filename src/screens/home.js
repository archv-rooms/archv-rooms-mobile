import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  StyleSheet,
  Animated,
  Platform,
  RefreshControl,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Sora_500Medium } from '@expo-google-fonts/sora/500Medium';
import { Sora_600SemiBold } from '@expo-google-fonts/sora/600SemiBold';
import { Sora_700Bold } from '@expo-google-fonts/sora/700Bold';
import { useFonts } from 'expo-font';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { TOKEN_KEY } from '../services/api';
import { listSaves, removeSave } from '../services/saves';
import { loadProfile, DEFAULT_PROFILE } from '../services/profile';
import { vibrate } from '../services/settings';
import { Avatar } from './profile';
import PressableScale from '../components/PressableScale';
import FadeIn from '../components/FadeIn';
import GameCard from '../components/GameCard';
import GameArt from '../components/GameArt';
import SaveItem from '../components/SaveItem';
import EmptyState from '../components/EmptyState';
import {
  FONT,
  FONT_SEMI,
  FONT_BOLD,
  BG_TOP,
  BG_BOTTOM,
  SURFACE,
  ACCENT,
  BUTTON_PURPLE,
  WHITE,
  TEXT_MUTED,
  ERROR,
  consoleColor,
} from '../constants/palette';

const TABS = ['Games', 'Saves'];
const TAB_LABEL = { Games: 'Jogos', Saves: 'Saves' };
const NATIVE = Platform.OS !== 'web';

const FAVORITES_KEY = 'favoritos';
const RECENTS_KEY = 'recentes';
const MAX_RECENTS = 10;

function Section({ title, count, children }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {count !== undefined && <Text style={styles.sectionCount}>{count}</Text>}
      </View>
      {children}
    </View>
  );
}

function Hero({ game, label, onPress }) {
  const color = consoleColor(game.console);
  return (
    <PressableScale onPress={onPress} style={styles.hero} scale={0.98}>
      <GameArt game={game} style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={['rgba(10,7,20,0)', 'rgba(10,7,20,0.95)']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.heroInfo} pointerEvents="none">
        <Text style={[styles.heroLabel, { color }]}>{label}</Text>
        <Text style={styles.heroTitle} numberOfLines={2}>
          {game.title}
        </Text>
        {game.console ? (
          <View style={[styles.tag, { backgroundColor: color }]}>
            <Text style={styles.tagText}>{game.console}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.heroButton} pointerEvents="none">
        <Ionicons name="play" size={16} color={WHITE} style={{ marginLeft: 2 }} />
        <Text style={styles.heroButtonText}>{label === 'CONTINUAR' ? 'Continuar' : 'Jogar'}</Text>
      </View>
    </PressableScale>
  );
}

function Rail({ games, onPress }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 12, paddingRight: 20 }}
      style={{ marginHorizontal: -20 }}
    >
      <View style={{ width: 8 }} />
      {games.map((game) => (
        <PressableScale key={String(game.id)} onPress={() => onPress(game)} scale={0.95}>
          <View style={styles.railItem}>
            <GameArt game={game} style={styles.railCover} />
            <LinearGradient
              colors={['transparent', 'rgba(10,7,20,0.9)']}
              style={styles.railShade}
              pointerEvents="none"
            />
            <Text style={styles.railTitle} numberOfLines={2} pointerEvents="none">
              {game.title}
            </Text>
          </View>
        </PressableScale>
      ))}
    </ScrollView>
  );
}

export default function HomeScreen({ navigation }) {
  const [fontsLoaded] = useFonts({ Sora_500Medium, Sora_600SemiBold, Sora_700Bold });

  const [activeTab, setActiveTab] = useState('Games');
  const [games, setGames] = useState([]);
  const [gamesLoaded, setGamesLoaded] = useState(false);
  const [error, setError] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [favorites, setFavorites] = useState([]);
  const [recents, setRecents] = useState([]);
  const [saves, setSaves] = useState([]);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [refreshing, setRefreshing] = useState(false);
  const [tabsWidth, setTabsWidth] = useState(0);
  const [isGuest, setIsGuest] = useState(false);

  const tabAnim = useRef(new Animated.Value(0)).current;

  const gameList = Array.isArray(games) ? games : [];
  const recentGames = recents.map((id) => gameList.find((g) => g.id === id)).filter(Boolean);
  const favoriteGames = gameList.filter((g) => favorites.includes(g.id));
  const consoles = ['All', 'Favorites', ...new Set(gameList.map((g) => g.console).filter(Boolean))];

  const filtered = gameList.filter((game) => {
    const matchesName = (game.title || '').toLowerCase().includes(search.trim().toLowerCase());
    let matchesFilter = true;
    if (filter === 'Favorites') matchesFilter = favorites.includes(game.id);
    else if (filter !== 'All') matchesFilter = game.console === filter;
    return matchesName && matchesFilter;
  });

  const browsing = search.trim() !== '' || filter !== 'All';
  const heroGame = recentGames[0] || gameList[0];
  const heroLabel = recentGames[0] ? 'CONTINUAR' : 'DESTAQUE';
  const glowColor = heroGame && activeTab === 'Games' ? consoleColor(heroGame.console) : ACCENT;

  // Only one rail: recents first, otherwise favorites
  let railTitle = '';
  let railGames = [];
  if (recentGames.length > 1) {
    railTitle = 'Recentes';
    railGames = recentGames.slice(1);
  } else if (favoriteGames.length > 0) {
    railTitle = 'Favoritos';
    railGames = favoriteGames;
  }

  const tabIndex = TABS.indexOf(activeTab);
  useEffect(() => {
    Animated.spring(tabAnim, {
      toValue: tabIndex,
      useNativeDriver: NATIVE,
      tension: 180,
      friction: 16,
    }).start();
  }, [tabIndex]);

  useEffect(() => {
    async function loadSaved() {
      try {
        const savedFavorites = await AsyncStorage.getItem(FAVORITES_KEY);
        const savedRecents = await AsyncStorage.getItem(RECENTS_KEY);
        if (savedFavorites) setFavorites(JSON.parse(savedFavorites));
        if (savedRecents) setRecents(JSON.parse(savedRecents));
      } catch (e) {}
    }
    loadSaved();
  }, []);

  useFocusEffect(
    useCallback(() => {
      listSaves().then(setSaves);

      loadProfile().then((p) => {
        setProfile(p);
        AsyncStorage.getItem(TOKEN_KEY)
          .then((token) => {
            setIsGuest(!token);
            if (!token) return;
            api
              .get('/user/profile')
              .then((res) => {
                const user = res.data && res.data.data && res.data.data.user;
                if (user && user.avatar) setProfile((current) => ({ ...current, photo: user.avatar }));
              })
              .catch(() => {});
          })
          .catch(() => {});
      });
    }, [])
  );

  async function loadGames() {
    try {
      const res = await api.get('/games');
      const body = res.data;
      let result = [];
      if (Array.isArray(body)) {
        result = body;
      } else if (body && Array.isArray(body.data)) {
        result = body.data;
      } else if (body && body.data && Array.isArray(body.data.games)) {
        result = body.data.games;
      }
      setGames(result);
      setError('');
    } catch (e) {
      const message = e?.response?.data?.message || 'Não foi possível carregar os jogos.';
      setError(message);
    }
    setGamesLoaded(true);
  }

  async function refresh() {
    setRefreshing(true);
    await loadGames();
    setSaves(await listSaves());
    setRefreshing(false);
  }

  useEffect(() => {
    loadGames();
  }, []);

  function toggleSearch() {
    vibrate(10);
    if (searchOpen) {
      setSearch('');
      setFilter('All');
    }
    setSearchOpen(!searchOpen);
  }

  function toggleFavorite(id) {
    const next = favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id];
    setFavorites(next);
    AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(next)).catch(() => {});
  }

  function saveRecent(id) {
    const next = [id, ...recents.filter((r) => r !== id)].slice(0, MAX_RECENTS);
    setRecents(next);
    AsyncStorage.setItem(RECENTS_KEY, JSON.stringify(next)).catch(() => {});
  }

  async function openGame(game) {
    vibrate(10);
    try {
      let fullGame = game;
      if (!game.fileUrl) {
        const res = await api.get('/games/' + game.id);
        fullGame = res.data && res.data.data ? res.data.data : game;
      }
      saveRecent(game.id);
      navigation.navigate('Game', { game: fullGame });
    } catch (e) {
      let message = 'Não foi possível abrir o jogo.';
      if (e?.response?.data?.message) {
        message = e.response.data.message;
      }
      setError(message);
    }
  }

  function openSave(save) {
    navigation.navigate('Game', {
      game: {
        id: save.gameId,
        title: save.title,
        console: save.console,
        image: save.image,
        fileUrl: save.fileUrl,
      },
      saveId: save.id,
    });
  }

  async function deleteSave(id) {
    try {
      await removeSave(id);
      setSaves(await listSaves());
    } catch (e) {
      setError('Não foi possível apagar o save.');
    }
  }

  const tabWidth = tabsWidth > 0 ? (tabsWidth - 6) / TABS.length : 0;
  const tabTranslate = tabAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, tabWidth],
  });

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: BG_TOP }} />;

  const emptyGames = !gamesLoaded ? 'Carregando jogos...' : 'Nenhum jogo encontrado';
  const emptySaves = isGuest ? 'Crie uma conta para salvar seus jogos' : 'Nenhum save ainda';

  return (
    <LinearGradient colors={[BG_TOP, BG_BOTTOM]} style={{ flex: 1 }}>
      {/* Color glow that follows the featured game's console */}
      <LinearGradient
        colors={[glowColor + '55', 'transparent']}
        style={styles.glow}
        pointerEvents="none"
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#fff" colors={[ACCENT]} />
        }
      >
        <FadeIn style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.brand}>archv.rooms</Text>
            <Text style={styles.title}>Jogos</Text>
          </View>
          {activeTab === 'Games' && (
            <PressableScale onPress={toggleSearch} style={styles.iconButton} scale={0.88}>
              <Ionicons name={searchOpen ? 'close' : 'search'} size={22} color={WHITE} />
            </PressableScale>
          )}
          <PressableScale
            wrapStyle={styles.profileButton}
            onPress={() => navigation.navigate('Profile')}
            scale={0.88}
          >
            <Avatar profile={profile} size={44} />
          </PressableScale>
        </FadeIn>

        <View style={styles.tabs} onLayout={(e) => setTabsWidth(e.nativeEvent.layout.width)}>
          <Animated.View
            style={[styles.tabPill, { width: tabWidth, transform: [{ translateX: tabTranslate }] }]}
          />
          {TABS.map((tab) => (
            <PressableScale
              key={tab}
              wrapStyle={{ flex: 1 }}
              style={styles.tab}
              onPress={() => setActiveTab(tab)}
              scale={0.96}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {TAB_LABEL[tab]}
              </Text>
            </PressableScale>
          ))}
        </View>

        {error !== '' && <Text style={styles.error}>{error}</Text>}

        {activeTab === 'Games' ? (
          <>
            {searchOpen && (
              <FadeIn>
                <View style={styles.search}>
                  <Ionicons name="search" size={20} color={TEXT_MUTED} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Buscar jogo"
                    placeholderTextColor={TEXT_MUTED}
                    value={search}
                    onChangeText={setSearch}
                    autoCapitalize="none"
                    returnKeyType="search"
                    autoFocus
                  />
                  {search !== '' && (
                    <PressableScale onPress={() => setSearch('')} scale={0.8}>
                      <Ionicons name="close-circle" size={20} color={TEXT_MUTED} />
                    </PressableScale>
                  )}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.filters}
                  contentContainerStyle={{ gap: 8, paddingRight: 8 }}
                >
                  {consoles.map((name) => (
                    <PressableScale
                      key={name}
                      style={[styles.filter, filter === name && styles.filterActive]}
                      onPress={() => setFilter(name)}
                      scale={0.94}
                    >
                      <Text style={[styles.filterText, filter === name && styles.filterTextActive]}>
                        {name === 'All' ? 'Todos' : name === 'Favorites' ? 'Favoritos' : name}
                      </Text>
                    </PressableScale>
                  ))}
                </ScrollView>
              </FadeIn>
            )}

            {!browsing && heroGame && (
              <FadeIn delay={80}>
                <Hero game={heroGame} label={heroLabel} onPress={() => openGame(heroGame)} />
              </FadeIn>
            )}

            {!browsing && railGames.length > 0 && (
              <Section title={railTitle}>
                <Rail games={railGames} onPress={openGame} />
              </Section>
            )}

            <Section title={browsing ? 'Resultados' : 'Todos os jogos'} count={filtered.length}>
              {filtered.length > 0 ? (
                <View style={styles.grid}>
                  {filtered.map((game, i) => (
                    <GameCard
                      key={String(game.id)}
                      game={game}
                      index={i}
                      favorite={favorites.includes(game.id)}
                      onPress={() => openGame(game)}
                      onToggleFavorite={() => toggleFavorite(game.id)}
                    />
                  ))}
                </View>
              ) : (
                <View style={{ height: 240 }}>
                  <EmptyState key={emptyGames} icon="game-controller-outline" text={emptyGames} />
                </View>
              )}
            </Section>
          </>
        ) : saves.length > 0 ? (
          <View style={{ marginTop: 16 }}>
            {saves.map((save, i) => (
              <SaveItem
                key={save.id}
                save={save}
                index={i}
                onPress={() => openSave(save)}
                onDelete={() => deleteSave(save.id)}
              />
            ))}
          </View>
        ) : (
          <View style={{ height: 320 }}>
            <EmptyState key={emptySaves} icon="save-outline" text={emptySaves} />
          </View>
        )}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 320 },
  content: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 50,
    paddingBottom: 150,
  },

  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  brand: { fontFamily: FONT_SEMI, color: TEXT_MUTED, fontSize: 13, letterSpacing: 0.5 },
  title: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 30, lineHeight: 40 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  profileButton: { marginLeft: 0 },

  tabs: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 3,
  },
  tabPill: {
    position: 'absolute',
    top: 3,
    left: 3,
    bottom: 3,
    borderRadius: 10,
    backgroundColor: BUTTON_PURPLE,
  },
  tab: { alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: 10 },
  tabText: { fontFamily: FONT_SEMI, color: TEXT_MUTED, fontSize: 14 },
  tabTextActive: { color: WHITE, fontFamily: FONT_BOLD },

  error: { fontFamily: FONT, color: ERROR, fontSize: 13, marginTop: 12 },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    height: 46,
    marginTop: 12,
  },
  searchInput: { flex: 1, height: '100%', color: WHITE, fontFamily: FONT_SEMI, fontSize: 14 },

  filters: { flexGrow: 0, marginTop: 12 },
  filter: {
    paddingHorizontal: 16,
    minHeight: 38,
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: SURFACE,
  },
  filterActive: { backgroundColor: ACCENT },
  filterText: { fontFamily: FONT_SEMI, color: TEXT_MUTED, fontSize: 13 },
  filterTextActive: { color: WHITE, fontFamily: FONT_BOLD },

  hero: {
    height: 230,
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 16,
    backgroundColor: SURFACE,
  },
  heroInfo: { position: 'absolute', left: 16, right: 130, bottom: 16 },
  heroLabel: { fontFamily: FONT_BOLD, fontSize: 11, letterSpacing: 1.5 },
  heroTitle: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 20, lineHeight: 26, marginTop: 2 },
  heroButton: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: BUTTON_PURPLE,
  },
  heroButtonText: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 14 },
  tag: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 1,
    marginTop: 6,
  },
  tagText: { fontFamily: FONT_BOLD, color: '#0A0714', fontSize: 11, letterSpacing: 0.5 },

  section: { marginTop: 24 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 12 },
  sectionTitle: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 18 },
  sectionCount: { fontFamily: FONT_SEMI, color: TEXT_MUTED, fontSize: 13 },

  railItem: { width: 130, height: 170, borderRadius: 14, overflow: 'hidden', backgroundColor: SURFACE },
  railCover: { width: '100%', height: '100%' },
  railShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  railTitle: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    fontFamily: FONT_BOLD,
    color: WHITE,
    fontSize: 12,
    lineHeight: 15,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
});