import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { WeekStrip, useOpenReading } from '../../src/components.tsx';
import { monthOf, parseDayKey, weekOf } from '../../src/domain/dates.ts';
import { weekMessage } from '../../src/domain/encouragement.ts';
import { namesSentence } from '../../src/domain/groups.ts';
import { monthInsights } from '../../src/domain/insights.ts';
import { formatPassage, formatPassages, nextPassage, type Passage } from '../../src/domain/passages.ts';
import { planStatus } from '../../src/domain/plans.ts';
import { liveStreak, milestoneAt } from '../../src/domain/streaks.ts';
import { ProfileMenu } from '../../src/ProfileMenu.tsx';
import { QtCalendar } from '../../src/QtCalendar.tsx';
import { StreakTree } from '../../src/StreakTree.tsx';
import { useReady } from '../../src/session.tsx';
import { space } from '../../src/theme.ts';
import { Avatar, Button, Card, Pill, Screen, SectionTitle, T, styles } from '../../src/ui.tsx';

function milestoneLine(days: number): string {
  if (days === 7) return '🔥 A full week of reading.';
  if (days === 30) return '🔥 A month of reading, day after day.';
  if (days === 365) return '🔥 A whole year of reading.';
  return `🔥 ${days} days of reading in a row.`;
}

export default function Today() {
  const { me, profile, today, todayCheckIn, myCheckIns, groups, nudges, nameOf, photoOf } = useReady();
  const openReading = useOpenReading();
  // Where the profile menu opens: under the avatar, measured when it is tapped.
  const [menuTop, setMenuTop] = useState<number | null>(null);
  const avatar = useRef<React.ComponentRef<typeof View>>(null);
  const openMenu = () => avatar.current?.measureInWindow((_x, y, _w, h) => setMenuTop(y + h + space.sm));

  const streak = liveStreak(profile?.streak, today);
  const milestone = todayCheckIn ? milestoneAt(streak) : null;
  const week = weekOf(today);
  const myDays = new Set(myCheckIns.map((c) => c.day));
  const myPhotos = new Map(myCheckIns.flatMap((c) => (c.photos[0] ? [[c.day, c.photos[0]] as const] : [])));
  const daysThisWeek = week.filter((d) => myDays.has(d)).length;
  const nudgedBy = [...new Set(nudges.filter((n) => n.day === today).map((n) => n.from))];

  // The Bible card offers a group's plan reading first, else the chapter after your last check-in.
  const planned = groups
    .map((g) => ({ group: g, status: g.plan ? planStatus(g.plan, today) : null }))
    .filter((p): p is { group: typeof p.group; status: Extract<NonNullable<typeof p.status>, { kind: 'active' }> } => p.status?.kind === 'active');
  const lastPassages = myCheckIns.find((c) => c.passages.length)?.passages ?? [];
  const upNext: Passage = planned[0]?.status.reading[0]
    ?? (lastPassages.length ? nextPassage(lastPassages[lastPassages.length - 1]) : { book: 'John', from: 1, to: 1 });

  const insights = monthInsights(myCheckIns, monthOf(today));
  const monthName = parseDayKey(today).toLocaleDateString(undefined, { month: 'long' });

  return (
    <Screen>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <T variant="title">Lamplight</T>
        <View style={[styles.row, { gap: space.md }]}>
          <T variant="heading" accessibilityLabel={`${streak}-day streak`}>🔥 {streak}</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Profile menu" onPress={openMenu} hitSlop={8}>
            <View ref={avatar} collapsable={false}>
              <Avatar uid={me} name={profile?.name ?? ''} size={38} photo={photoOf(me)} />
            </View>
          </Pressable>
        </View>
      </View>
      <ProfileMenu visible={menuTop !== null} top={menuTop ?? 0} onClose={() => setMenuTop(null)} />

      <StreakTree streak={streak} milestone={milestone ? milestoneLine(milestone) : null} />

      <Card onPress={() => router.push('/check-in')} accessibilityLabel={`${daysThisWeek} of 7 days this week. Open today’s check-in`}>
        <View style={[styles.row, { justifyContent: 'space-between', marginBottom: space.md }]}>
          <T variant="label" color="inkSoft">This week</T>
          <T variant="caption" color="lampText">{todayCheckIn ? 'Edit today’s QT' : 'Check in'}</T>
        </View>
        <WeekStrip days={week} done={myDays} today={today} photos={myPhotos} />
        <T variant="bodyStrong" style={{ marginTop: space.md }}>{weekMessage(daysThisWeek)}</T>
        {nudgedBy.length > 0 && !todayCheckIn ? (
          <T variant="caption" color="inkSoft" style={{ marginTop: space.xs }}>{namesSentence(nudgedBy.map(nameOf))} nudged you to read today.</T>
        ) : null}
      </Card>

      <SectionTitle>Bible</SectionTitle>
      <Card>
        <T variant="label" color="inkSoft">
          {planned[0] ? `${planned[0].group.name} · Day ${planned[0].status.dayNumber} of ${planned[0].group.plan!.days}` : 'Up next'}
        </T>
        <T variant="heading" style={{ marginTop: space.xs }}>
          {planned[0] ? formatPassages(planned[0].status.reading) : formatPassage(upNext)}
        </T>
        {planned.slice(1).map(({ group, status }) => (
          <T key={group.id} variant="caption" color="inkSoft" style={{ marginTop: space.xs }}>
            {group.name}: {formatPassages(status.reading)}
          </T>
        ))}
        <Button label="Read" icon="book" onPress={() => openReading(upNext)} style={{ marginTop: space.md }} />
        <Button label="Choose book and chapter" kind="secondary" onPress={() => router.push('/scripture?choose=1')} style={{ marginTop: space.sm }} />
      </Card>

      <SectionTitle>Your QT calendar</SectionTitle>
      <QtCalendar />

      <SectionTitle>Insights</SectionTitle>
      <Card>
        <T variant="label" color="inkSoft">{monthName}</T>
        <T variant="heading" style={{ marginTop: space.xs }}>
          {insights.days === 1 ? '1 day of reading' : `${insights.days} days of reading`}
        </T>
        <T variant="caption" color="inkSoft" style={{ marginTop: space.md }}>Books read</T>
        {insights.books.length ? (
          <View style={[styles.row, { flexWrap: 'wrap', gap: space.xs, marginTop: space.xs }]}>
            {insights.books.map((b) => (
              <Pill key={b.book} label={b.days > 1 ? `${b.book} · ${b.days} days` : b.book} />
            ))}
          </View>
        ) : (
          <T color="inkSoft" style={{ marginTop: space.xs }}>No passages this month yet. Add what you read when you check in.</T>
        )}
      </Card>
    </Screen>
  );
}
