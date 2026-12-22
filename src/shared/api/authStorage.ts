import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

// 로그인 토큰을 기기에 저장하는 곳 (자동 로그인)
// iOS 키체인 · Android Keystore 로 암호화되는 expo-secure-store 를 쓴다.
// 웹은 secure-store 를 지원하지 않아 브라우저 localStorage 에 둔다 (서버 렌더링 중에는 저장소가 없다).
// 읽기·쓰기가 실패해도 앱이 멈추지 않게 에러를 삼킨다: 읽기 실패는 '로그인 안 됨'으로 본다.

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  // 재부팅 뒤 한 번 잠금 해제하면, 잠긴 상태의 백그라운드(푸시 처리 등)에서도 읽을 수 있다
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

function webStorage() {
  return typeof localStorage === 'undefined' ? undefined : localStorage;
}

function warn(action: string, error: unknown) {
  if (__DEV__) console.warn(`[authStorage] ${action} failed`, error);
}

export const authStorage: StateStorage = {
  getItem: async (key) => {
    try {
      if (Platform.OS === 'web') return webStorage()?.getItem(key) ?? null;
      return await SecureStore.getItemAsync(key, SECURE_STORE_OPTIONS);
    } catch (error) {
      warn('read', error);
      return null;
    }
  },
  setItem: async (key, value) => {
    try {
      if (Platform.OS === 'web') webStorage()?.setItem(key, value);
      else await SecureStore.setItemAsync(key, value, SECURE_STORE_OPTIONS);
    } catch (error) {
      warn('write', error);
    }
  },
  removeItem: async (key) => {
    try {
      if (Platform.OS === 'web') webStorage()?.removeItem(key);
      else await SecureStore.deleteItemAsync(key, SECURE_STORE_OPTIONS);
    } catch (error) {
      warn('remove', error);
    }
  },
};
