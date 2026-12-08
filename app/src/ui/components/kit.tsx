import { useState, type ReactNode } from 'react';
import { ChevronRight, Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { audio } from '../../services/audio';
import { colors, fonts, MIN_TOUCH, radius, space } from '../../theme/tokens';

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h1, style]} accessibilityRole="header" maxFontSizeMultiplier={1.6}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h2, style]} accessibilityRole="header" maxFontSizeMultiplier={1.6}>{children}</Text>;
}
export function P({ children, dim, style }: { children: ReactNode; dim?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.p, dim && { color: colors.textDim }, style]} maxFontSizeMultiplier={1.8}>{children}</Text>;
}

/** Arayüzdeki tüm ikonlar: tek set (lucide), tek boy, tek çizgi. */
export const ICON = { size: 18, stroke: 1.75 } as const;

export function Button({ label, onPress, kind = 'primary', disabled, style, a11y, small, icon: Icon }: {
  label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'quiet' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle>; a11y?: string; small?: boolean; icon?: LucideIcon;
}) {
  const fg = kind === 'primary' ? colors.night : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => { audio.pit(kind === 'primary' ? 1 : 0.85); onPress(); }}
      style={({ pressed }) => [
        s.btn, small && s.btnSmall,
        kind === 'primary' && s.btnPrimary, kind === 'ghost' && s.btnGhost, kind === 'quiet' && s.btnQuiet, kind === 'danger' && s.btnDanger,
        pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 }, disabled && { opacity: 0.4 }, style,
      ]}
    >
      <View style={s.btnInner}>
        {Icon && <Icon size={ICON.size} strokeWidth={ICON.stroke} color={fg} />}
        {!!label && <Text style={[s.btnText, { color: fg }, small && { fontSize: 15 }]} maxFontSizeMultiplier={1.5}>{label}</Text>}
      </View>
    </Pressable>
  );
}

/** Yuvarlak ikon butonu. */
export function IconButton({ icon: Icon, onPress, label, active, style }: { icon: LucideIcon; onPress: () => void; label: string; active?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => { audio.pit(0.9); onPress(); }}
      style={({ pressed }) => [s.icon, active && { backgroundColor: colors.accent, borderColor: colors.accent }, pressed && { transform: [{ scale: 0.94 }] }, style]}
    >
      <Icon size={ICON.size} strokeWidth={ICON.stroke} color={active ? colors.night : colors.text} />
    </Pressable>
  );
}

export function Chip({ label, onPress, selected, a11y }: { label: string; onPress: () => void; selected?: boolean; a11y?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ selected: !!selected }}
      onPress={() => { audio.pit(1.1); onPress(); }}
      style={[s.chip, selected && s.chipOn]}
    >
      <Text style={[s.chipText, selected && { color: colors.night }]} maxFontSizeMultiplier={1.5}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow<T extends string | number>({ options, value, onChange, format }: { options: readonly T[]; value: T; onChange: (v: T) => void; format?: (v: T) => string }) {
  return (
    <View style={s.row}>
      {options.map((o) => <Chip key={String(o)} label={format ? format(o) : String(o)} selected={o === value} onPress={() => onChange(o)} />)}
    </View>
  );
}

export function Swatches({ colors: list, value, onChange, label }: { colors: string[]; value: string; onChange: (c: string) => void; label: string }) {
  return (
    <View style={s.row}>
      {list.map((c, i) => (
        <Pressable
          key={c}
          accessibilityRole="button"
          accessibilityLabel={`${label} ${i + 1}`}
          accessibilityState={{ selected: c === value }}
          onPress={() => { audio.pit(1.2); onChange(c); }}
          style={[s.swatch, { backgroundColor: c }, c === value && s.swatchOn]}
        />
      ))}
    </View>
  );
}

