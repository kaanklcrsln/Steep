import { Move, RotateCw } from 'lucide-react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { getFurniture } from '../../data';
import { carryAlong, isValid, moveValid, rotated } from '../../domain/room';
import { useRoom } from '../../store/room';
import { useUi } from '../../store/ui';
import { colors, fonts, radius, space } from '../../theme/tokens';
import { Button, H2, P, Row, Stepper } from '../components/kit';

const m = (cm: number) => `${(cm / 100).toLocaleString('tr-TR', { minimumFractionDigits: 1 })} m`;

/** Ayarlar → Oda: ölçü, kaplamalar, eşya düzenlemeye geçiş. */
export function RoomSection({ onEdit }: { onEdit: () => void }) {
  const r = useRoom();
  return (
    <>
      <Button icon={Move} label={t('edit.start')} onPress={onEdit} />
      <H2>{t('edit.size')}</H2>
      <Row label={t('onboarding.width')}><Stepper label={t('onboarding.width')} value={r.size.w} min={250} max={600} step={50} format={m} onChange={(w) => r.setSize({ ...r.size, w })} /></Row>
      <Row label={t('onboarding.depth')}><Stepper label={t('onboarding.depth')} value={r.size.d} min={250} max={600} step={50} format={m} onChange={(d) => r.setSize({ ...r.size, d })} /></Row>
      <P dim style={{ fontSize: 13 }}>{t('paint.hint')}</P>
    </>
  );
}

/** Düzenleme modunda odanın üstünde duran kart: seçili eşya ve depo. */
export function EditCard() {
  const r = useRoom();
  const selectedUid = useUi((s) => s.selectedUid);
  const sel = r.items.find((i) => i.uid === selectedUid);
  const def = sel ? getFurniture(sel.itemId) : null;
  const valid = sel ? isValid(sel, r.items, r.size) : true;
  const counts = r.storage.reduce<Record<string, number>>((a, id) => ({ ...a, [id]: (a[id] ?? 0) + 1 }), {});
  return (
    <View style={st.wrap}>
      <View style={st.headRow}>
        <Text style={st.head}>{t('edit.start')}</Text>
        <Button small label={t('edit.done')} onPress={() => useUi.getState().set({ editMode: false })} />
      </View>
      <View style={st.card}>
        {sel && def ? (
          <>
            <Text style={st.title}>{def.name} <Text style={st.dim}>{def.size.w}×{def.size.d} cm</Text></Text>
            {!valid && <Text style={[st.dim, { color: colors.invalid }]}>{t('edit.invalid')}</Text>}
            <View style={st.row}>
              {sel.mode !== 'wall' && (
                <Button small kind="ghost" icon={RotateCw} label={t('edit.rotate')} onPress={() => {
                  const rr = rotated(sel);
                  if (moveValid(r.items, carryAlong(r.items, sel, rr), rr.uid, r.size)) r.update(rr);
                  else useUi.getState().showToast(t('edit.invalid'));
                }} />
              )}
              <Button small kind="ghost" label={t('edit.store')} disabled={!!def.required} onPress={() => { r.storeItem(sel.uid); useUi.getState().set({ selectedUid: null }); }} />
            </View>
            {def.required && <Text style={st.dim}>{t('edit.required')}</Text>}
          </>
        ) : (
          <Text style={st.dim}>{t('edit.hint')}</Text>
        )}
      </View>

      <Text style={st.sub}>{t('edit.storage')}</Text>
      <ScrollView style={{ maxHeight: 220 }} contentContainerStyle={{ gap: space.sm }}>
        {Object.keys(counts).length === 0 && <P dim>{t('edit.storageEmpty')}</P>}
        {Object.entries(counts).map(([id, n]) => {
          const d = getFurniture(id);
          return (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <P style={{ flex: 1 }}>{d.name} {n > 1 ? `×${n}` : ''}{'\n'}<Text style={st.dim}>{d.size.w}×{d.size.d} cm</Text></P>
              <Button small label={t('edit.place')} onPress={() => {
                const placed = r.placeFromStorage(id);
                if (!placed) useUi.getState().showToast(t('edit.noSpace'));
                else useUi.getState().set({ selectedUid: placed.uid });
              }} />
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { width: 320, maxWidth: '100%', padding: space.lg, gap: space.sm, backgroundColor: colors.panel, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(244,234,223,0.08)' },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  head: { fontFamily: fonts.heading, fontSize: 18, color: colors.text },
  sub: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textDim, marginTop: space.xs },
  card: { backgroundColor: colors.panelRaised, borderRadius: radius.md, padding: space.lg, gap: space.sm, borderWidth: 2, borderColor: colors.panelBorder },
  title: { fontFamily: fonts.heading, color: colors.text, fontSize: 18 },
  dim: { fontFamily: fonts.body, color: colors.textDim, fontSize: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
