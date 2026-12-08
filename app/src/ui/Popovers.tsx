import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { X } from 'lucide-react-native';
import { t } from '../i18n';
import { useUi } from '../store/ui';
import { money, useWallet } from '../store/wallet';
import { colors, fonts, radius, space } from '../theme/tokens';
import { AvatarStudio } from './AvatarStudio';
import { ICON } from './components/kit';
import { anchorBeside } from './components/anchor';
import { PaintOptions } from './PaintOptions';

function CloseBtn({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t('common.close')} style={st.close}>
      <X size={ICON.size} strokeWidth={ICON.stroke} color={colors.textDim} />
    </Pressable>
  );
}

/** Zemine ya da duvara tıklanınca, tıklanan noktanın yanında açılır. */
export function PaintPicker() {
  const at = useUi((s) => s.paintPicker);
  const balance = useWallet((s) => s.balance);
  const { width, height } = useWindowDimensions();
  if (!at) return null;
  const close = () => useUi.getState().set({ paintPicker: null, preview: null });
  const cardW = Math.min(352, width - space.lg * 2);
  const pos = anchorBeside(at, { w: cardW, h: 300 }, { width, height });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('common.close')} />
      <View style={[st.card, { width: cardW }, pos]} accessibilityViewIsModal>
        <View style={st.head}>
          <View style={{ flex: 1 }}>
            <Text style={st.title}>{t(at.kind === 'floor' ? 'paint.floor' : 'paint.wall')}</Text>
            <Text style={st.meta}>{t('market.balance')} {money(balance)}</Text>
          </View>
          <CloseBtn onPress={close} />
        </View>
        <PaintOptions kind={at.kind} />
        <Text style={st.hint}>{t('paint.hint')}</Text>
      </View>
    </View>
  );
}

/** Karaktere tıklanınca: tam ekran karakter stüdyosu. */
export function AvatarModal() {
  return <AvatarStudio />;
}

const st = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  card: {
    position: 'absolute', padding: space.lg, gap: space.md,
    backgroundColor: colors.panel, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(244,234,223,0.08)',
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 8 },
  },
  modal: { position: 'relative' },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  title: { fontFamily: fonts.heading, fontSize: 18, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2, fontVariant: ['tabular-nums'] },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginTop: -4, marginRight: -4 },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
});
