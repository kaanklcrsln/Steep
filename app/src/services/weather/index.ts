import { APP } from '../../config';
import { getProvince } from '../../data';
import { wmoToKind } from '../../domain/weather';
import { useWeather } from '../../store/weather';
import { openMeteoProvider } from './openMeteo';
import type { WeatherProvider } from './WeatherProvider';

/**
 * Faz 2: burası il bazında önbellekleyen kendi sunucumuza (ör. GET /weather/:provinceId) çevrilecek,
 * böylece aynı ildeki tüm kullanıcılar tek isteği paylaşır.
 */
export const ACTIVE: WeatherProvider = openMeteoProvider;

const REFRESH_MS = APP.weather.refreshMinutes * 60000;
let inflight: Promise<void> | null = null;

/** Önbellek tazeyse istek atmaz. Hata olursa son bilinen veri kalır. */
export function refreshWeather(provinceId: number, force = false): Promise<void> {
  const { snapshot } = useWeather.getState();
  const fresh = snapshot && snapshot.provinceId === provinceId && Date.now() - snapshot.fetchedAt < REFRESH_MS;
  if (fresh && !force) return Promise.resolve();
  if (inflight) return inflight;
  const p = getProvince(provinceId);
  if (!p) return Promise.resolve();
  inflight = ACTIVE.current(p.lat, p.lon)
    .then(({ wmoCode, tempC }) => {
      useWeather.getState().setSnapshot({ kind: wmoToKind(wmoCode), wmoCode, tempC, fetchedAt: Date.now(), provinceId, source: ACTIVE.id });
    })
    .catch((e: unknown) => {
      console.warn('[weather]', e);
      useWeather.getState().setError(String(e));
    })
    .finally(() => { inflight = null; });
  return inflight;
}
