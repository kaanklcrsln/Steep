export type WeatherKind = 'clear' | 'partly' | 'overcast' | 'fog' | 'lightRain' | 'heavyRain' | 'thunder' | 'snow';
export const WEATHER_KINDS: WeatherKind[] = ['clear', 'partly', 'overcast', 'fog', 'lightRain', 'heavyRain', 'thunder', 'snow'];

export interface WeatherSnapshot {
  kind: WeatherKind;
  tempC: number | null;
  wmoCode: number | null;
  fetchedAt: number;
  provinceId: number;
  source: string;
}

/** WMO hava kodu → uygulama hava durumu. https://open-meteo.com/en/docs (WMO Weather interpretation codes) */
export function wmoToKind(code: number): WeatherKind {
  if (code <= 1) return 'clear';
  if (code === 2) return 'partly';
  if (code === 3) return 'overcast';
  if (code === 45 || code === 48) return 'fog';
  if ([51, 53, 55, 56, 57, 61, 66, 80].includes(code)) return 'lightRain';
  if ([63, 65, 67, 81, 82].includes(code)) return 'heavyRain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if (code >= 95) return 'thunder';
  return 'partly';
}

/** Bulutluluk / karartma katsayısı 0..1. */
export const CLOUD: Record<WeatherKind, number> = {
  clear: 0, partly: 0.3, overcast: 0.75, fog: 0.7, lightRain: 0.8, heavyRain: 1, thunder: 1, snow: 0.65,
};
export const isRainy = (k: WeatherKind) => k === 'lightRain' || k === 'heavyRain' || k === 'thunder';
