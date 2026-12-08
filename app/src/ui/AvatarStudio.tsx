import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Check, Dices, Eye, Footprints, Glasses, Redo2, Scissors, Shirt, Smile, Undo2, X, type LucideIcon } from 'lucide-react-native';
import { t } from '../i18n';
import { AVATAR_OPTIONS } from '../data';
import { audio } from '../services/audio';
import { useAvatar, type AvatarConfig } from '../store/avatar';
import { useUi } from '../store/ui';
import { useReduceMotion } from '../hooks/useReduceMotion';
import type { Activity, Region } from '../scene/Avatar';
import { StudioCanvas, Thumbnailer, getThumb, requestThumb, thumbKey, useThumbVersion, type Focus, type Shot } from '../scene/AvatarStudio3D';
import { colors, fonts, radius, space } from '../theme/tokens';
import { Button, ICON, IconButton } from './components/kit';
import { BAR_WIDE } from './BottomBar';

type Tab = 'hair' | 'face' | 'eyes' | 'top' | 'bottom' | 'shoes' | 'acc';
type Field = keyof AvatarConfig;
type Opt = { id: string; name: string };
type Tone = { hex: string; name: string };
type IconLike = LucideIcon | ((p: { size: number; color: string; strokeWidth: number }) => React.ReactElement);

/** lucide'de pantolon yok: aynı çizgi kalınlığında küçük bir çizim. */
function Pants({ size, color, strokeWidth }: { size: number; color: string; strokeWidth: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 3h12l1 18h-5l-2-11-2 11H5z" />
      <Path d="M6 7h12" />
    </Svg>
  );
}

const O = AVATAR_OPTIONS;
const TONES: Tone[] = [...O.skinTones, ...O.hairTones, ...O.clothTones, ...O.moreTones];
const toneName = (hex: string) => TONES.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? hex;

interface ModelRow { field: Field; title: string; opts: Opt[]; shot: Shot; prep?: Partial<AvatarConfig> }
interface TabDef { id: Tab; label: string; icon: IconLike; focus: Focus; models: ModelRow[]; color?: { field: Field; title: string; tones: Tone[] } }

const TABS: TabDef[] = [
  { id: 'hair', label: t('studio.hair'), icon: Scissors, focus: 'head', models: [{ field: 'hairStyle', title: t('studio.hairStyle'), opts: O.hairStyle, shot: 'head', prep: { hat: 'yok' } }], color: { field: 'hairColor', title: t('studio.hairColor'), tones: O.hairTones } },
  { id: 'face', label: t('studio.face'), icon: Smile, focus: 'head', models: [{ field: 'eyes', title: t('studio.eyeShape'), opts: O.eyes, shot: 'face', prep: { glasses: 'yok' } }], color: { field: 'skin', title: t('studio.skin'), tones: O.skinTones } },
  { id: 'eyes', label: t('studio.eyes'), icon: Eye, focus: 'head', models: [{ field: 'eyes', title: t('studio.eyeShape'), opts: O.eyes, shot: 'face', prep: { glasses: 'yok' } }] },
  { id: 'top', label: t('studio.top'), icon: Shirt, focus: 'torso', models: [{ field: 'top', title: t('studio.top'), opts: O.top, shot: 'torso' }], color: { field: 'topColor', title: t('studio.color'), tones: O.clothTones } },
  { id: 'bottom', label: t('studio.bottom'), icon: Pants, focus: 'legs', models: [{ field: 'bottom', title: t('studio.bottom'), opts: O.bottom, shot: 'legs' }], color: { field: 'bottomColor', title: t('studio.color'), tones: O.clothTones } },
  { id: 'shoes', label: t('studio.shoes'), icon: Footprints, focus: 'legs', models: [{ field: 'shoes', title: t('studio.shoes'), opts: O.shoes, shot: 'feet' }], color: { field: 'shoeColor', title: t('studio.color'), tones: O.clothTones } },
  { id: 'acc', label: t('studio.acc'), icon: Glasses, focus: 'head', models: [{ field: 'glasses', title: t('studio.glasses'), opts: O.glasses, shot: 'face' }, { field: 'hat', title: t('studio.hat'), opts: O.hat, shot: 'head' }] },
];
const TAB = Object.fromEntries(TABS.map((d) => [d.id, d])) as Record<Tab, TabDef>;
const TAB_OF: Record<Region, Tab> = { hair: 'hair', skin: 'face', eyes: 'eyes', top: 'top', bottom: 'bottom', shoes: 'shoes', glasses: 'acc', hat: 'acc' };
const REGION_LABEL: Record<Region, string> = {
  hair: t('studio.hair'), skin: t('studio.skinRegion'), eyes: t('studio.eyes'), top: t('studio.top'),
  bottom: t('studio.bottom'), shoes: t('studio.shoes'), glasses: t('studio.glasses'), hat: t('studio.hat'),
};
const REACTION: Partial<Record<Tab, [Activity, number]>> = { hair: ['showHair', 1400], top: ['showTop', 1400], bottom: ['hop', 600], shoes: ['hop', 600] };

