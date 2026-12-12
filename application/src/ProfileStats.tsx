// Your own profile's numbers: lifetime totals and a weekly report of days with a QT.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { countMyCheckIns } from './backend/checkins.ts';
import { parseDayKey } from './domain/dates.ts';
import { weeklyReport } from './domain/insights.ts';
import { liveStreak } from './domain/streaks.ts';
import { useReady } from './session.tsx';
import { radius, space } from './theme.ts';
import { Card, Icon, SectionTitle, T, styles, useTheme } from './ui.tsx';

/** Weeks in the report. Your last 60 days of check-ins are already on the phone, which covers them. */
const WEEKS = 8;
const BAR_HEIGHT = 80;

function Stat({ value, label, leaf }: { value: string; label: string; leaf?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={[styles.row, { gap: space.xs }]}>
        {leaf ? <Icon name="leaf.fill" size={26} color={value === '0' ? 'inkFaint' : 'done'} /> : null}
        <T variant="title">{value}</T>
      </View>
      <T variant="caption" color="inkSoft" align="center">{label}</T>
    </View>
  );
}

export function ProfileStats() {
  const { db, me, profile, today, myCheckIns } = useReady();
  const { palette } = useTheme();
  const [total, setTotal] = useState<number | null>(null);

  // Counted again each time the page opens, so a new QT shows.
  useFocusEffect(
    useCallback(() => {
      countMyCheckIns(db, me).then(setTotal).catch(() => setTotal(null));
    }, [db, me]),
  );

  const report = weeklyReport(myCheckIns.map((c) => c.day), today, WEEKS);
  const label = (day: string) => parseDayKey(day).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });

  return (
    <>
      <SectionTitle>Lifetime</SectionTitle>
      <Card>
        <View style={styles.row}>
          <Stat value={total === null ? '–' : String(total)} label={total === 1 ? 'day with a QT' : 'days with a QT'} />
          <Stat value={String(liveStreak(profile?.streak, today))} label="current streak" leaf />
        </View>
      </Card>

      <SectionTitle>Weekly report</SectionTitle>
      <Card>
        <View style={[styles.row, { alignItems: 'flex-end', gap: space.sm }]}>
          {report.map((w, i) => {
            const current = i === report.length - 1;
            return (
              <View
                key={w.start}
                style={{ flex: 1, alignItems: 'center', gap: 4 }}
                accessible
                accessibilityLabel={`Week of ${label(w.start)}: ${w.days} of 7 days`}
              >
                <T variant="caption" color={w.days ? 'ink' : 'inkFaint'}>{w.days}</T>
                <View style={{ width: '100%', height: BAR_HEIGHT, justifyContent: 'flex-end', backgroundColor: palette.cardAlt, borderRadius: radius.sm, overflow: 'hidden' }}>
                  <View style={{ height: `${Math.round((w.days / 7) * 100)}%`, backgroundColor: current ? palette.lamp : palette.done }} />
                </View>
                <T variant="caption" color={current ? 'ink' : 'inkFaint'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {label(w.start)}
                </T>
              </View>
            );
          })}
        </View>
      </Card>
    </>
  );
}
