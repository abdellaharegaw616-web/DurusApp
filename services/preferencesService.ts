import AsyncStorage from '@react-native-async-storage/async-storage';
import { createPreferencesService } from './preferencesCore';

export * from './preferencesCore';

export const preferencesService = createPreferencesService(AsyncStorage);
