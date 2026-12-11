import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Platform, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import PressableScale from './PressableScale';
import HeartButton from './HeartButton';
import GameArt from './GameArt';
import {
  FONT_BOLD,
  SURFACE,
  BUTTON_PURPLE,
  WHITE,
  consoleColor,
} from '../constants/palette';

const NATIVE = Platform.OS !== 'web';

export default function GameCard({ game, index, favorite, onPress, onToggleFavorite }) {
  const enter = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(Math.min(index, 8) * 45),
      Animated.spring(enter, { toValue: 1, useNativeDriver: NATIVE, tension: 120, friction: 12 }),
    ]).start();
  }, []);

  const color = consoleColor(game.console);

  return (
    <Animated.View
      style={[
        styles.cardWrap,
        {
          opacity: enter.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
            { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
          ],
        },
      ]}
    >
      <PressableScale onPress={onPress} style={styles.card} scale={0.97}>
        <View style={styles.thumb}>
          <GameArt game={game} style={StyleSheet.absoluteFill} />

          <LinearGradient
            colors={['transparent', 'rgba(10,7,20,0.92)']}
            style={styles.thumbShade}
            pointerEvents="none"
          />

          <View style={styles.info} pointerEvents="none">
            {game.console ? (
              <View style={[styles.tag, { backgroundColor: color }]}>
                <Text style={styles.tagText}>{game.console}</Text>
              </View>
            ) : null}
            <Text style={styles.cardTitle} numberOfLines={2}>
              {game.title}
            </Text>
          </View>

          <View style={styles.play} pointerEvents="none">
            <Ionicons name="play" size={13} color={WHITE} style={{ marginLeft: 2 }} />
          </View>

          <HeartButton favorite={favorite} onPress={onToggleFavorite} />
        </View>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardWrap: { width: '48%', marginBottom: 14 },
  card: { backgroundColor: SURFACE, borderRadius: 16, overflow: 'hidden' },
  thumb: { width: '100%', aspectRatio: 0.78 },
  thumbShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  info: { position: 'absolute', left: 10, right: 44, bottom: 10 },
  tag: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 1,
    marginBottom: 4,
  },
  tagText: { fontFamily: FONT_BOLD, color: '#0A0714', fontSize: 11, letterSpacing: 0.5 },
  cardTitle: { fontFamily: FONT_BOLD, color: WHITE, fontSize: 14, lineHeight: 17 },
  play: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: BUTTON_PURPLE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});