import { useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AddGroupCard, GroupGlance, WeekStrip, useOpenReading } from '../../src/components.tsx';
import { monthOf, parseDayKey, weekOf } from '../../src/domain/dates.ts';
import { monthInsights } from '../../src/domain/insights.ts';
import { formatPassage, formatPassages, nextPassage, type Passage } from '../../src/domain/passages.ts';
import { planStatus } from '../../src/domain/plans.ts';
import { liveStreak, milestoneAt } from '../../src/domain/streaks.ts';
import { ProfileMenu } from '../../src/ProfileMenu.tsx';
import { QtCalendar } from '../../src/QtCalendar.tsx';
import { StreakTree } from '../../src/StreakTree.tsx';
import { useReady } from '../../src/session.tsx';
import { margin, space } from '../../src/theme.ts';
import { Avatar, Button, Card, CardTitle, Icon, Pill, Screen, SectionTitle, T, styles, useTheme } from '../../src/ui.tsx';

/** How many of your groups Main shows under the week. People lists them all. */
const GROUPS_SHOWN = 3;

function milestoneLine(days: number): string {
  if (days === 7) return 'A full week of reading.';
  if (days === 30) return 'A month of reading, day after day.';
  if (days === 365) return 'A whole year of reading.';
  return `${days} days of reading in a row.`;
}

export default function Main() {
  const { me, profile, today, todayCheckIn, myCheckIns, groups, groupDays, memberCounts, photoOf } = useReady();
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const openReading = useOpenReading();
  // The tree blurs and fades as the page scrolls over it.
  const [scrollY] = useState(() => new Animated.Value(0));
  // The page starts below the tree, which sits behind it.
  const [treeHeight, setTreeHeight] = useState(0);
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
    <View style={{ flex: 1, backgroundColor: palette.paper }}>
      {/* The top bar stays put; the page scrolls below it. */}
      <View style={[styles.row, { justifyContent: 'space-between', paddingTop: insets.top + space.md, paddingBottom: space.sm, paddingHorizontal: margin }]}>
        <T variant="title">Lamplight</T>
        <View style={[styles.row, { gap: space.md }]}>
          <View style={[styles.row, { gap: 4 }]} accessible accessibilityLabel={`${streak}-day streak`}>
            <Icon name="leaf.fill" size={20} color={streak > 0 ? 'done' : 'inkFaint'} />
            <T variant="heading">{streak}</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Profile menu" onPress={openMenu} hitSlop={8}>
            <View ref={avatar} collapsable={false}>
              <Avatar uid={me} name={profile?.name ?? ''} size={38} photo={photoOf(me)} />
            </View>
          </Pressable>
        </View>
      </View>
      <ProfileMenu visible={menuTop !== null} top={menuTop ?? 0} onClose={() => setMenuTop(null)} />

      <View style={{ flex: 1 }}>
        {/* The tree stays in place behind the page. */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' }} onLayout={(e) => setTreeHeight(e.nativeEvent.layout.height)}>
          <StreakTree streak={streak} milestone={milestone ? milestoneLine(milestone) : null} scrollY={scrollY} />
        </View>

        <Screen
          scrollY={scrollY}
          padTop={false}
          contentInsetAdjustmentBehavior="never"
          style={{ flex: 1, backgroundColor: 'transparent' }}
          contentStyle={{ paddingTop: treeHeight }}
        >
          {/* The page covers the tree as it scrolls up over it. */}
          <View style={{ backgroundColor: palette.paper, marginHorizontal: -margin, paddingHorizontal: margin }}>
            <SectionTitle>This week</SectionTitle>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${daysThisWeek} of 7 days this week. Open today’s check-in`}
              onPress={() => router.push('/check-in')}
            >
              <WeekStrip days={week} done={myDays} today={today} photos={myPhotos} />
            </Pressable>

            {/* Up to three groups: the group streak and the share of the group that read today. */}
            {groups.length === 0 ? (
              <AddGroupCard glance />
            ) : (
              <View style={[styles.row, { gap: space.sm }]}>
                {groups.slice(0, GROUPS_SHOWN).map((g) => (
                  <GroupGlance key={g.id} group={g} days={groupDays[g.id] ?? {}} count={memberCounts[g.id] ?? null} today={today} read={todayCheckIn !== null} />
                ))}
                {/* Empty slots keep each group a third of the row. */}
                {Array.from({ length: Math.max(0, GROUPS_SHOWN - groups.length) }, (_, i) => <View key={i} style={{ flex: 1 }} />)}
              </View>
            )}

            <QtCalendar heading="Your QT calendar" style={{ marginTop: space.lg }} />

            <Card style={{ marginTop: space.lg }}>
              <CardTitle>Bible</CardTitle>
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

            <Card style={{ marginTop: space.lg }}>
              <CardTitle>Insights</CardTitle>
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
          </View>
        </Screen>
      </View>
    </View>
  );
}
