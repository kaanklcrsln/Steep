import type { WeatherProvider } from './WeatherProvider';

/**
 * Open-Meteo ücretsiz API: anahtarsız, ama YALNIZCA TİCARİ OLMAYAN kullanım içindir.
 * Uygulama içi satın alma / reklam yayına girmeden önce ücretli plana veya başka sağlayıcıya geçilmeli.
 * Atıf: CC BY 4.0.
 */
export const openMeteoProvider: WeatherProvider = {
  id: 'open-meteo',
  attribution: 'Weather data by Open-Meteo.com (CC BY 4.0)',
  async current(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=weather_code,temperature_2m&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const json = (await res.json()) as { current?: { weather_code?: number; temperature_2m?: number } };
    const code = json.current?.weather_code;
    if (typeof code !== 'number') throw new Error('Open-Meteo: weather_code yok');
    return { wmoCode: code, tempC: json.current?.temperature_2m ?? null };
  },
};
