// Your QT days as a month calendar on Main. A day's photo fills its circle; tap a day to see it.
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { checkInsBetween } from './backend/checkins.ts';
import type { CheckIn } from './backend/types.ts';
import { PassagePills } from './components.tsx';
import { addDays, addMonths, monthGrid, monthOf, parseDayKey, type DayKey, type MonthKey } from './domain/dates.ts';
import { MY_CHECKIN_DAYS, useReady } from './session.tsx';
import { COMPLETE_RING } from './status.tsx';
import { space } from './theme.ts';
import { Button, Card, CardTitle, Icon, Photos, T, styles, useTheme } from './ui.tsx';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const longDate = (day: DayKey) => parseDayKey(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

function DayCell({ day, checkIn, today, selected, onPress }: {
  day: DayKey | null;
  checkIn?: CheckIn;
  today: DayKey;
  selected: boolean;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  if (!day) return <View style={{ flex: 1, aspectRatio: 1 }} />;
  const isToday = day === today;
  // Days you read open below the calendar; an empty today opens the check-in.
  const pressable = Boolean(checkIn) || isToday;
  const label = `${parseDayKey(day).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}${checkIn ? ', read' : isToday ? ', not yet' : ''}`;
  return (
    <Pressable
      disabled={!pressable}
      onPress={onPress}
      accessibilityRole={pressable ? 'button' : undefined}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={{ flex: 1, aspectRatio: 1, padding: 3 }}
    >
      <View
        style={{
          flex: 1,
          borderRadius: 999,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          // A day you read matches a full pie on a group's calendar.
          backgroundColor: checkIn ? palette.complete : `${palette.mist}0F`,
          borderWidth: selected || isToday || checkIn ? COMPLETE_RING : 0,
          borderColor: selected ? palette.ink : palette.lamp,
        }}
      >
        {checkIn?.photos[0] ? (
          <Image source={{ uri: `data:image/jpeg;base64,${checkIn.photos[0]}` }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <T variant="caption" style={{ color: checkIn ? palette.onComplete : day > today ? palette.inkFaint : palette.inkSoft, fontWeight: checkIn ? '700' : '400' }}>
            {Number(day.slice(8))}
          </T>
        )}
      </View>
    </Pressable>
  );
}

export function QtCalendar({ heading, style }: { heading?: string; style?: StyleProp<ViewStyle> } = {}) {
  const { db, me, today, myCheckIns } = useReady();
  const { palette } = useTheme();
  const [month, setMonth] = useState<MonthKey>(() => monthOf(today));
  const [older, setOlder] = useState<Record<MonthKey, CheckIn[] | 'failed' | undefined>>({});
  const [selected, setSelected] = useState<DayKey | null>(null);

  const first = `${month}-01`;
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  // Recent days stay live in the session; months before that are read once when shown.
  const needsLoad = first < addDays(today, -MY_CHECKIN_DAYS);
  const fetched = older[month];

  useEffect(() => {
    if (!needsLoad || fetched) return;
    let live = true;
    checkInsBetween(db, me, first, last).then(
      (items) => { if (live) setOlder((o) => ({ ...o, [month]: items })); },
      () => { if (live) setOlder((o) => ({ ...o, [month]: 'failed' })); },
    );
    return () => { live = false; };
  }, [db, me, month, first, last, needsLoad, fetched]);

  const source = needsLoad ? (Array.isArray(fetched) ? fetched : []) : myCheckIns;
  const byDay = new Map(source.filter((c) => c.day >= first && c.day <= last).map((c) => [c.day, c] as const));
  const picked = selected ? byDay.get(selected) ?? null : null;
  const isCurrent = month >= monthOf(today);
  const title = parseDayKey(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const summary =
    needsLoad && !fetched ? 'Loading…'
      : fetched === 'failed' ? 'Couldn’t load this month.'
        : byDay.size === 0 ? 'No QT days this month'
          : `Read on ${byDay.size} ${byDay.size === 1 ? 'day' : 'days'}`;

  const go = (count: number) => {
    setMonth(addMonths(month, count));
    setSelected(null);
  };

  return (
    <Card style={style}>
      {heading ? <CardTitle>{heading}</CardTitle> : null}
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => go(-1)} hitSlop={12} style={{ padding: space.sm }}>
          <Icon name="chevron.left" size={18} color="lampText" />
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <T variant="bodyStrong">{title}</T>
          <T variant="caption" color="inkSoft">{summary}</T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityState={{ disabled: isCurrent }}
          disabled={isCurrent}
          onPress={() => go(1)}
          hitSlop={12}
          style={{ padding: space.sm, opacity: isCurrent ? 0.3 : 1 }}
        >
          <Icon name="chevron.right" size={18} color="lampText" />
        </Pressable>
      </View>

      <View style={[styles.row, { marginTop: space.md }]}>
        {WEEKDAYS.map((d, i) => (
          <T key={i} variant="caption" color="inkFaint" align="center" style={{ flex: 1 }}>{d}</T>
        ))}
      </View>
      {monthGrid(month).map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((day, c) => (
            <DayCell
              key={day ?? `pad-${r}-${c}`}
              day={day}
              checkIn={day ? byDay.get(day) : undefined}
              today={today}
              selected={day !== null && day === selected}
              onPress={() => {
                if (day && byDay.has(day)) setSelected(day === selected ? null : day);
                else router.push('/check-in');
              }}
            />
          ))}
        </View>
      ))}
      {fetched === 'failed' ? <Button label="Try again" kind="quiet" onPress={() => setOlder((o) => ({ ...o, [month]: undefined }))} /> : null}

      {picked ? (
        <View style={{ marginTop: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.divider, gap: space.sm }}>
          <T variant="bodyStrong">{longDate(picked.day)}</T>
          {picked.passages.length ? <PassagePills passages={picked.passages} /> : null}
          {picked.note ? <T color="inkSoft">{picked.note}</T> : null}
          <Photos photos={picked.photos} height={200} />
        </View>
      ) : null}

      <Button label="See every check-in" kind="quiet" onPress={() => router.push('/history')} style={{ marginTop: space.sm }} />
    </Card>
  );
}
