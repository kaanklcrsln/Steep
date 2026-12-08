/** Hava durumu sağlayıcı arayüzü. Sağlayıcı değiştirmek için yalnızca services/weather/index.ts'deki ACTIVE değişir. */
export interface WeatherProvider {
  id: string;
  /** "Hakkında" ekranında gösterilecek atıf metni. */
  attribution: string;
  current(lat: number, lon: number): Promise<{ wmoCode: number; tempC: number | null }>;
}
