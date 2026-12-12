// A group's days as pies of how much of the group read: this week, and a month calendar.
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { countsByDay, watchDays } from './backend/days.ts';
import { addDays, addMonths, monthGrid, monthOf, parseDayKey, shortWeekday, type DayKey, type MonthKey } from './domain/dates.ts';
import { useReady } from './session.tsx';
import { Pie } from './status.tsx';
import { space } from './theme.ts';
import { Card, Icon, T, styles } from './ui.tsx';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** The share of the group that read: counts against today's member count, at most all of it. */
const shareOf = (readers: number, total: number) => (total > 0 ? Math.min(1, readers / total) : 0);

const dayLabel = (day: DayKey, readers: number, total: number, today: DayKey) =>
  `${parseDayKey(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}: ${
    day > today ? 'not yet' : readers >= total ? 'everyone read' : `${readers} of ${total} read`
  }`;

/** This week, one pie per day. */
export function GroupWeek({ days, counts, total, today }: {
  days: readonly DayKey[];
  counts: Readonly<Record<DayKey, number>>;
  total: number;
  today: DayKey;
}) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      {days.map((d) => {
        const readers = d > today ? 0 : counts[d] ?? 0;
        return (
          <View key={d} style={{ alignItems: 'center', gap: 6 }} accessible accessibilityLabel={dayLabel(d, readers, total, today)}>
            <T variant="caption" color={d === today ? 'ink' : 'inkFaint'}>{shortWeekday(d)}</T>
            <Pie share={shareOf(readers, total)} size={30} />
          </View>
        );
      })}
    </View>
  );
}

/** A month of the group's days as pies. Future days stay empty. */
export function GroupCalendar({ groupId, total, style }: { groupId: string; total: number; style?: object }) {
  const { db, today } = useReady();
  const [month, setMonth] = useState<MonthKey>(() => monthOf(today));
  const [shown, setShown] = useState<{ month: MonthKey; counts: Record<DayKey, number> } | null>(null);
  const [width, setWidth] = useState(0);
  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);

  useEffect(
    () =>
      watchDays(
        db,
        groupId,
        first,
        (days) => setShown({ month, counts: countsByDay(days) }),
        () => setShown({ month, counts: {} }),
        last,
      ),
    [db, groupId, month, first, last],
  );

  const counts = shown?.month === month ? shown.counts : {};
  const isCurrent = month >= monthOf(today);
  const size = Math.max(0, Math.floor(width / 7) - 6);

  return (
    <Card style={style}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonth(addMonths(month, -1))} hitSlop={12} style={{ padding: space.sm }}>
          <Icon name="chevron.left" size={18} color="lampText" />
        </Pressable>
        <T variant="bodyStrong">{parseDayKey(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityState={{ disabled: isCurrent }}
          disabled={isCurrent}
          onPress={() => setMonth(addMonths(month, 1))}
          hitSlop={12}
          style={{ padding: space.sm, opacity: isCurrent ? 0.3 : 1 }}
        >
          <Icon name="chevron.right" size={18} color="lampText" />
        </Pressable>
      </View>

      <View style={[styles.row, { marginTop: space.md }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {WEEKDAYS.map((d, i) => (
          <T key={i} variant="caption" color="inkFaint" align="center" style={{ flex: 1 }}>{d}</T>
        ))}
      </View>
      {size > 0
        ? monthGrid(month).map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((day, c) => {
                if (!day) return <View key={`pad-${r}-${c}`} style={{ flex: 1, aspectRatio: 1 }} />;
                const future = day > today;
                const readers = future ? 0 : counts[day] ?? 0;
                return (
                  <View key={day} style={{ flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={dayLabel(day, readers, total, today)}>
                    <Pie share={shareOf(readers, total)} size={size}>
                      <T variant="caption" color={future ? 'inkFaint' : 'ink'} style={{ fontWeight: day === today ? '800' : '400' }}>
                        {Number(day.slice(8))}
                      </T>
                    </Pie>
                  </View>
                );
              })}
            </View>
          ))
        : null}
    </Card>
  );
}
