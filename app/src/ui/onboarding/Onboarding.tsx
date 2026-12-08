import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { t } from '../../i18n';
import { getProvince, nearestProvince } from '../../data';
import { deviceTimezone, utcLabel } from '../../domain/time';
import { notifier } from '../../services/notifications';
import { useRoom } from '../../store/room';
import { useSettings } from '../../store/settings';
import { AvatarPreview } from '../../scene/AvatarPreview';
import { useAvatar } from '../../store/avatar';
import { colors, radius, space } from '../../theme/tokens';
import { AvatarEditor } from '../AvatarEditor';
import { Button, H1, P, Row, Stepper } from '../components/kit';
import { Wordmark } from '../components/Logo';
import { ProvincePicker, TimezonePicker } from '../components/pickers';

const STEPS = ['welcome', 'room', 'location', 'timezone', 'notifications', 'avatar'] as const;
type Step = (typeof STEPS)[number];

function Frame({ title, children, onNext, onSkip, nextLabel, step }: { title: ReactNode; children: ReactNode; onNext: () => void; onSkip?: () => void; nextLabel?: string; step: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.wrap, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
      <View style={st.dots} accessibilityLabel={`Adım ${step + 1} / ${STEPS.length}`}>
        {STEPS.map((s, i) => <View key={s} style={[st.dot, i <= step && { backgroundColor: colors.accent }]} />)}
      </View>
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        {typeof title === 'string' ? <H1>{title}</H1> : title}
        {children}
      </ScrollView>
      <View style={st.footer}>
        {onSkip ? <Button kind="quiet" label={t('common.skip')} onPress={onSkip} /> : <View />}
        <Button label={nextLabel ?? t('common.next')} onPress={onNext} style={{ flex: 1, maxWidth: 260 }} />
      </View>
    </View>
  );
}

export function Onboarding() {
  const [i, setI] = useState(0);
  const st8 = useSettings();
  const avatar = useAvatar((s) => s.avatar);
  const room = useRoom();
  const [roomSize, setRoomSize] = useState(room.size);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const step: Step = STEPS[i];
  const next = () => setI((n) => Math.min(STEPS.length - 1, n + 1));
  const finish = () => {
    if (!room.initialized) room.init(roomSize);
    else room.setSize(roomSize);
    st8.set({ onboarded: true });
  };

  switch (step) {
    case 'welcome':
      return (
        <Frame step={i} title={<Wordmark height={64} />} onNext={next} nextLabel={t('onboarding.start')}>
          <AvatarPreview cfg={avatar} height={260} />
          <P>{t('onboarding.welcome1')}</P>
          <P>{t('onboarding.welcome2')}</P>
          <P>{t('onboarding.welcome3')}</P>
        </Frame>
      );
    case 'location': {
      const ask = async () => {
        try {
          const perm = await Location.requestForegroundPermissionsAsync();
          if (!perm.granted) { setLocMsg(t('onboarding.locDenied')); setPicking(true); return; }
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
          // Hassas koordinat saklanmaz: en yakın il merkezine yuvarlanır.
          const p = nearestProvince(pos.coords.latitude, pos.coords.longitude);
          st8.set({ provinceId: p.id, locationSource: 'gps' });
          setLocMsg(t('onboarding.locFound', { il: p.name }));
        } catch {
          setLocMsg(t('onboarding.locDenied'));
          setPicking(true);
        }
      };
      return (
        <Frame step={i} title={t('onboarding.locTitle')} onNext={next} onSkip={next}>
          <P>{t('onboarding.locBody')}</P>
          <View style={{ gap: space.sm }}>
            <Button label={t('onboarding.locAllow')} onPress={ask} />
            <Button kind="ghost" label={t('onboarding.locPick')} onPress={() => setPicking(true)} />
          </View>
          {locMsg && <P dim>{locMsg}</P>}
          {picking && <ProvincePicker value={st8.provinceId} onChange={(provinceId) => { st8.set({ provinceId, locationSource: 'manual' }); setLocMsg(t('onboarding.locFound', { il: getProvince(provinceId)?.name ?? '' })); }} />}
        </Frame>
      );
    }
    case 'timezone':
      return (
        <Frame step={i} title={t('onboarding.tzTitle')} onNext={next} onSkip={next}>
          <P>{t('onboarding.tzBody')}</P>
          <P dim>{t('onboarding.tzDetected', { tz: `${deviceTimezone()} (${utcLabel(deviceTimezone())})` })}</P>
          <TimezonePicker value={st8.timezone} onChange={(timezone) => st8.set({ timezone })} />
        </Frame>
      );
    case 'notifications':
      return (
        <Frame step={i} title={t('onboarding.notifTitle')} onNext={next} onSkip={next}>
          <P>{t('onboarding.notifBody')}</P>
          <Button label={t('onboarding.notifAllow')} onPress={async () => st8.set({ notifications: await notifier.request() })} />
          {st8.notifications !== 'unknown' && <P dim>{st8.notifications === 'granted' ? t('onboarding.notifGranted') : t('onboarding.notifDenied')}</P>}
        </Frame>
      );
    case 'avatar':
      return (
        <Frame step={i} title={t('onboarding.avatarTitle')} onNext={finish} onSkip={finish} nextLabel={t('onboarding.finish')}>
          <AvatarEditor />
        </Frame>
      );
    case 'room': {
      const m = (cm: number) => `${(cm / 100).toLocaleString('tr-TR', { minimumFractionDigits: 1 })} m`;
      return (
        <Frame step={i} title={t('onboarding.roomTitle')} onNext={next} onSkip={next}>
          <P>{t('onboarding.roomBody')}</P>
          <Row label={t('onboarding.width')}><Stepper label={t('onboarding.width')} value={roomSize.w} min={250} max={600} step={50} format={m} onChange={(w) => setRoomSize({ ...roomSize, w })} /></Row>
          <Row label={t('onboarding.depth')}><Stepper label={t('onboarding.depth')} value={roomSize.d} min={250} max={600} step={50} format={m} onChange={(d) => setRoomSize({ ...roomSize, d })} /></Row>
          <View style={st.roomBox}>
            <View style={{ width: roomSize.w / 4, height: roomSize.d / 4, backgroundColor: colors.wood, borderRadius: 8, borderWidth: 4, borderColor: colors.wallPaint }} accessibilityLabel={`${m(roomSize.w)} × ${m(roomSize.d)} oda`} />
          </View>
        </Frame>
      );
    }
  }
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.night, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 6, marginBottom: space.md },
  dot: { width: 22, height: 6, borderRadius: 3, backgroundColor: colors.panelBorder },
  body: { gap: space.lg, padding: space.xl, width: '100%', maxWidth: 560, alignSelf: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, width: '100%', maxWidth: 560 },
  roomBox: { alignItems: 'center', justifyContent: 'center', padding: space.lg, backgroundColor: colors.panel, borderRadius: radius.md },
});
