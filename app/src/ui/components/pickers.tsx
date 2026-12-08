import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { t } from '../../i18n';
import { PROVINCES } from '../../data';
import { TIMEZONES, deviceTimezone, utcLabel } from '../../domain/time';
import { colors, fonts, MIN_TOUCH, radius, space } from '../../theme/tokens';
import { ChipRow, Stepper } from './kit';

export function ProvincePicker({ value, onChange }: { value: number; onChange: (id: number) => void }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = q.trim().toLocaleLowerCase('tr');
    if (n) return PROVINCES.filter((p) => p.name.toLocaleLowerCase('tr').includes(n)).slice(0, 12);
    // Arama yokken: seçili il + en kalabalık birkaç il
    const popular = [34, 6, 35, 16, 7, 1, 42, 27, 61, 55];
    return [value, ...popular.filter((id) => id !== value)].map((id) => PROVINCES.find((p) => p.id === id)!).filter(Boolean);
  }, [q, value]);
  return (
    <View style={{ gap: space.sm }}>
      <TextInput value={q} onChangeText={setQ} placeholder={t('onboarding.locSearch')} placeholderTextColor={colors.textMuted} style={st.input} accessibilityLabel={t('onboarding.locSearch')} />
      <View style={st.list}>
        {list.map((p) => (
          <Pressable key={p.id} onPress={() => onChange(p.id)} accessibilityRole="button" accessibilityState={{ selected: p.id === value }} style={[st.item, p.id === value && st.itemOn]}>
            <Text style={[st.itemText, p.id === value && { color: colors.night }]}>{p.name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function TimezonePicker({ value, onChange }: { value: string; onChange: (tz: string) => void }) {
  const dev = deviceTimezone();
  const options = Array.from(new Set([dev, ...TIMEZONES]));
  return <ChipRow options={options} value={value} format={(tz) => `${tz.split('/').pop()?.replace('_', ' ')} (${utcLabel(tz)})`} onChange={onChange} />;
}

export function HourRange({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  const h = (s: string) => parseInt(s, 10);
  const f = (n: number) => `${String(n).padStart(2, '0')}:00`;
  return (
    <View style={{ gap: space.sm }}>
      <Stepper label="Başlangıç" value={h(from)} min={0} max={h(to) - 1} format={f} onChange={(v) => onChange(f(v), to)} />
      <Stepper label="Bitiş" value={h(to)} min={h(from) + 1} max={24} format={f} onChange={(v) => onChange(from, f(v))} />
    </View>
  );
}

const st = StyleSheet.create({
  input: { minHeight: 48, borderRadius: radius.md, backgroundColor: colors.night, borderWidth: 2, borderColor: colors.panelBorder, color: colors.text, paddingHorizontal: space.lg, fontFamily: fonts.body, fontSize: 16 },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  item: { minHeight: MIN_TOUCH, paddingHorizontal: space.md, justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.panelRaised },
  itemOn: { backgroundColor: colors.accent },
  itemText: { fontFamily: fonts.bodySemi, color: colors.text, fontSize: 15 },
});
