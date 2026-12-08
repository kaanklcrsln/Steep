import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSun, MapPin, Snowflake, Sun, X, type LucideIcon } from 'lucide-react-native';
import { t } from '../i18n';
import { SCENERY, getProvince } from '../data';
import { WEATHER_KINDS } from '../domain/weather';
import { formatHM, localMidnight } from '../domain/time';
import { sunTimes } from '../domain/sun';
import { SCENERIES } from '../scene/backdrop/sceneries';
import { S, horizon } from '../scene/backdrop/WindowView';
import { useSettings, type WeatherMode } from '../store/settings';
import { useUi } from '../store/ui';
import { useWeather } from '../store/weather';
import { useNow } from '../hooks/useNow';
import { colors, fonts, radius, space } from '../theme/tokens';
import { ICON } from './components/kit';
import { anchorBeside } from './components/anchor';

const WEATHER_ICON: Record<WeatherMode, LucideIcon> = {
  real: MapPin, clear: Sun, partly: CloudSun, overcast: Cloud, fog: CloudFog,
  lightRain: CloudDrizzle, heavyRain: CloudRain, thunder: CloudLightning, snow: Snowflake,
};

/** Pencere açıklığının önizlemedeki görünür alanı (m): x ±HALF, y 0..TOP (denizlikten yukarı). */
const HALF = 0.45, TOP = 1.0;
const thumbCache = new Map<string, { d: string; color: string; opacity: number }[]>();

/** Manzara katmanlarını pencereden düz bakışla SVG yoluna çevirir (3D fondaki aynı şekiller). */
function thumbPaths(id: string) {
  const hit = thumbCache.get(id);
  if (hit) return hit;
  const def = (SCENERIES[id] ?? SCENERIES.istanbul)();
  const out = [...def.layers].sort((a, b) => b.dz - a.dz).map((layer) => {
    const y0 = horizon(layer.dz);
    const pt = (x: number, y: number) => `${(x * S + HALF).toFixed(3)},${(TOP - (y0 + y * S)).toFixed(3)}`;
    const ring = (pts: { x: number; y: number }[]) => `M${pts.map((p) => pt(p.x, p.y)).join('L')}Z`;
    const d = layer.shapes.map((sh) => ring(sh.getPoints(6)) + sh.holes.map((h) => ring(h.getPoints(6))).join('')).join('');
    return { d, color: layer.color, opacity: layer.opacity ?? 1 };
  });
  thumbCache.set(id, out);
  return out;
}

function Thumb({ id }: { id: string }) {
  const paths = useMemo(() => thumbPaths(id), [id]);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${HALF * 2} ${TOP}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#86ADCF" />
          <Stop offset="1" stopColor="#E3E9EA" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={HALF * 2} height={TOP} fill={`url(#sky-${id})`} />
      {paths.map((p, i) => <Path key={i} d={p.d} fill={p.color} fillOpacity={p.opacity} fillRule="evenodd" />)}
    </Svg>
  );
}

const CARD_W = 380;

