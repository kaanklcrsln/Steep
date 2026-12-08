import { create } from 'zustand';
import type { Side } from '../domain/room';

import type { WeatherMode } from './settings';

export type SettingsTab = 'room' | 'stats' | 'general';
interface UiState {
  /** Sağ üstteki ayarlar paneli. */
  settingsOpen: boolean;
  settingsTab: SettingsTab;
  /** Eşya taşıma modu (Ayarlar → Oda → Eşyaları düzenle). */
  editMode: boolean;
  selectedUid: string | null;
  /** Pencereye tıklanınca açılan seçici: pencerenin ekrandaki dikdörtgeni (px); kart bunun yanına açılır. */
  windowPicker: { x: number; y: number; w: number; h: number } | null;
  /** Seçicide üzerine gelinen seçenek, odada canlı önizlenir. */
  preview: { scenery?: string; weather?: WeatherMode; floor?: string; wall?: string } | null;
  /** Zemine/duvara tıklanınca açılan boya seçici (tıklanan nokta, px). */
  paintPicker: { kind: 'floor' | 'wall'; x: number; y: number; w: number; h: number } | null;
  /** Karaktere tıklanınca açılan avatar düzenleyici. */
  avatarOpen: boolean;
  /** Soldan açılan mini market. */
  marketOpen: boolean;
  /** Bilgisayara tıklanınca: kamera ekrana yaklaşır, ekran tarayıcısı açılır. */
  screenOpen: boolean;
  /** Avatarın arkasından sapma, CAM_STEP biriminde (kesirli olabilir). */
  camRot: number;
  zoom: number;
  /** Kameradan görünen duvarlar (CameraRig günceller). */
  walls: Side[];
  radioPlaying: boolean;
  lampOn: boolean | null; // null = otomatik moda bırak
  toast: { text: string; at: number } | null;
  lastInteractionAt: number;
  /** Geliştirici: ışık ve saati test etmek için dakika kaydırma. Web'de ?saat=+6 ile de verilebilir. */
  timeOffsetMin: number;
  set: (p: Partial<Omit<UiState, 'set' | 'showToast'>>) => void;
  showToast: (text: string) => void;
}

export const useUi = create<UiState>()((set) => ({
  settingsOpen: false,
  settingsTab: 'room',
  editMode: false,
  selectedUid: null,
  windowPicker: null,
  preview: null,
  paintPicker: null,
  avatarOpen: false,
  marketOpen: false,
  screenOpen: false,
  camRot: 0,
  zoom: 1,
  walls: [0, 1, 3],
  radioPlaying: false,
  lampOn: null,
  toast: null,
  lastInteractionAt: Date.now(),
  timeOffsetMin: initialOffset(),
  set: (p) => set((s) => {
    const editMode = p.editMode ?? s.editMode;
    return { ...p, selectedUid: editMode ? ('selectedUid' in p ? p.selectedUid ?? null : s.selectedUid) : null };
  }),
  showToast: (text) => set({ toast: { text, at: Date.now() } }),
}));

function initialOffset(): number {
  if (typeof location === 'undefined') return 0;
  const v = new URLSearchParams(location.search).get('saat');
  const h = v ? parseFloat(v) : 0;
  return Number.isFinite(h) ? Math.round(h * 60) : 0;
}
/** Uygulama saati (geliştirici kaydırması dahil). */
export const appNow = () => Date.now() + useUi.getState().timeOffsetMin * 60000;
