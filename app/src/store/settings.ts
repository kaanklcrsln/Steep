import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { APP } from '../config';
import type { WeatherKind } from '../domain/weather';
import { deviceTimezone } from '../domain/time';
import { storage, KEY } from './persist';

export type WeatherMode = 'real' | WeatherKind;

export interface SettingsState {
  onboarded: boolean;
  provinceId: number;
  locationSource: 'gps' | 'manual';
  timezone: string;
  weatherMode: WeatherMode;
  scenery: string;
  lampMode: 'auto' | 'on' | 'off';
  quality: 'auto' | 'high' | 'low';
  reduceMotion: 'system' | 'on' | 'off';
  pomodoro: { focusMin: number; shortMin: number; longMin: number; roundsUntilLong: number };
  audio: { music: number; ambient: number; ui: number; station: number };
  /** Müzik kaynağı: uygulamanın lofi radyosu ya da gömülü Spotify oynatıcısı. */
  musicSource: 'lofi' | 'spotify';
  /** Kullanıcının bağladığı Spotify linki (playlist, albüm, şarkı, podcast). */
  spotifyUrl: string | null;
  notifications: 'unknown' | 'granted' | 'denied';
  devAllItems: boolean;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      onboarded: false,
      provinceId: APP.defaults.provinceId,
      locationSource: 'manual',
      timezone: deviceTimezone(),
      weatherMode: 'real',
      scenery: APP.defaults.scenery,
      lampMode: 'auto',
      quality: 'auto',
      reduceMotion: 'system',
      pomodoro: { focusMin: 25, shortMin: 5, longMin: 15, roundsUntilLong: 4 },
      audio: { music: 0.6, ambient: 0.5, ui: 0.5, station: 0 },
      musicSource: 'lofi',
      spotifyUrl: null,
      notifications: 'unknown',
      devAllItems: false,
      set: (patch) => set(patch),
    }),
    { name: KEY('settings'), storage },
  ),
);
