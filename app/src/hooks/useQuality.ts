import { useSettings } from '../store/settings';

/**
 * Görüntü kalitesi. "auto" şimdilik yüksek; mobile geçişte düşük güç modu
 * (expo-battery isLowPowerModeEnabled) buraya bağlanacak.
 */
export function useQuality(): 'high' | 'low' {
  const q = useSettings((s) => s.quality);
  return q === 'low' ? 'low' : 'high';
}
