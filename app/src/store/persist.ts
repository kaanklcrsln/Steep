import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

export const storage = createJSONStorage(() => AsyncStorage);
export const KEY = (name: string) => `dem:${name}:v1`;
