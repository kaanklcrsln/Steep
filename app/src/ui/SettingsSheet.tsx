import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { t } from '../i18n';
import { useUi, type SettingsTab } from '../store/ui';
import { colors, fonts, radius, space } from '../theme/tokens';
import { ICON } from './components/kit';
import { RoomSection } from './panels/RoomPanel';
import { StatsSection } from './panels/StatsPanel';
import { GeneralSection } from './panels/SettingsPanel';

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'room', label: t('settings.tabRoom') },
  { id: 'stats', label: t('settings.tabStats') },
  { id: 'general', label: t('settings.tabGeneral') },
];

/** Sağ üstteki ayarlar düğmesinin açtığı panel: Oda · İstatistik · Genel. */
export function SettingsSheet() {
  const open = useUi((s) => s.settingsOpen);
  const tab = useUi((s) => s.settingsTab);
  const set = useUi((s) => s.set);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  if (!open) return null;
  const close = () => set({ settingsOpen: false });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={[StyleSheet.absoluteFill, st.scrim]} onPress={close} accessibilityLabel={t('common.close')} />
      <View style={[st.sheet, { width: Math.min(420, width - space.lg * 2), paddingTop: insets.top + space.lg, paddingBottom: insets.bottom }]} accessibilityViewIsModal>
        <View style={st.head}>
          <Text style={st.title} accessibilityRole="header">{t('settings.title')}</Text>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t('common.close')} style={st.close}>
            <X size={ICON.size + 2} strokeWidth={ICON.stroke} color={colors.textDim} />
          </Pressable>
        </View>
        <View style={st.tabs} accessibilityRole="tablist">
          {TABS.map((x) => {
            const on = x.id === tab;
            return (
              <Pressable key={x.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => set({ settingsTab: x.id })} style={[st.tab, on && st.tabOn]}>
                <Text style={[st.tabText, on && { color: colors.text }]}>{x.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
          {tab === 'room' && <RoomSection onEdit={() => set({ settingsOpen: false, editMode: true })} />}
          {tab === 'stats' && <StatsSection />}
          {tab === 'general' && <GeneralSection onClose={close} />}
        </ScrollView>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(10,8,14,0.35)' },
  sheet: { position: 'absolute', top: 0, right: 0, bottom: 0, backgroundColor: colors.panel, borderLeftWidth: 1, borderLeftColor: 'rgba(244,234,223,0.08)', paddingHorizontal: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: space.md },
  title: { flex: 1, fontFamily: fonts.heading, fontSize: 22, color: colors.text },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  tabs: { flexDirection: 'row', gap: space.xs, padding: space.xs, backgroundColor: colors.night, borderRadius: radius.sm + space.xs, marginBottom: space.md },
  tab: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  tabOn: { backgroundColor: colors.panelRaised },
  tabText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.textDim },
  body: { gap: space.lg, paddingBottom: space.xl },
});
