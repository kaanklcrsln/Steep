import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storage, KEY } from './persist';

/** Kedi renkleri: gövde, karın/pati, kulak içi. Tıklayınca sıradakine geçer. */
export const CAT_COATS = [
  { name: 'Sarman', body: '#E39A4F', light: '#F6EFE4', ear: '#E8A79A' },
  { name: 'Duman', body: '#8E8A92', light: '#D9D4D0', ear: '#D9A0A0' },
  { name: 'Kömür', body: '#2B2530', light: '#4A4250', ear: '#9A6A78' },
  { name: 'Pamuk', body: '#F1ECE4', light: '#FFFFFF', ear: '#EDB2B0' },
  { name: 'Bal', body: '#E8D2AE', light: '#F6EFE4', ear: '#E8B0A0' },
  { name: 'Tarçın', body: '#8A5A3C', light: '#C99A6E', ear: '#C98A80' },
] as const;

export const usePet = create<{ coat: number; nextCoat: () => void }>()(
  persist((set) => ({ coat: 0, nextCoat: () => set((s) => ({ coat: (s.coat + 1) % CAT_COATS.length })) }), {
    name: KEY('pet'), storage, partialize: (s) => ({ coat: s.coat }),
  }),
);
