import { createElement, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Armchair, BedSingle, Circle, LibraryBig, Package, RectangleHorizontal, ShoppingBag, Sprout, X, type LucideIcon } from 'lucide-react-native';
import { t } from '../i18n';
import { ECONOMY } from '../config';
import { FURNITURE, priceOf, type FurnitureDef } from '../data';
import { audio } from '../services/audio';
import { useRoom } from '../store/room';
import { useUi } from '../store/ui';
import { money, useWallet } from '../store/wallet';
import { colors, fonts, radius, space } from '../theme/tokens';
import { ICON } from './components/kit';
import { PaintOptions } from './PaintOptions';

const ICONS: Record<string, LucideIcon> = { bed: BedSingle, armchair: Armchair, plant: Sprout, shelf: LibraryBig, rug: RectangleHorizontal, pouf: Circle };
const iconOf = (d: FurnitureDef) => (d.model.type === 'procedural' ? ICONS[d.model.id] : undefined) ?? Package;
/** Markette satılanlar: başlangıç eşyaları dışında dolarla alınabilen her şey, ucuzdan pahalıya. */
const FOR_SALE = FURNITURE.filter((f) => !f.starter && priceOf(f) > 0).sort((a, b) => priceOf(a) - priceOf(b));

function buy(d: FurnitureDef) {
  if (!useWallet.getState().spend(priceOf(d))) {
    audio.pit(0.6);
    useUi.getState().showToast(t('market.notEnough', { price: money(priceOf(d)) }));
    return;
  }
  audio.pit(1.4);
  const room = useRoom.getState();
  useRoom.setState({ storage: [...room.storage, d.id] });
  const placed = useRoom.getState().placeFromStorage(d.id);
  if (placed) {
    // Hemen taşıyabilsin: düzenleme modunda seçili gelir
    useUi.getState().set({ marketOpen: false, editMode: true, selectedUid: placed.uid });
    useUi.getState().showToast(t('market.bought', { name: d.name }));
  } else {
    useUi.getState().showToast(t('market.noSpace', { name: d.name }));
  }
}

function ItemRow({ d }: { d: FurnitureDef }) {
  const balance = useWallet((s) => s.balance);
  const count = useRoom((s) => s.items.filter((i) => i.itemId === d.id).length + s.storage.filter((id) => id === d.id).length);
  const price = priceOf(d);
  const can = balance >= price;
  const swatches = Object.values(d.colors ?? {}).slice(0, 3) as string[];
  return (
    <View style={st.row}>
      <View style={st.thumb}>
        {createElement(iconOf(d), { size: 22, strokeWidth: ICON.stroke, color: colors.text })}
        <View style={st.dots}>{swatches.map((c, i) => <View key={i} style={[st.dot, { backgroundColor: c }]} />)}</View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={st.name} numberOfLines={1}>{d.name}</Text>
        <Text style={st.meta}>{d.size.w}×{d.size.d} cm{count ? ` · ${t('market.inRoom', { n: count })}` : ''}</Text>
      </View>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`${d.name} ${t('market.buy')}, ${money(price)}`} accessibilityState={{ disabled: !can }}
        onPress={() => buy(d)}
        style={({ pressed }) => [st.buy, !can && st.buyOff, pressed && { transform: [{ scale: 0.97 }] }]}
      >
        <Text style={[st.buyText, !can && { color: colors.textMuted }]}>{money(price)}</Text>
      </Pressable>
    </View>
  );
}

