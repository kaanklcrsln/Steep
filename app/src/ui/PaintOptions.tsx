import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { t } from '../i18n';
import { FINISHES, priceOf, type FinishDef } from '../data';
import { audio } from '../services/audio';
import { useRoom } from '../store/room';
import { useUi } from '../store/ui';
import { money, useWallet } from '../store/wallet';
import { colors, fonts, radius, space } from '../theme/tokens';

/** Kaplamanın küçük desen önizlemesi (3D dokuyla aynı fikir: parke şeritleri, karo, çizgili kâğıt). */
function Swatch({ f }: { f: FinishDef }) {
  const cells: { x: number; y: number; w: number; h: number; c: string }[] = [];
  if (f.pattern === 'parke') for (let i = 0; i < 4; i++) cells.push({ x: 0, y: i * 10 + 9, w: 40, h: 1, c: f.accent }, { x: (i * 17) % 40, y: i * 10, w: 1, h: 10, c: f.accent });
  if (f.pattern === 'karo') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) cells.push({ x: i * 10, y: j * 10, w: 10, h: 10, c: f.accent });
  if (f.pattern === 'duvar-kagidi') for (let i = 0; i < 4; i++) cells.push({ x: i * 10 + 3, y: 0, w: 3, h: 40, c: f.accent });
  if (f.pattern === 'hali') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) cells.push({ x: i * 10 + 4, y: j * 10 + 4, w: 2, h: 2, c: f.accent });
  return (
    <Svg width="100%" height="100%" viewBox="0 0 40 40">
      <Rect x={0} y={0} width={40} height={40} fill={f.base} />
      {cells.map((r, i) => <Rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.c} />)}
    </Svg>
  );
}

/** Zemin ya da duvar kaplamaları: üzerine gelince odada önizlenir, tıklayınca (gerekirse satın alıp) uygulanır. */
export function PaintOptions({ kind }: { kind: 'floor' | 'wall' }) {
  const current = useRoom((s) => (kind === 'floor' ? s.floorFinish : s.wallFinish));
  const balance = useWallet((s) => s.balance);
  useWallet((s) => s.ownedFinishes); // sahiplik değişince yeniden çiz
  const ownsFinish = useWallet((s) => s.ownsFinish);
  const list = FINISHES.filter((f) => f.kind === kind);

  const apply = (f: FinishDef) => {
    const owned = ownsFinish(f.id);
    if (!owned && !useWallet.getState().buyFinish(f.id)) {
      audio.pit(0.6);
      useUi.getState().showToast(t('market.notEnough', { price: money(priceOf(f)) }));
      return;
    }
    audio.pit(owned ? 1.1 : 1.4);
    useRoom.getState().setFinish(kind, f.id);
    if (!owned) useUi.getState().showToast(`${f.name} · −${money(priceOf(f))}`);
  };
  const hover = (id: string | null) => useUi.getState().set({ preview: id ? { [kind]: id } : null });

  return (
    <View style={st.grid}>
      {list.map((f) => {
        const on = f.id === current;
        const owned = ownsFinish(f.id);
        const price = priceOf(f);
        return (
          <Pressable
            key={f.id}
            accessibilityRole="button" accessibilityState={{ selected: on }}
            accessibilityLabel={`${f.name}, ${owned ? t('market.owned') : money(price)}`}
            onHoverIn={() => hover(f.id)} onHoverOut={() => hover(null)}
            onPress={() => apply(f)}
            style={({ pressed }) => [st.item, pressed && { transform: [{ scale: 0.97 }] }]}
          >
            <View style={[st.swatch, on && st.swatchOn]}>
              <Swatch f={f} />
              {on && <View style={st.check}><Check size={12} strokeWidth={2.5} color={colors.night} /></View>}
            </View>
            <Text style={st.name} numberOfLines={2}>{f.name}</Text>
            <Text style={[st.price, !owned && price > balance && { color: colors.textMuted }]}>{owned ? t('market.owned') : money(price)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  item: { width: 72, gap: 2 },
  swatch: { width: 72, height: 56, borderRadius: radius.sm, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  swatchOn: { borderColor: colors.accent },
  check: { position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.body, fontSize: 12, color: colors.text, marginTop: 2 },
  price: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.accent, fontVariant: ['tabular-nums'] },
});