/* ---------- Uyumlu rastgele: kıyafet renkleri birbirini tamamlar, saç çoğunlukla doğal ---------- */
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const CALM = ['#3B4A6B', '#2B2530', '#6B8FB5', '#5C4033', '#EDE0CC', '#8A9A5B'];
function randomFor(c: AvatarConfig, tab: Tab | null): AvatarConfig {
  const loud = O.clothTones.map((x) => x.hex).filter((h) => !CALM.includes(h));
  const topColor = tab === 'top' ? pick([...loud, ...CALM].filter((h) => h !== c.bottomColor)) : pick(loud);
  const all: AvatarConfig = {
    skin: pick(O.skinTones).hex,
    hairStyle: pick(O.hairStyle).id,
    hairColor: Math.random() < 0.85 ? pick(O.hairTones.slice(0, 9)).hex : pick(O.hairTones.slice(9)).hex,
    eyes: pick(O.eyes).id,
    top: pick(O.top).id, topColor,
    bottom: pick(O.bottom).id, bottomColor: pick(CALM.filter((h) => h !== (tab ? c.topColor : topColor))),
    shoes: pick(O.shoes).id, shoeColor: pick(['#2B2530', '#5C4033', '#EDE0CC', tab ? c.topColor : topColor]),
    glasses: Math.random() < 0.3 ? pick(O.glasses.slice(1)).id : 'yok',
    hat: Math.random() < 0.25 ? pick(O.hat.slice(1)).id : 'yok',
  };
  if (!tab) return all;
  const d = TAB[tab];
  const fields = [...d.models.map((m) => m.field), ...(d.color ? [d.color.field] : [])];
  return { ...c, ...Object.fromEntries(fields.map((f) => [f, all[f]])) };
}

/** Karaktere tıklanınca açılan tam ekran stüdyo. */
export function AvatarStudio() {
  const open = useUi((s) => s.avatarOpen);
  return open ? <Studio /> : null;
}

