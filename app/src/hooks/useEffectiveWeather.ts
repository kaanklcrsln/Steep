import type { WeatherKind } from '../domain/weather';
import { useSettings } from '../store/settings';
import { useUi } from '../store/ui';
import { useWeather } from '../store/weather';

/** Ayardaki sabit hava ya da gerçek hava. Veri yoksa "açık" varsayılır. Pencere seçicisindeki önizleme önceliklidir. */
export function useEffectiveWeather(): WeatherKind {
  const saved = useSettings((s) => s.weatherMode);
  const preview = useUi((s) => s.preview?.weather);
  const mode = preview ?? saved;
  const kind = useWeather((s) => s.snapshot?.kind);
  return mode === 'real' ? kind ?? 'clear' : mode;
}
