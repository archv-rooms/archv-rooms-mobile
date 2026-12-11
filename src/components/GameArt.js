import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { FONT_BOLD, consoleColor } from '../constants/palette';

export default function GameArt({ game, style }) {
  const color = consoleColor(game.console);

  if (!game.image) {
    return (
      <View
        style={[style, { backgroundColor: color + '30', alignItems: 'center', justifyContent: 'center' }]}
      >
        <Text style={{ fontFamily: FONT_BOLD, fontSize: 48, color }}>
          {(game.title || '?').trim().charAt(0).toUpperCase()}
        </Text>
      </View>
    );
  }

  return (
    <View style={[style, { overflow: 'hidden', backgroundColor: '#0A0714' }]}>
      <Image
        source={{ uri: game.image }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        blurRadius={30}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,7,20,0.35)' }]} />
      <Image
        source={{ uri: game.image }}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        transition={250}
      />
    </View>
  );
}