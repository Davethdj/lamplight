// A group's totals since it started: quiet times logged, days everyone read, and the streak.
import { useCallback } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { Group } from './backend/types.ts';
import { groupTotals } from './domain/completion.ts';
import { Stat } from './progress.tsx';
import { useGroupToday, useReady } from './session.tsx';
import { space } from './theme.ts';
import { Card, CardTitle, T, styles } from './ui.tsx';

export function GroupStats({ group }: { group: Group }) {
  const { groupOlderDays, loadOlderDays } = useReady();
  const { days, count, periods, streak } = useGroupToday(group.id);
  const older = groupOlderDays[group.id];

  // Recent days are already here. The ones before them are read the first time the page opens.
  useFocusEffect(useCallback(() => loadOlderDays(group.id), [group.id, loadOlderDays]));

  const totals = older && count !== null ? groupTotals({ ...older, ...days }, periods, count) : null;
  const since = group.createdAt?.toDate().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
  return (
    <Card style={{ marginTop: space.xl }}>
      <CardTitle>Stats</CardTitle>
      {since ? <T variant="caption" color="textSecondary" style={{ marginBottom: space.md }}>{`Since ${since}`}</T> : null}
      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <Stat value={totals ? totals.quietTimes.toLocaleString() : '–'} label={totals?.quietTimes === 1 ? 'QT logged' : 'QTs logged'} />
        <Stat value={totals ? totals.completeDays.toLocaleString() : '–'} label={totals?.completeDays === 1 ? 'day everyone read' : 'days everyone read'} />
        <Stat value={String(streak)} label="group streak" leaf />
      </View>
      <T variant="caption" color="textSecondary" align="center" style={{ marginTop: space.md }}>
        The streak grows each day everyone in the group reads.
      </T>
    </Card>
  );
}