/** Pencereye tıklanınca pencerenin üstünde açılır. Üzerine gelinen seçenek pencerede önizlenir. */
export function WindowPicker() {
  const at = useUi((s) => s.windowPicker);
  const preview = useUi((s) => s.preview);
  const set = useUi((s) => s.set);
  const st8 = useSettings();
  const snap = useWeather((s) => s.snapshot);
  const now = useNow(30000);
  const { width, height } = useWindowDimensions();
  if (!at) return null;

  const prov = getProvince(st8.provinceId);
  const sun = prov ? sunTimes(localMidnight(now, st8.timezone), prov.lat, prov.lon) : null;
  const close = () => set({ windowPicker: null, preview: null });
  const cardW = Math.min(CARD_W, width - space.lg * 2);
  // Pencereyi kapatmasın ki önizleme görünsün: önce sağına, sonra soluna, olmazsa altına.
  const pos = anchorBeside(at, { w: cardW, h: 360 }, { width, height });

  const hover = (p: { scenery?: string; weather?: WeatherMode } | null) => set({ preview: p });
  const realLabel = snap?.tempC != null ? `${t('weather.real')} · ${Math.round(snap.tempC)}°` : t('weather.real');

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('common.close')} />
      <View style={[st.card, { width: cardW }, pos]} accessibilityViewIsModal>
        <View style={st.head}>
          <View style={{ flex: 1 }}>
            <Text style={st.title}>{t('window.title')}</Text>
            <Text style={st.meta} numberOfLines={1}>
              {prov?.name}
              {sun?.sunrise ? ` · ${t('window.sunrise')} ${formatHM(sun.sunrise, st8.timezone)}` : ''}
              {sun?.sunset ? ` · ${t('window.sunset')} ${formatHM(sun.sunset, st8.timezone)}` : ''}
            </Text>
          </View>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t('common.close')} style={st.close}>
            <X size={ICON.size} strokeWidth={ICON.stroke} color={colors.textDim} />
          </Pressable>
        </View>

        <Text style={st.label}>{t('window.scenery')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.thumbs}>
          {SCENERY.map((sc) => {
            const on = st8.scenery === sc.id;
            const hov = preview?.scenery === sc.id;
            return (
              <Pressable
                key={sc.id}
                accessibilityRole="button" accessibilityLabel={sc.name} accessibilityState={{ selected: on }}
                onHoverIn={() => hover({ ...preview, scenery: sc.id })}
                onHoverOut={() => hover(preview?.weather ? { weather: preview.weather } : null)}
                onPress={() => st8.set({ scenery: sc.id })}
                style={st.thumbItem}
              >
                <View style={[st.thumb, on && st.thumbOn, hov && !on && st.thumbHover]}><Thumb id={sc.id} /></View>
                <Text style={[st.thumbName, on && { color: colors.text }]} numberOfLines={2}>{sc.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={st.label}>{t('settings.weather')}</Text>
        <View style={st.chips}>
          {(['real', ...WEATHER_KINDS] as WeatherMode[]).map((k) => {
            const Icon = WEATHER_ICON[k];
            const on = st8.weatherMode === k;
            return (
              <Pressable
                key={k}
                accessibilityRole="button" accessibilityState={{ selected: on }}
                accessibilityLabel={k === 'real' ? realLabel : t(`weather.${k}` as 'weather.clear')}
                onHoverIn={() => hover({ ...preview, weather: k })}
                onHoverOut={() => hover(preview?.scenery ? { scenery: preview.scenery } : null)}
                onPress={() => st8.set({ weatherMode: k })}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.chip, on && st.chipOn, hovered && !on && st.chipHover, pressed && { opacity: 0.85 }]}
              >
                <Icon size={ICON.size - 2} strokeWidth={ICON.stroke} color={on ? colors.night : colors.textDim} />
                <Text style={[st.chipText, on && { color: colors.night }]}>{k === 'real' ? realLabel : t(`weather.${k}` as 'weather.clear')}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={st.hint}>{t('window.hint')}</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    position: 'absolute', padding: space.lg, gap: space.sm,
    backgroundColor: colors.panel, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(244,234,223,0.08)',
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 8 },
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  title: { fontFamily: fonts.heading, fontSize: 18, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginTop: -4, marginRight: -4 },
  label: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textDim, marginTop: space.xs },
  thumbs: { gap: space.sm },
  thumbItem: { width: 64, gap: space.xs },
  thumb: { width: 64, height: 72, borderRadius: radius.sm, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbOn: { borderColor: colors.accent },
  thumbHover: { borderColor: colors.textMuted },
  thumbName: { fontFamily: fonts.body, fontSize: 11, color: colors.textDim, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: space.sm, borderRadius: radius.sm, backgroundColor: colors.panelRaised },
  chipOn: { backgroundColor: colors.accent },
  chipHover: { backgroundColor: colors.panelBorder },
  chipText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: space.xs },
});
