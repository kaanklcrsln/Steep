import { Platform, Text, View } from 'react-native';
import { t } from '../../i18n';
import { APP_NAME } from '../../config';
import { ACTIVE } from '../../services/weather';
import { useSettings } from '../../store/settings';
import { useRoom } from '../../store/room';
import { useUi } from '../../store/ui';
import { useSystemReduceMotion } from '../../hooks/useReduceMotion';
import { colors, fonts, space } from '../../theme/tokens';
import { Button, ChipRow, H2, P, Row, Stepper } from '../components/kit';
import { ProvincePicker, TimezonePicker } from '../components/pickers';
import AsyncStorage from '@react-native-async-storage/async-storage';

const pct = (v: number) => `%${Math.round(v * 100)}`;

export function GeneralSection({ onClose }: { onClose: () => void }) {
  const st = useSettings();
  const sysReduce = useSystemReduceMotion();
  const timeOffsetMin = useUi((s) => s.timeOffsetMin);
  const p = st.pomodoro;
  return (
    <>
      <Row label={t('settings.location')}><ProvincePicker value={st.provinceId} onChange={(provinceId) => st.set({ provinceId, locationSource: 'manual' })} /></Row>
      <Row label={t('settings.timezone')}><TimezonePicker value={st.timezone} onChange={(timezone) => st.set({ timezone })} /></Row>

      <H2>{t('settings.pomodoro')}</H2>
      <Row label={t('settings.focusMin')}><Stepper label={t('settings.focusMin')} value={p.focusMin} min={1} max={90} step={5} format={(n) => t('common.minutes', { n })} onChange={(focusMin) => st.set({ pomodoro: { ...p, focusMin } })} /></Row>
      <Row label={t('settings.shortMin')}><Stepper label={t('settings.shortMin')} value={p.shortMin} min={1} max={30} format={(n) => t('common.minutes', { n })} onChange={(shortMin) => st.set({ pomodoro: { ...p, shortMin } })} /></Row>
      <Row label={t('settings.longMin')}><Stepper label={t('settings.longMin')} value={p.longMin} min={5} max={60} step={5} format={(n) => t('common.minutes', { n })} onChange={(longMin) => st.set({ pomodoro: { ...p, longMin } })} /></Row>
      <Row label={t('settings.roundsUntilLong')}><Stepper label={t('settings.roundsUntilLong')} value={p.roundsUntilLong} min={2} max={8} onChange={(roundsUntilLong) => st.set({ pomodoro: { ...p, roundsUntilLong } })} /></Row>

      <H2>{t('settings.audio')}</H2>
      <Row label={t('radio.ambient')}><Stepper label={t('radio.ambient')} value={st.audio.ambient} min={0} max={1} step={0.1} format={pct} onChange={(ambient) => st.set({ audio: { ...st.audio, ambient } })} /></Row>
      <Row label={t('radio.ui')}><Stepper label={t('radio.ui')} value={st.audio.ui} min={0} max={1} step={0.1} format={pct} onChange={(ui) => st.set({ audio: { ...st.audio, ui } })} /></Row>
      <P dim style={{ fontSize: 13 }}>{t('radio.placeholder')}</P>

      <H2>{t('settings.quality')}</H2>
      <ChipRow options={['auto', 'high', 'low'] as const} value={st.quality} format={(q) => t(q === 'auto' ? 'settings.qAuto' : q === 'high' ? 'settings.qHigh' : 'settings.qLow')} onChange={(quality) => st.set({ quality })} />
      <Row label={`${t('settings.reduceMotion')} · ${t('settings.reduceMotionSys', { v: sysReduce ? t('common.on') : t('common.off') })}`}>
        <ChipRow options={['system', 'on', 'off'] as const} value={st.reduceMotion} format={(v) => (v === 'system' ? 'Sistem' : v === 'on' ? t('common.on') : t('common.off'))} onChange={(reduceMotion) => st.set({ reduceMotion })} />
      </Row>
      <Row label={t('settings.lampMode')}>
        <ChipRow options={['auto', 'on', 'off'] as const} value={st.lampMode} format={(v) => (v === 'auto' ? t('lamp.auto') : v === 'on' ? t('common.on') : t('common.off'))} onChange={(lampMode) => st.set({ lampMode })} />
      </Row>

      <H2>{t('settings.about')}</H2>
      <P dim>{APP_NAME} · Faz 1 prototip ({Platform.OS})</P>
      <P dim>{t('settings.attribution')} [{ACTIVE.id}]</P>

      <Row label={t('settings.fontTest')}>
        <View style={{ gap: 2 }}>
          {(['IBMPlexSerif_400Regular', 'IBMPlexSerif_400Regular_Italic', 'IBMPlexSerif_500Medium', 'IBMPlexSerif_600SemiBold'] as const).map((f) => (
            <Text key={f} style={{ fontFamily: f, color: colors.text, fontSize: 16 }}>{f.split('_')[0]} {f.split('_')[1]}: ğüşıöç İĞÜŞÖÇ · Işık, İstanbul</Text>
          ))}
        </View>
      </Row>

      <Row label="Geliştirici: saati kaydır (ışık testi)">
        <Stepper label="Saat kaydırma" value={timeOffsetMin / 60} min={-12} max={12} step={1} format={(h) => (h > 0 ? `+${h} sa` : `${h} sa`)} onChange={(h) => useUi.getState().set({ timeOffsetMin: h * 60 })} />
      </Row>
      <View style={{ gap: space.sm }}>
        <Button kind="ghost" label={t('settings.devAllItems')} onPress={() => { useRoom.getState().grantAll(); st.set({ devAllItems: true }); }} />
        <Button kind="ghost" label={t('settings.resetOnboarding')} onPress={() => { st.set({ onboarded: false }); onClose(); }} />
        <Button kind="danger" label={t('settings.resetAll')} onPress={async () => {
          const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('dem:'));
          await AsyncStorage.multiRemove(keys);
          if (Platform.OS === 'web' && typeof location !== 'undefined') location.reload();
        }} />
      </View>
      <Text style={{ fontFamily: fonts.body, color: colors.textMuted, fontSize: 12 }}>Hesabını ve verilerini silme (KVKK) Faz 2&apos;de hesap sistemiyle gelecek; şu an tüm veriler yalnızca bu cihazda.</Text>
    </>
  );
}