function Studio() {
  const saved = useAvatar((s) => s.avatar);
  const [hist, setHist] = useState(() => ({ list: [saved], i: 0 }));
  const draft = hist.list[hist.i];
  const [tab, setTab] = useState<Tab | null>(null);
  const [hover, setHover] = useState<{ region: Region; x: number; y: number } | null>(null);
  const [flash, setFlash] = useState<Region | null>(null);
  const [act, setAct] = useState<Activity>('stand');
  const [touched, setTouched] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const reduce = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= BAR_WIDE;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const react = (a: Activity, ms: number) => { if (reduce) return; setAct(a); later(() => setAct('stand'), ms); };
  const select = (next: Tab | null, region?: Region) => {
    setTab(next); setTouched(true);
    if (!next) return;
    audio.pit(1.1);
    const r = region ?? (Object.keys(TAB_OF) as Region[]).find((k) => TAB_OF[k] === next)!;
    setFlash(r); later(() => setFlash(null), 700);
    const re = REACTION[next];
    if (re) react(re[0], re[1]);
  };
  const commit = (cfg: AvatarConfig, say: string) => {
    setHist((h) => ({ list: [...h.list.slice(0, h.i + 1), cfg], i: h.i + 1 }));
    audio.pit(1.35); // kil "pıt"
    react('hop', 450);
    AccessibilityInfo.announceForAccessibility?.(say);
  };
  const apply = (field: Field, value: string, label: string) => {
    if (draft[field] === value) return;
    commit({ ...draft, [field]: value }, label);
  };
  const undo = () => setHist((h) => ({ ...h, i: Math.max(0, h.i - 1) }));
  const redo = () => setHist((h) => ({ ...h, i: Math.min(h.list.length - 1, h.i + 1) }));
  const random = () => commit(randomFor(draft, tab), t('studio.randomized'));
  const close = () => useUi.getState().set({ avatarOpen: false });
  const tryClose = () => (dirty ? setConfirm(true) : close());
  const save = () => {
    useAvatar.getState().setAvatar(draft);
    useUi.getState().showToast(t('studio.saved'));
    close();
  };

  // Klavye: Esc kapat, Ctrl/Cmd+Z geri al, +Shift yinele
  const keys = useRef({ tryClose, undo, redo, confirm });
  useEffect(() => { keys.current = { tryClose, undo, redo, confirm }; });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (e.key === 'Escape') { if (k.confirm) setConfirm(false); else k.tryClose(); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) k.redo(); else k.undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const panel = (
    <View style={[st.panel, wide ? { width: 400, paddingTop: insets.top + space.lg } : { height: Math.round(height * 0.5), borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }]}>
      <ScrollView horizontal={!wide} showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={[st.tabs, wide && { flexWrap: 'wrap' }]} accessibilityRole="tablist">
        {TABS.map((d) => {
          const on = tab === d.id;
          const Icon = d.icon;
          return (
            <Pressable
              key={d.id} accessibilityRole="tab" accessibilityLabel={d.label} accessibilityState={{ selected: on }}
              onPress={() => select(on ? null : d.id)}
              style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [st.tab, hovered && !on && { backgroundColor: colors.panelRaised }, on && st.tabOn]}
            >
              <Icon size={22} strokeWidth={ICON.stroke} color={on ? colors.night : colors.text} />
              <Text style={[st.tabText, on && { color: colors.night }]} numberOfLines={1}>{d.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={st.body}>
        {!tab && <Text style={st.empty}>{t('studio.pick')}</Text>}
        {tab && TAB[tab].models.map((m) => <ModelStrip key={m.field} row={m} draft={draft} wide={wide} onPick={(o) => apply(m.field, o.id, `${m.title}: ${o.name}`)} />)}
        {tab && TAB[tab].color && <ColorRow key={tab} def={TAB[tab].color!} value={draft[TAB[tab].color!.field]} onPick={(c) => apply(TAB[tab].color!.field, c.hex, `${TAB[tab].color!.title}: ${c.name}`)} />}
      </ScrollView>
      <View style={{ paddingBottom: insets.bottom + space.md, paddingTop: space.sm }}>
        <Button label={t('studio.save')} onPress={save} />
      </View>
    </View>
  );

  return (
    <View style={[StyleSheet.absoluteFill, st.root]} accessibilityViewIsModal>
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
        {wide && panel}
        <View style={{ flex: 1 }}>
          <Backdrop />
          <StudioCanvas
            // Saç sekmesinde şapka geçici olarak çıkar ki saç görünsün
            cfg={tab === 'hair' && draft.hat !== 'yok' ? { ...draft, hat: 'yok' } : draft} activity={act} focus={tab ? TAB[tab].focus : 'full'} highlight={hover?.region ?? flash} reduceMotion={reduce}
            onPick={(r) => select(r ? TAB_OF[r] : null, r ?? undefined)}
            onHover={(h) => setHover((p) => (h && p && p.region === h.region && Math.abs(p.x - h.x) < 4 && Math.abs(p.y - h.y) < 4 ? p : h))}
          />
          {hover && wide && (
            <View pointerEvents="none" style={[st.tip, { left: hover.x + 14, top: hover.y + 10 }]}>
              <Text style={st.tipText}>{REGION_LABEL[hover.region]}</Text>
            </View>
          )}
          {!touched && (
            <View pointerEvents="none" style={[st.hint, { top: insets.top + (wide ? space.lg : space.md + 56) }]}>
              <Text style={st.hintText}>{t('studio.hint')}</Text>
            </View>
          )}
          <View style={[st.tools, { top: insets.top + space.md }]}>
            <IconButton icon={Undo2} label={t('studio.undo')} onPress={undo} style={hist.i === 0 && st.off} />
            <IconButton icon={Redo2} label={t('studio.redo')} onPress={redo} style={hist.i >= hist.list.length - 1 && st.off} />
            <IconButton icon={Dices} label={tab ? t('studio.randomTab', { tab: TAB[tab].label }) : t('studio.random')} onPress={random} />
            <IconButton icon={X} label={t('common.close')} onPress={tryClose} />
          </View>
        </View>
        {!wide && panel}
      </View>
      {confirm && (
        <View style={[StyleSheet.absoluteFill, st.scrim]}>
          <View style={st.confirm} accessibilityViewIsModal accessibilityRole="alert">
            <Text style={st.confirmTitle}>{t('studio.unsavedTitle')}</Text>
            <Text style={st.empty}>{t('studio.unsavedBody')}</Text>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
              <Button kind="ghost" label={t('common.cancel')} onPress={() => setConfirm(false)} style={{ flex: 1 }} />
              <Button kind="danger" label={t('studio.discard')} onPress={close} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      )}
      {Platform.OS === 'web' && <Thumbnailer />}
    </View>
  );
}

function Backdrop() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="studioBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3A3046" />
          <Stop offset="1" stopColor="#1C1822" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#studioBg)" />
    </Svg>
  );
}

/** Parçanın gerçek modelinden üretilmiş küçük resimler; seçili olan vurgulu. */
function ModelStrip({ row, draft, wide, onPick }: { row: ModelRow; draft: AvatarConfig; wide: boolean; onPick: (o: Opt) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text style={st.rowTitle}>{row.title}</Text>
      <ScrollView horizontal={!wide} scrollEnabled={!wide} showsHorizontalScrollIndicator={false} contentContainerStyle={[st.grid, !wide && { flexWrap: 'nowrap' }]}>
        {row.opts.map((o) => (
          <Tile key={o.id} opt={o} on={draft[row.field] === o.id} cfg={{ ...draft, ...row.prep, [row.field]: o.id }} shot={row.shot} size={wide ? 112 : 84} onPress={() => onPick(o)} />
        ))}
      </ScrollView>
    </View>
  );
}

const lastShown = new Map<string, string>();

function Tile({ opt, on, cfg, shot, size, onPress }: { opt: Opt; on: boolean; cfg: AvatarConfig; shot: Shot; size: number; onPress: () => void }) {
  useThumbVersion();
  const web = Platform.OS === 'web';
  const key = thumbKey(cfg, shot);
  useEffect(() => { if (web) requestThumb(cfg, shot); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // Renk değişince yeni resim gelene kadar eskisi görünsün
  const slot = `${shot}|${opt.id}`;
  const fresh = getThumb(key);
  if (fresh) lastShown.set(slot, fresh);
  const img = fresh ?? lastShown.get(slot);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={opt.name} accessibilityState={{ selected: on }} onPress={onPress}
      style={({ hovered, pressed }: { pressed: boolean; hovered?: boolean }) => [st.tile, { width: size }, hovered && { backgroundColor: colors.panelRaised }, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <View style={[st.thumb, { width: size, height: size }, on && st.thumbOn]}>
        {img ? <Image source={{ uri: img }} style={{ width: size - 4, height: size - 4 }} /> : <View style={st.thumbEmpty} />}
        {on && <View style={st.check}><Check size={12} strokeWidth={2.5} color={colors.night} /></View>}
      </View>
      <Text style={[st.tileText, on && { color: colors.text }]} numberOfLines={1}>{opt.name}</Text>
    </Pressable>
  );
}

/** Bölgeye özel adlı renkler; sonunda "Diğer renkler". Ad üzerine gelince başlıkta görünür. */
function ColorRow({ def, value, onPick }: { def: NonNullable<TabDef['color']>; value: string; onPick: (c: Tone) => void }) {
  const [more, setMore] = useState(false);
  const [hov, setHov] = useState<string | null>(null);
  const list = more ? [...def.tones, ...O.moreTones.filter((m) => !def.tones.some((d) => d.hex === m.hex))] : def.tones;
  return (
    <View style={{ gap: space.sm }}>
      <Text style={st.rowTitle}>{def.title} <Text style={st.rowSub}>· {hov ?? toneName(value)}</Text></Text>
      <View style={st.swatches}>
        {list.map((c) => {
          const on = c.hex.toLowerCase() === value.toLowerCase();
          return (
            <Pressable
              key={c.hex} accessibilityRole="button" accessibilityLabel={c.name} accessibilityState={{ selected: on }}
              onHoverIn={() => setHov(c.name)} onHoverOut={() => setHov(null)} onPress={() => onPick(c)}
              style={[st.swatchRing, on && { borderColor: colors.accent }]}
            >
              <View style={[st.swatch, { backgroundColor: c.hex }]} />
            </Pressable>
          );
        })}
        <Pressable onPress={() => setMore((m) => !m)} accessibilityRole="button" style={st.more}>
          <Text style={st.moreText}>{more ? t('studio.fewerColors') : t('studio.moreColors')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { backgroundColor: '#1C1822' },
  panel: { backgroundColor: colors.panel, paddingHorizontal: space.lg, gap: space.md, borderRightWidth: 1, borderRightColor: 'rgba(244,234,223,0.08)' },
  tabs: { flexDirection: 'row', gap: space.xs, paddingTop: space.md },
  tab: { width: 84, height: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 4 },
  tabOn: { backgroundColor: colors.accent },
  tabText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.textDim },
  body: { gap: space.lg, paddingBottom: space.md },
  empty: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.textMuted },
  rowTitle: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  rowSub: { fontFamily: fonts.body, fontSize: 14, color: colors.textDim },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { gap: 4, borderRadius: radius.md, paddingBottom: 4 },
  thumb: { borderRadius: radius.md, backgroundColor: colors.night, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent', overflow: 'hidden' },
  thumbOn: { borderColor: colors.accent },
  thumbEmpty: { width: '40%', height: '40%', borderRadius: 999, backgroundColor: colors.panelRaised },
  check: { position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.textDim, textAlign: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, alignItems: 'center' },
  swatchRing: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(0,0,0,0.25)' },
  more: { height: 36, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.panelRaised, justifyContent: 'center', marginLeft: space.xs },
  moreText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
  tip: { position: 'absolute', paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.panel },
  tipText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
  hint: { position: 'absolute', alignSelf: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: 'rgba(37,31,44,0.85)' },
  hintText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  tools: { position: 'absolute', right: space.md, flexDirection: 'row', gap: space.sm },
  off: { opacity: 0.35 },
  scrim: { backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  confirm: { width: 400, maxWidth: '92%', padding: space.lg, gap: space.sm, borderRadius: radius.lg, backgroundColor: colors.panel },
  confirmTitle: { fontFamily: fonts.heading, fontSize: 18, color: colors.text },
});
