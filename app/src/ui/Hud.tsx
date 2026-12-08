import { useEffect } from 'react';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSun, FastForward, Settings, Snowflake, Sun, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { getProvince } from '../data';
import { formatHM } from '../domain/time';
import { useSettings } from '../store/settings';
import { useUi } from '../store/ui';
import { useWeather } from '../store/weather';
import { useEffectiveWeather } from '../hooks/useEffectiveWeather';
import { useNow } from '../hooks/useNow';
import { colors, fonts, MIN_TOUCH, radius, space } from '../theme/tokens';
import { ICON, IconButton } from './components/kit';
import { BAR_WIDE, BottomBar, PomodoroWidget } from './BottomBar';
import { Market } from './Market';
import { ScreenBrowser } from './ScreenBrowser';
import { AvatarModal, PaintPicker } from './Popovers';
import { EditCard } from './panels/RoomPanel';
import { SettingsSheet } from './SettingsSheet';
import { WindowPicker } from './WindowPicker';

function Pill({ children, onPress, label, highlight, icon: Icon, trail: Trail }: {
  children: React.ReactNode; onPress?: () => void; label: string; highlight?: boolean; icon?: LucideIcon; trail?: LucideIcon;
}) {
  const ic = { size: ICON.size - 2, strokeWidth: ICON.stroke, color: highlight ? colors.water : colors.textDim };
  return (
    <Pressable onPress={onPress} accessibilityRole={onPress ? 'button' : 'text'} accessibilityLabel={label} style={[st.pill, highlight && { borderColor: colors.water }]}>
      {Icon && <Icon {...ic} />}
      <Text style={st.pillText} maxFontSizeMultiplier={1.4}>{children}</Text>
      {Trail && <Trail {...ic} />}
    </Pressable>
  );
}

const WEATHER_ICON: Record<string, LucideIcon> = { clear: Sun, partly: CloudSun, overcast: Cloud, fog: CloudFog, lightRain: CloudDrizzle, heavyRain: CloudRain, thunder: CloudLightning, snow: Snowflake };

export function Hud() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= BAR_WIDE;
  const now = useNow(1000);
  const tz = useSettings((s) => s.timezone);
  const provinceId = useSettings((s) => s.provinceId);
  const kind = useEffectiveWeather();
  const temp = useWeather((s) => s.snapshot?.tempC);
  const realMode = useSettings((s) => s.weatherMode === 'real');
  const ui = useUi();
  const prov = getProvince(provinceId);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Ekran tarayıcısı en altta: pomodoro, bar ve radyo üstünde görünür kalır */}
      <ScreenBrowser />
      <View style={[st.top, { paddingTop: insets.top + space.md }]} pointerEvents="box-none">
        <View style={st.pills} pointerEvents="box-none">
          <Pill label={`Saat ${formatHM(now + ui.timeOffsetMin * 60000, tz)}`} trail={ui.timeOffsetMin ? FastForward : undefined}>{formatHM(now + ui.timeOffsetMin * 60000, tz)}</Pill>
          <Pill label={`${prov?.name ?? ''} hava: ${t(`weather.${kind}` as 'weather.clear')}`} onPress={() => ui.set({ windowPicker: { x: space.lg, y: insets.top + space.md, w: width - space.lg * 2, h: MIN_TOUCH }, preview: null })} icon={WEATHER_ICON[kind]}>
            {temp != null && realMode ? `${Math.round(temp)}°` : t(`weather.${kind}` as 'weather.clear')}
          </Pill>
        </View>
        <View style={st.right} pointerEvents="box-none">
          <IconButton icon={Settings} label={t('settings.title')} active={ui.settingsOpen} onPress={() => ui.set({ settingsOpen: !ui.settingsOpen, windowPicker: null, preview: null })} />
          {ui.editMode && <EditCard />}
        </View>
      </View>
      <View style={[st.center, { top: wide ? insets.top + space.sm : insets.top + space.md + MIN_TOUCH + space.sm }]} pointerEvents="box-none">
        <PomodoroWidget wide={wide} />
      </View>
      <BottomBar />
      <Market />
      <WindowPicker />
      <PaintPicker />
      <SettingsSheet />
      <AvatarModal />
      <Toast />
    </View>
  );
}

function Toast() {
  const toast = useUi((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => useUi.getState().set({ toast: null }), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  if (!toast) return null;
  return (
    <View style={st.toastWrap} pointerEvents="none" accessibilityLiveRegion="polite">
      <Text style={st.toast}>{toast.text}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.sm, paddingHorizontal: space.lg },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, flexShrink: 1 },
  right: { alignItems: 'flex-end', gap: space.sm },
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: 'rgba(37,31,44,0.88)', borderWidth: 2, borderColor: colors.panelBorder },
  pillText: { fontFamily: fonts.heading, fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'] },
  toastWrap: { position: 'absolute', top: '18%', left: 0, right: 0, alignItems: 'center', paddingHorizontal: space.xl },
  toast: { fontFamily: fonts.heading, fontSize: 16, color: colors.night, backgroundColor: colors.cream, paddingHorizontal: space.xl, paddingVertical: space.md, borderRadius: radius.pill, overflow: 'hidden', textAlign: 'center' },
});
