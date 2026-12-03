import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SECURE_KEY_PREFIX = 'durus_secure_';

/**
 * Stores sensitive optional authorization tokens/sessions strictly inside hardware-backed
 * Expo SecureStore (never AsyncStorage, catalog_manifest.json, or console logs).
 */
export const secureCredentialStore = {
  isSupported(): boolean {
    return Platform.OS === 'android' || Platform.OS === 'ios';
  },

  async setSecret(name: string, value: string): Promise<{ saved: boolean; error?: string }> {
    if (!this.isSupported()) {
      return {
        saved: false,
        error: 'Secure credential storage is only supported on Android and iOS devices.',
      };
    }
    const cleanKey = `${SECURE_KEY_PREFIX}${name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    try {
      await SecureStore.setItemAsync(cleanKey, value);
      return { saved: true };
    } catch (err: any) {
      return {
        saved: false,
        error: err?.message || 'Unable to store credential in device SecureStore.',
      };
    }
  },

  async getSecret(name: string): Promise<string | null> {
    if (!this.isSupported()) return null;
    const cleanKey = `${SECURE_KEY_PREFIX}${name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    try {
      return await SecureStore.getItemAsync(cleanKey);
    } catch {
      return null;
    }
  },

  async deleteSecret(name: string): Promise<void> {
    if (!this.isSupported()) return;
    const cleanKey = `${SECURE_KEY_PREFIX}${name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    try {
      await SecureStore.deleteItemAsync(cleanKey);
    } catch {}
  },
};