/** Soldan açılan mini market: mobilya ve boyalar. */
export function Market() {
  const open = useUi((s) => s.marketOpen);
  const balance = useWallet((s) => s.balance);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<'furniture' | 'paint'>('furniture');
  const set = useUi((s) => s.set);
  const screenOpen = useUi((s) => s.screenOpen);

  if (!open && screenOpen) return null;
  if (!open) {
    return (
      <Pressable
        accessibilityRole="button" accessibilityLabel={t('market.open')}
        onPress={() => { audio.pit(); set({ marketOpen: true, settingsOpen: false, paintPicker: null, windowPicker: null, preview: null }); }}
        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [st.handle, hovered && { backgroundColor: colors.panelRaised }]}
      >
        <ShoppingBag size={ICON.size} strokeWidth={ICON.stroke} color={colors.text} />
        <Text style={st.handleText}>{t('market.title')}</Text>
      </Pressable>
    );
  }
  const close = () => set({ marketOpen: false, preview: null });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={[StyleSheet.absoluteFill, st.scrim]} onPress={close} accessibilityLabel={t('common.close')} />
      <View style={[st.sheet, { width: Math.min(380, width - space.xl * 2), paddingTop: insets.top + space.lg, paddingBottom: insets.bottom }]} accessibilityViewIsModal>
        <View style={st.head}>
          <View style={{ flex: 1 }}>
            <Text style={st.title} accessibilityRole="header">{t('market.title')}</Text>
            <Text style={st.sub}>{t('market.earnHint', { amount: money(ECONOMY.perFocusRound) })}</Text>
          </View>
          <Text style={st.balance}>{money(balance)}</Text>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t('common.close')} style={st.close}>
            <X size={ICON.size + 2} strokeWidth={ICON.stroke} color={colors.textDim} />
          </Pressable>
        </View>
        <View style={st.tabs} accessibilityRole="tablist">
          {(['furniture', 'paint'] as const).map((id) => (
            <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => setTab(id)} style={[st.tab, tab === id && st.tabOn]}>
              <Text style={[st.tabText, tab === id && { color: colors.text }]}>{t(id === 'furniture' ? 'market.furniture' : 'market.paint')}</Text>
            </Pressable>
          ))}
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={st.body}>
          {tab === 'furniture' && FOR_SALE.map((d) => <ItemRow key={d.id} d={d} />)}
          {tab === 'paint' && (
            <>
              <Text style={st.section}>{t('paint.floor')}</Text>
              <PaintOptions kind="floor" />
              <Text style={st.section}>{t('paint.wall')}</Text>
              <PaintOptions kind="wall" />
              <Text style={st.sub}>{t('paint.hint')}</Text>
            </>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  handle: {
    position: 'absolute', left: 0, top: '38%', width: 56, paddingVertical: space.md, gap: space.xs, alignItems: 'center',
    backgroundColor: 'rgba(37,31,44,0.92)', borderTopRightRadius: radius.md, borderBottomRightRadius: radius.md,
    borderWidth: 1, borderLeftWidth: 0, borderColor: 'rgba(244,234,223,0.08)',
  },
  handleText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.textDim },
  scrim: { backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { position: 'absolute', top: 0, left: 0, bottom: 0, backgroundColor: colors.panel, borderRightWidth: 1, borderRightColor: 'rgba(244,234,223,0.08)', paddingHorizontal: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  title: { fontFamily: fonts.heading, fontSize: 22, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  balance: { fontFamily: fonts.headingBold, fontSize: 20, color: colors.accent, fontVariant: ['tabular-nums'] },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  tabs: { flexDirection: 'row', gap: space.xs, padding: space.xs, backgroundColor: colors.night, borderRadius: radius.sm + space.xs, marginBottom: space.md },
  tab: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  tabOn: { backgroundColor: colors.panelRaised },
  tabText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.textDim },
  body: { gap: space.sm, paddingBottom: space.xl },
  section: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textDim, marginTop: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, borderRadius: radius.md, backgroundColor: colors.panelRaised },
  thumb: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.night, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontFamily: fonts.heading, fontSize: 15, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  buy: { minWidth: 64, height: 40, paddingHorizontal: space.md, borderRadius: radius.sm, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  buyOff: { backgroundColor: colors.panel },
  buyText: { fontFamily: fonts.heading, fontSize: 15, color: colors.night, fontVariant: ['tabular-nums'] },
});
