/** Güneş konumu ve doğuş/batış, cihazda hesaplanır (NOAA yaklaşık formülleri, ±1-2 dk). */
const rad = Math.PI / 180;

/** Güneşin yükseklik açısı (derece) ve azimutu (kuzeyden saat yönünde, derece). */
export function solarPosition(ms: number, lat: number, lon: number): { altitude: number; azimuth: number } {
  const d = ms / 86400000 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const H = (gmst * 15 + lon) * rad - ra;
  const phi = lat * rad;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { altitude: alt / rad, azimuth: ((az / rad) + 360) % 360 };
}

const HORIZON = -0.833;

/** Verilen yerel gün (gece yarısı ms) için doğuş ve batış. Kutup durumlarında null. */
export function sunTimes(localMidnightMs: number, lat: number, lon: number): { sunrise: number | null; sunset: number | null } {
  const step = 10 * 60000;
  let sunrise: number | null = null;
  let sunset: number | null = null;
  let prevT = localMidnightMs;
  let prevA = solarPosition(prevT, lat, lon).altitude - HORIZON;
  for (let t = prevT + step; t <= localMidnightMs + 86400000; t += step) {
    const a = solarPosition(t, lat, lon).altitude - HORIZON;
    if (prevA < 0 && a >= 0 && sunrise === null) sunrise = refine(prevT, t, lat, lon);
    if (prevA >= 0 && a < 0 && sunset === null) sunset = refine(prevT, t, lat, lon);
    prevT = t; prevA = a;
  }
  return { sunrise, sunset };
}
function refine(a: number, b: number, lat: number, lon: number): number {
  const sa = Math.sign(solarPosition(a, lat, lon).altitude - HORIZON);
  for (let i = 0; i < 12; i++) {
    const m = (a + b) / 2;
    if (Math.sign(solarPosition(m, lat, lon).altitude - HORIZON) === sa) a = m; else b = m;
  }
  return Math.round((a + b) / 2);
}
