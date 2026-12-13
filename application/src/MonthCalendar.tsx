// A month of days as circles, Monday first, with the month's name and arrows to the months before.
// The personal QT calendar and each group's calendar both draw with it.
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { WEEK_INITIALS, addMonths, monthGrid, monthOf, parseDayKey, type DayKey, type MonthKey } from './domain/dates.ts';
import { DayCircle } from './progress.tsx';
import { palette, radius, space } from './theme.ts';
import { Card, CardTitle, IconButton, T, styles } from './ui.tsx';

export function MonthCalendar({ title, month, onMonth, today, shareOf, describe, onPick, selected, summary, style, children }: {
  title: string;
  month: MonthKey;
  onMonth: (month: MonthKey) => void;
  today: DayKey;
  /** How much of a day was done, from 0 to 1. */
  shareOf: (day: DayKey) => number;
  /** A day for VoiceOver, after its date. */
  describe: (day: DayKey) => string;
  /** Tapping a day that has come; future days can't be tapped. */
  onPick?: (day: DayKey) => void;
  /** Marked with a dot under it. */
  selected?: DayKey | null;
  /** Under the month's name. */
  summary?: string;
  style?: StyleProp<ViewStyle>;
  /** Under the grid. */
  children?: React.ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const isCurrent = month >= monthOf(today);
  const size = Math.max(0, Math.min(40, Math.floor(width / 7) - space.sm));
  const name = parseDayKey(`${month}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return (
    <Card style={style}>
      <CardTitle>{title}</CardTitle>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <IconButton icon="chevron.left" label="Previous month" onPress={() => onMonth(addMonths(month, -1))} />
        <View style={{ alignItems: 'center' }}>
          <T variant="bodyStrong">{name}</T>
          {summary ? <T variant="caption" color="textSecondary">{summary}</T> : null}
        </View>
        <IconButton icon="chevron.right" label="Next month" disabled={isCurrent} onPress={() => onMonth(addMonths(month, 1))} />
      </View>

      <View style={[styles.row, { marginTop: space.sm }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {WEEK_INITIALS.map((d, i) => (
          <T key={i} variant="caption" color="textSecondary" align="center" style={{ flex: 1 }}>{d}</T>
        ))}
      </View>
      {size > 0
        ? monthGrid(month).map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((day, c) => (
                <View key={day ?? `pad-${r}-${c}`} style={{ flex: 1, alignItems: 'center', paddingTop: space.sm }}>
                  {day ? (
                    <>
                      <DayCircle
                        share={shareOf(day)}
                        size={size}
                        label={String(Number(day.slice(8)))}
                        strong={day === today}
                        future={day > today}
                        onPress={onPick ? () => onPick(day) : undefined}
                        accessibilityLabel={`${parseDayKey(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, ${describe(day)}`}
                      />
                      <View style={{ width: 4, height: 4, marginTop: 2, borderRadius: radius.round, backgroundColor: day === selected ? palette.accent : 'transparent' }} />
                    </>
                  ) : null}
                </View>
              ))}
            </View>
          ))
        : null}
      {children}
    </Card>
  );
}