/** Sayısal ayar: − değer + */
export function Stepper({ value, onChange, min, max, step = 1, format, label }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string; label: string }) {
  const fmt = format ?? String;
  return (
    <View style={s.stepper} accessibilityLabel={`${label}: ${fmt(value)}`} accessibilityRole="adjustable"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.min(max, Math.max(min, value + (e.nativeEvent.actionName === 'increment' ? step : -step))))}>
      <IconButton icon={Minus} label={`${label} azalt`} onPress={() => onChange(Math.max(min, +(value - step).toFixed(2)))} />
      <Text style={s.stepVal} maxFontSizeMultiplier={1.4}>{fmt(value)}</Text>
      <IconButton icon={Plus} label={`${label} artır`} onPress={() => onChange(Math.min(max, +(value + step).toFixed(2)))} />
    </View>
  );
}

/** Yatay kaydırıcı (0..1). Sürükle ya da tıkla. */
export function Slider({ value, onChange, label, width = 112 }: { value: number; onChange: (v: number) => void; label: string; width?: number }) {
  const [w, setW] = useState(width);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const at = (x: number) => onChange(clamp(x / w));
  return (
    <View
      style={[s.slider, { width }]}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)))}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => at(e.nativeEvent.locationX)}
      onResponderMove={(e) => at(e.nativeEvent.locationX)}
    >
      <View pointerEvents="none" style={s.sliderTrack}>
        <View style={[s.sliderFill, { width: `${Math.round(value * 100)}%` }]} />
      </View>
      <View pointerEvents="none" style={[s.sliderThumb, { left: value * w - 6 }]} />
    </View>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={s.field}>
      <Text style={s.label} maxFontSizeMultiplier={1.6}>{label}</Text>
      {children}
    </View>
  );
}

/** Kenar çubuğu panel içeriği: başlık, kapatma (çubuğu daraltır), kaydırılabilir gövde. */
export function PanelView({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <View style={s.panelView}>
      <View style={s.sheetHead}>
        <H2 style={{ flex: 1 }}>{title}</H2>
        <IconButton icon={ChevronRight} label="Paneli kapat" onPress={onClose} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.xl, gap: space.lg }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    </View>
  );
}

export const s = StyleSheet.create({
  h1: { fontFamily: fonts.headingBold, fontSize: 30, color: colors.text },
  h2: { fontFamily: fonts.heading, fontSize: 22, color: colors.text },
  p: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.text },
  label: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textDim, marginBottom: space.sm },
  field: { gap: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  btn: { minHeight: MIN_TOUCH + 8, paddingHorizontal: space.xl, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  btnSmall: { minHeight: MIN_TOUCH, paddingHorizontal: space.lg },
  btnPrimary: { backgroundColor: colors.accent, borderColor: colors.accentDim, borderBottomWidth: 4 },
  btnGhost: { backgroundColor: colors.panelRaised, borderColor: colors.panelBorder },
  btnQuiet: { backgroundColor: 'transparent' },
  btnDanger: { backgroundColor: colors.panelRaised, borderColor: colors.danger },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  btnText: { fontFamily: fonts.heading, fontSize: 17, color: colors.night },
  icon: { width: MIN_TOUCH + 4, height: MIN_TOUCH + 4, borderRadius: 999, backgroundColor: colors.panel, borderWidth: 2, borderColor: colors.panelBorder, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.panelRaised, borderWidth: 2, borderColor: colors.panelBorder, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  swatch: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 999, borderWidth: 3, borderColor: colors.panelBorder },
  swatchOn: { borderColor: colors.text, transform: [{ scale: 1.08 }] },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepVal: { fontFamily: fonts.heading, fontSize: 20, color: colors.text, minWidth: 72, textAlign: 'center' },
  slider: { height: MIN_TOUCH, justifyContent: 'center' },
  sliderTrack: { height: 4, borderRadius: 2, backgroundColor: colors.panelBorder, overflow: 'hidden' },
  sliderFill: { height: '100%', backgroundColor: colors.text },
  sliderThumb: { position: 'absolute', top: MIN_TOUCH / 2 - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.text },
  panelView: { flex: 1, paddingHorizontal: space.lg, paddingTop: space.md },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: space.md },
});
