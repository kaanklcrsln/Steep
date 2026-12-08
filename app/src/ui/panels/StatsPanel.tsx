import { StyleSheet, Text, View } from 'react-native';
import { useNow } from '../../hooks/useNow';
import { DAYS_SHORT, t } from '../../i18n';
import { dateKey, localMidnight, zonedParts } from '../../domain/time';
import { useSettings } from '../../store/settings';
import { dayStats, streak, useStats } from '../../store/stats';
import { colors, fonts, radius, space } from '../../theme/tokens';
import { H2, P } from '../components/kit';

export function StatsSection() {
  const tz = useSettings((s) => s.timezone);
  const days = useStats((s) => s.days);
  const now = useNow(30000);
  const todayKey = dateKey(now, tz);
  const today = dayStats(days, todayKey);
  const wd = zonedParts(now, tz).weekday;
  const monday = localMidnight(now, tz) - wd * 86400000;
  const week = Array.from({ length: 7 }, (_, i) => dayStats(days, dateKey(monday + i * 86400000 + 3600000 * 12, tz)));
  const max = Math.max(1, ...week.map((d) => d.focusMin));
  const total = week.reduce((a, d) => ({ rounds: a.rounds + d.rounds, focusMin: a.focusMin + d.focusMin }), { rounds: 0, focusMin: 0 });
  return (
    <>
      <H2>{t('stats.today')}</H2>
      <P>{t('stats.rounds', { n: today.rounds })} · {t('stats.focus', { n: today.focusMin })}</P>
      <P>{t('stats.streak', { n: streak(days, todayKey) })}</P>
      <H2>{t('stats.week')}</H2>
      <View style={st.chart} accessible accessibilityLabel={`Bu hafta ${total.rounds} tur, ${total.focusMin} dakika odak`}>
        {week.map((d, i) => (
          <View key={i} style={st.col}>
            <Text style={st.val}>{d.focusMin || ''}</Text>
            <View style={[st.bar, { height: 8 + (d.focusMin / max) * 110, backgroundColor: i === wd ? colors.accent : colors.panelBorder }]} />
            <Text style={st.day}>{DAYS_SHORT[i]}</Text>
          </View>
        ))}
      </View>
      <P dim>{t('stats.rounds', { n: total.rounds })} · {t('stats.focus', { n: total.focusMin })}</P>
      <P dim style={{ fontSize: 13 }}>{t('stats.shareSoon')}</P>
    </>
  );
}

const st = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 160, paddingHorizontal: space.sm, backgroundColor: colors.night, borderRadius: radius.md, paddingVertical: space.md },
  col: { alignItems: 'center', flex: 1, gap: 4 },
  bar: { width: 22, borderRadius: 8 },
  val: { fontFamily: fonts.bodySemi, color: colors.textDim, fontSize: 11 },
  day: { fontFamily: fonts.bodyBold, color: colors.textDim, fontSize: 12 },
});
