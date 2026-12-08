import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storage, KEY } from './persist';

export interface AvatarConfig {
  skin: string; hairStyle: string; hairColor: string; eyes: string;
  top: string; topColor: string; bottom: string; bottomColor: string;
  glasses: string; hat: string;
  shoes: string; shoeColor: string;
}
export const DEFAULT_AVATAR: AvatarConfig = {
  skin: '#EBC0A0', hairStyle: 'kisa', hairColor: '#5A3A2A', eyes: 'yuvarlak',
  top: 'kazak', topColor: '#E8834A', bottom: 'pantolon', bottomColor: '#3B4A6B',
  glasses: 'yok', hat: 'yok',
  // Eski karakterlerdeki sabit ayakkabıyla aynı: kayıtlı karakterler değişmeden açılır
  shoes: 'klasik', shoeColor: '#2B2530',
};

/** Eksik alanları varsayılanla doldurur (eski kayıtlar ve yeni alanlar için). */
export const withDefaults = (a: Partial<AvatarConfig> | undefined): AvatarConfig => ({ ...DEFAULT_AVATAR, ...a });

export const useAvatar = create<{ avatar: AvatarConfig; setAvatar: (p: Partial<AvatarConfig>) => void }>()(
  persist(
    (set) => ({ avatar: DEFAULT_AVATAR, setAvatar: (p) => set((s) => ({ avatar: { ...s.avatar, ...p } })) }),
    {
      name: KEY('avatar'), storage, version: 1,
      migrate: (old) => ({ ...(old as object), avatar: withDefaults((old as { avatar?: Partial<AvatarConfig> })?.avatar) }),
      merge: (persisted, current) => ({ ...current, ...(persisted as object), avatar: withDefaults((persisted as { avatar?: Partial<AvatarConfig> })?.avatar) }),
    },
  ),
);
