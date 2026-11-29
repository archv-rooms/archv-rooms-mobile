import React from 'react';
import { View, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS, PressableScale, authStyles as s } from './auth-kit';
import { showAlert } from './AppModal';
import { TOKEN_KEY } from '../services/api';

WebBrowser.maybeCompleteAuthSession();

const BACKEND_URL = 'https://archv-rooms-service.onrender.com';

// Link that the backend uses to return to the app
function getReturnUrl() {
  // Expo Go can't open the custom scheme, so return through the dev server
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    const host = Constants.expoConfig?.hostUri;
    if (host) return `exp://${host}/--/auth`;
  }
  return Linking.createURL('auth');
}

async function loginWithProvider(provider, label, onSuccess) {
  try {
    const returnUrl = getReturnUrl();
    const authUrl = `${BACKEND_URL}/auth/${provider}?app=${encodeURIComponent(returnUrl)}`;

    const result = await WebBrowser.openAuthSessionAsync(authUrl, returnUrl);
    if (result.type !== 'success') return; // user closed the browser

    const { queryParams } = Linking.parse(result.url);
    if (queryParams?.error || !queryParams?.token) {
      showAlert(label, `Não foi possível entrar com o ${label}.`);
      return;
    }

    await AsyncStorage.setItem(TOKEN_KEY, String(queryParams.token));
    if (onSuccess) onSuccess();
  } catch (e) {
    showAlert(label, `Não foi possível entrar com o ${label}.`);
  }
}

const buttonStyle = {
  alignItems: 'center',
  justifyContent: 'center',
  width: 52,
  height: 52,
  borderRadius: 26,
  backgroundColor: COLORS.surface,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.08)',
};

// "or" divider + round Google and GitHub buttons
export default function GithubLogin({ onSuccess, spacing = 16 }) {
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: spacing }}>
        <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.12)' }} />
        <Text style={s.link}>ou</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.12)' }} />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
        <PressableScale
          onPress={() => loginWithProvider('google', 'Google', onSuccess)}
          style={buttonStyle}
          scale={0.92}
        >
          <Ionicons name="logo-google" size={22} color="#fff" />
        </PressableScale>

        <PressableScale
          onPress={() => loginWithProvider('github', 'GitHub', onSuccess)}
          style={buttonStyle}
          scale={0.92}
        >
          <Ionicons name="logo-github" size={22} color="#fff" />
        </PressableScale>
      </View>
    </>
  );
}