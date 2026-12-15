// A group's days: this week, and a month calendar. Each day is a circle showing the share of the
// group that was done that day. Tap a day to see who.
import { useEffect, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { watchDays, type ReadersByDay } from './backend/days.ts';
import { addDays, addMonths, monthOf, type DayKey, type MonthKey } from './domain/dates.ts';
import { MonthCalendar } from './MonthCalendar.tsx';
import { WeekCircles } from './progress.tsx';
import { useReady } from './session.tsx';

/** The share of the group that was done: counts against today's member count, at most all of it. */
const shareOf = (readers: number, total: number) => (total > 0 ? Math.min(1, readers / total) : 0);

const describe = (readers: number, total: number) => (readers >= total ? 'everyone done' : `${readers} of ${total} done`);

/** This week, one circle per day. `byDay` holds who was done on each day. */
export function GroupWeek({ days, byDay, total, today, onPick }: {
  days: readonly DayKey[];
  byDay: Readonly<ReadersByDay>;
  total: number;
  today: DayKey;
  onPick?: (day: DayKey, readers: string[]) => void;
}) {
  return (
    <WeekCircles
      days={days}
      today={today}
      shareOf={(d) => shareOf((byDay[d] ?? []).length, total)}
      onPick={onPick ? (d) => onPick(d, byDay[d] ?? []) : undefined}
    />
  );
}

/** A month of the group's days. Future days are faint. */
export function GroupCalendar({ groupId, total, style, onPick }: {
  groupId: string;
  total: number;
  style?: StyleProp<ViewStyle>;
  onPick?: (day: DayKey, readers: string[]) => void;
}) {
  const { db, today } = useReady();
  const [month, setMonth] = useState<MonthKey>(() => monthOf(today));
  const [shown, setShown] = useState<{ month: MonthKey; byDay: ReadersByDay } | null>(null);
  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);

  useEffect(
    () => watchDays(db, groupId, first, (byDay) => setShown({ month, byDay }), () => setShown({ month, byDay: {} }), last),
    [db, groupId, month, first, last],
  );

  const byDay = shown?.month === month ? shown.byDay : {};
  return (
    <MonthCalendar
      title="Group calendar"
      month={month}
      onMonth={setMonth}
      today={today}
      shareOf={(d) => shareOf((byDay[d] ?? []).length, total)}
      describe={(d) => describe((byDay[d] ?? []).length, total)}
      onPick={onPick ? (d) => onPick(d, byDay[d] ?? []) : undefined}
      style={style}
    />
  );
}
