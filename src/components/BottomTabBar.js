import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Sora_600SemiBold } from '@expo-google-fonts/sora/600SemiBold';
import { Sora_700Bold } from '@expo-google-fonts/sora/700Bold';
import { useFonts } from 'expo-font';
import { vibrate } from '../services/settings';
import PressableScale from './PressableScale';
import { SPRING } from '../constants/motion';
import {
  FONT_SEMI,
  FONT_BOLD,
  SURFACE_LIGHT,
  ACCENT,
  WHITE,
  TEXT_MUTED,
  ERROR,
} from '../constants/palette';

const INDICATOR_WIDTH = 32;
const BAR_HEIGHT = Platform.OS === 'ios' ? 84 : 66;

// Screens where the bar is visible, and the tab index of each one
const TAB_INDEX = { Home: 0, Friends: 1, Rooms: 2, Settings: 3, About: 3, Ranking: 3 };

function TabItem({ icon, activeIcon, label, active, onPress }) {
  const scale = useSharedValue(1);
  const isFirst = React.useRef(true);

  // The icon gives a small pop when the tab becomes active
  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    if (active) {
      scale.value = 0.8;
      scale.value = withSpring(1, SPRING.pop);
    }
  }, [active]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <PressableScale onPress={onPress} wrapStyle={{ flex: 1 }} style={styles.tabItem} scale={0.92}>
      <Animated.View style={iconStyle}>
        <Ionicons name={active ? activeIcon : icon} size={25} color={active ? WHITE : TEXT_MUTED} />
      </Animated.View>
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </PressableScale>
  );
}

function SheetItem({ icon, label, color = WHITE, onPress }) {
  return (
    <PressableScale style={styles.sheetItem} onPress={onPress} scale={0.98}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={[styles.sheetText, { color }]}>{label}</Text>
    </PressableScale>
  );
}

export default function BottomTabBar({ currentRoute, onNavigate, onSignOut }) {
  const [fontsLoaded] = useFonts({ Sora_600SemiBold, Sora_700Bold });
  const [barWidth, setBarWidth] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const visible = TAB_INDEX[currentRoute] !== undefined;
  const routeIndex = visible ? TAB_INDEX[currentRoute] : 0;
  const activeIndex = menuOpen ? 3 : routeIndex;
  const accountActive =
    menuOpen || currentRoute === 'Settings' || currentRoute === 'About' || currentRoute === 'Ranking';

  const itemWidth = barWidth > 0 ? barWidth / 4 : 0;

  const indicatorIndex = useSharedValue(0);
  const enter = useSharedValue(0);
  const menu = useSharedValue(0);

  // The top indicator slides to the active tab
  useEffect(() => {
    indicatorIndex.value = withSpring(activeIndex, SPRING.snappy);
  }, [activeIndex]);

  // The bar slides up when visible and down when hidden (login, game, chat, profile)
  useEffect(() => {
    if (!visible) setMenuOpen(false);
    enter.value = withSpring(visible ? 1 : 0, SPRING.soft);
  }, [visible]);

  // Account sheet open/close
  useEffect(() => {
    menu.value = withSpring(menuOpen ? 1 : 0, SPRING.soft);
  }, [menuOpen]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorIndex.value * itemWidth + (itemWidth - INDICATOR_WIDTH) / 2 }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(enter.value, [0, 1], [BAR_HEIGHT + 40, 0]) }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(menu.value, [0, 1], [0, 1], Extrapolation.CLAMP),
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(menu.value, [0, 1], [420, 0], Extrapolation.CLAMP) }],
  }));

  function goTo(routeName) {
    vibrate(15);
    setMenuOpen(false);
    onNavigate(routeName);
  }

  function toggleMenu() {
    vibrate(15);
    setMenuOpen(!menuOpen);
  }

  if (!fontsLoaded) return null;

  return (
    <>
      {/* Dark backdrop: closes the sheet when tapped */}
      <Animated.View
        pointerEvents={menuOpen ? 'auto' : 'none'}
        style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} />
      </Animated.View>

      {/* Account sheet */}
      <Animated.View
        pointerEvents={menuOpen ? 'auto' : 'none'}
        style={[styles.sheet, sheetStyle]}
      >
        <View style={styles.sheetHandle} />
        <SheetItem icon="person-outline" label="Perfil" onPress={() => goTo('Profile')} />
        <SheetItem icon="trophy-outline" label="Ranking" onPress={() => goTo('Ranking')} />
        <SheetItem icon="settings-outline" label="Ajustes" onPress={() => goTo('Settings')} />
        <SheetItem icon="information-circle-outline" label="Sobre" onPress={() => goTo('About')} />
        <View style={styles.sheetDivider} />
        <SheetItem
          icon="log-out-outline"
          label="Sair"
          color={ERROR}
          onPress={() => {
            setMenuOpen(false);
            onSignOut();
          }}
        />
      </Animated.View>

      {/* Fixed bar */}
      <Animated.View
        pointerEvents={visible ? 'auto' : 'none'}
        style={[styles.bar, barStyle]}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      >
        <Animated.View style={[styles.indicator, indicatorStyle]} />
        <TabItem
          icon="game-controller-outline"
          activeIcon="game-controller"
          label="Jogos"
          active={!menuOpen && currentRoute === 'Home'}
          onPress={() => goTo('Home')}
        />
        <TabItem
          icon="people-outline"
          activeIcon="people"
          label="Amigos"
          active={!menuOpen && currentRoute === 'Friends'}
          onPress={() => goTo('Friends')}
        />
        <TabItem
          icon="albums-outline"
          activeIcon="albums"
          label="Salas"
          active={!menuOpen && currentRoute === 'Rooms'}
          onPress={() => goTo('Rooms')}
        />
        <TabItem
          icon="person-circle-outline"
          activeIcon="person-circle"
          label="Conta"
          active={accountActive}
          onPress={toggleMenu}
        />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BAR_HEIGHT,
    flexDirection: 'row',
    backgroundColor: '#120C24',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingBottom: Platform.OS === 'ios' ? 18 : 0,
    zIndex: 20,
  },
  indicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: INDICATOR_WIDTH,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: ACCENT,
  },
  tabItem: { alignItems: 'center', justifyContent: 'center', gap: 2, height: '100%' },
  tabLabel: { fontFamily: FONT_SEMI, color: TEXT_MUTED, fontSize: 11 },
  tabLabelActive: { color: WHITE, fontFamily: FONT_BOLD },

  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)', zIndex: 10 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: BAR_HEIGHT,
    backgroundColor: SURFACE_LIGHT,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 12,
    paddingBottom: 8,
    zIndex: 15,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginTop: 10,
    marginBottom: 6,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  sheetText: { fontFamily: FONT_SEMI, fontSize: 15 },
  sheetDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 4,
    marginHorizontal: 12,
  },
});