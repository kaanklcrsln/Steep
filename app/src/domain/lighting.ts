import { solarPosition } from './sun';
import { CLOUD, WeatherKind, isRainy } from './weather';

export type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const P = {
  skyNightTop: hex('#12122A'), skyNightBot: hex('#2C2A4E'),
  skyDayTop: hex('#7EAFD6'), skyDayBot: hex('#D4E6E8'),
  skyGoldTop: hex('#5E64A0'), skyGoldBot: hex('#F2A66E'),
  skyGreyTop: hex('#7D838F'), skyGreyBot: hex('#B3B6BA'),
  skyStormTop: hex('#454B5C'), skyStormBot: hex('#6C7385'),
  sunWhite: hex('#FFF2DE'), sunGold: hex('#FFAA66'),
  ambNight: hex('#8C86C4'), ambDay: hex('#FFE6CC'), ambRain: hex('#7E8CA6'),
};

export interface LightState {
  altitude: number;
  dayFactor: number;   // 0 gece, 1 gündüz
  golden: number;      // altın saat yoğunluğu 0..1
  cloud: number;
  sunIntensity: number;
  sunColor: RGB;
  ambientIntensity: number;
  ambientColor: RGB;
  skyTop: RGB;
  skyBottom: RGB;
  stars: number;
  cityLights: number;
  lampAuto: boolean;
  monitor: number;
}

export function computeLighting(ms: number, lat: number, lon: number, weather: WeatherKind): LightState {
  const { altitude } = solarPosition(ms, lat, lon);
  const cloud = CLOUD[weather];
  const dayFactor = smoothstep(-8, 12, altitude);
  const golden = smoothstep(-7, 0, altitude) * (1 - smoothstep(5, 15, altitude)) * (1 - cloud * 0.8);

  let skyTop = mix(P.skyNightTop, P.skyDayTop, dayFactor);
  let skyBottom = mix(P.skyNightBot, P.skyDayBot, dayFactor);
  skyTop = mix(skyTop, P.skyGoldTop, golden * 0.8);
  skyBottom = mix(skyBottom, P.skyGoldBot, golden);
  const grey = isRainy(weather) && cloud > 0.9 ? [P.skyStormTop, P.skyStormBot] : [P.skyGreyTop, P.skyGreyBot];
  const greyAmt = cloud * 0.85 * (0.25 + 0.75 * dayFactor);
  skyTop = mix(skyTop, mix(P.skyNightTop, grey[0], dayFactor), greyAmt);
  skyBottom = mix(skyBottom, mix(P.skyNightBot, grey[1], dayFactor), greyAmt);

  let ambientColor = mix(P.ambNight, P.ambDay, dayFactor);
  if (isRainy(weather)) ambientColor = mix(ambientColor, P.ambRain, 0.55 * cloud);

  return {
    altitude, dayFactor, golden, cloud,
    sunIntensity: dayFactor * (1 - 0.7 * cloud) * 4.2,
    sunColor: mix(P.sunWhite, P.sunGold, golden),
    ambientIntensity: 1.25 + 0.85 * dayFactor * (1 - 0.35 * cloud),
    ambientColor, skyTop, skyBottom,
    stars: (1 - dayFactor) * (1 - cloud),
    cityLights: 1 - smoothstep(-4, 8, altitude),
    lampAuto: dayFactor * (1 - 0.6 * cloud) < 0.38,
    monitor: 0.35 + 0.9 * (1 - dayFactor),
  };
}

/** Ani sıçramayı önlemek için hedef ışığa yumuşak yaklaşım. */
export function lerpLight(cur: LightState, target: LightState, k: number): LightState {
  const n = (a: number, b: number) => a + (b - a) * k;
  return {
    ...target,
    dayFactor: n(cur.dayFactor, target.dayFactor),
    golden: n(cur.golden, target.golden),
    cloud: n(cur.cloud, target.cloud),
    sunIntensity: n(cur.sunIntensity, target.sunIntensity),
    sunColor: mix(cur.sunColor, target.sunColor, k),
    ambientIntensity: n(cur.ambientIntensity, target.ambientIntensity),
    ambientColor: mix(cur.ambientColor, target.ambientColor, k),
    skyTop: mix(cur.skyTop, target.skyTop, k),
    skyBottom: mix(cur.skyBottom, target.skyBottom, k),
    stars: n(cur.stars, target.stars),
    cityLights: n(cur.cityLights, target.cityLights),
    monitor: n(cur.monitor, target.monitor),
  };
}
