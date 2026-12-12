// A group's days as pies of how much of the group read: this week, and a month calendar.
// Tapping a day that has come shows who read on it; future days are dimmed.
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { watchDays, type ReadersByDay } from './backend/days.ts';
import { addDays, addMonths, monthGrid, monthOf, parseDayKey, shortWeekday, type DayKey, type MonthKey } from './domain/dates.ts';
import { useReady } from './session.tsx';
import { Pie } from './status.tsx';
import { space } from './theme.ts';
import { Card, Icon, T, styles } from './ui.tsx';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** The share of the group that read: counts against today's member count, at most all of it. */
const shareOf = (readers: number, total: number) => (total > 0 ? Math.min(1, readers / total) : 0);

/** How a day that hasn't come yet is dimmed. */
const FUTURE_OPACITY = 0.35;

const dayLabel = (day: DayKey, readers: number, total: number, today: DayKey) =>
  `${parseDayKey(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}: ${
    day > today ? 'not yet' : readers >= total ? 'everyone read' : `${readers} of ${total} read`
  }`;

/** This week, one pie per day. `byDay` holds who read on each day. */
export function GroupWeek({ days, byDay, total, today, onPick }: {
  days: readonly DayKey[];
  byDay: Readonly<ReadersByDay>;
  total: number;
  today: DayKey;
  onPick?: (day: DayKey, readers: string[]) => void;
}) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      {days.map((d) => {
        const future = d > today;
        const who = future ? [] : byDay[d] ?? [];
        return (
          <Pressable
            key={d}
            disabled={future || !onPick}
            onPress={() => onPick?.(d, who)}
            accessibilityRole="button"
            accessibilityState={{ disabled: future }}
            accessibilityLabel={dayLabel(d, who.length, total, today)}
            style={({ pressed }) => ({ alignItems: 'center', gap: 6, opacity: future ? FUTURE_OPACITY : pressed ? 0.6 : 1 })}
          >
            <T variant="caption" color={d === today ? 'ink' : 'inkFaint'}>{shortWeekday(d)}</T>
            <Pie share={shareOf(who.length, total)} size={30} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** A month of the group's days as pies. Future days stay empty and dimmed. */
export function GroupCalendar({ groupId, total, style, onPick }: {
  groupId: string;
  total: number;
  style?: object;
  onPick?: (day: DayKey, readers: string[]) => void;
}) {
  const { db, today } = useReady();
  const [month, setMonth] = useState<MonthKey>(() => monthOf(today));
  const [shown, setShown] = useState<{ month: MonthKey; byDay: ReadersByDay } | null>(null);
  const [width, setWidth] = useState(0);
  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);

  useEffect(
    () =>
      watchDays(
        db,
        groupId,
        first,
        (byDay) => setShown({ month, byDay }),
        () => setShown({ month, byDay: {} }),
        last,
      ),
    [db, groupId, month, first, last],
  );

  const byDay = shown?.month === month ? shown.byDay : {};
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
                const who = future ? [] : byDay[day] ?? [];
                return (
                  <Pressable
                    key={day}
                    disabled={future || !onPick}
                    onPress={() => onPick?.(day, who)}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: future }}
                    accessibilityLabel={dayLabel(day, who.length, total, today)}
                    style={({ pressed }) => ({
                      flex: 1,
                      aspectRatio: 1,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: future ? FUTURE_OPACITY : pressed ? 0.6 : 1,
                    })}
                  >
                    <Pie share={shareOf(who.length, total)} size={size} label={String(Number(day.slice(8)))} strong={day === today} />
                  </Pressable>
                );
              })}
            </View>
          ))
        : null}
    </Card>
  );
}
