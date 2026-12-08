import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WeatherSnapshot } from '../domain/weather';
import { storage, KEY } from './persist';

export const useWeather = create<{ snapshot: WeatherSnapshot | null; error: string | null; setSnapshot: (s: WeatherSnapshot) => void; setError: (e: string | null) => void }>()(
  persist(
    (set) => ({ snapshot: null, error: null, setSnapshot: (snapshot) => set({ snapshot, error: null }), setError: (error) => set({ error }) }),
    { name: KEY('weather'), storage, partialize: (s) => ({ snapshot: s.snapshot }) },
  ),
);
