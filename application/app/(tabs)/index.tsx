// Main: your growth tree behind the page, then this week, your pinned groups, your QT calendar,
// the Bible and this month's insights.
import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { act } from '../../src/act.ts';
import { countsByDay } from '../../src/backend/days.ts';
import type { MyGroup } from '../../src/backend/groups.ts';
import { setPinnedGroups } from '../../src/backend/settings.ts';
import { EmptyGroupsCard, GroupCard, GroupRow, useAddGroupSheet, useOpenReading } from '../../src/components.tsx';
import { monthOf, weekOf } from '../../src/domain/dates.ts';
import { groupStreak, shownGroupIds, togglePin } from '../../src/domain/groups.ts';
import { monthInsights } from '../../src/domain/insights.ts';
import { formatPassage, formatPassages, nextPassage, type Passage } from '../../src/domain/passages.ts';
import { planStatus } from '../../src/domain/plans.ts';
import { bookProgress } from '../../src/domain/reading.ts';
import { liveStreak } from '../../src/domain/streaks.ts';
import { ProgressBar, StatusAvatar, Streak, WeekCircles } from '../../src/progress.tsx';
import { QtCalendar } from '../../src/QtCalendar.tsx';
import { useReady } from '../../src/session.tsx';
import { PopOut, useAfterClose } from '../../src/sheets.tsx';
import { GrowthTree } from '../../src/tree/GrowthTree.tsx';
import { margin, sizes, space } from '../../src/theme.ts';
import { Button, Card, CardTitle, Chip, Icon, IconButton, PageBackground, Screen, SectionTitle, T, styles } from '../../src/ui.tsx';

/** Groups by how recently anyone in them was done, latest first. */
function byActivity(groups: readonly MyGroup[], groupDays: Record<string, Record<string, string[]>>): MyGroup[] {
  const latest = (g: MyGroup) => Object.keys(groupDays[g.id] ?? {}).filter((d) => (groupDays[g.id][d] ?? []).length > 0).sort().pop() ?? '';
  return [...groups].sort((a, b) => latest(b).localeCompare(latest(a)));
}

/** Every group, pinned first, each with a pin. Tapping one opens it. */
function AllGroups({ open, onClose, groups, shown }: { open: boolean; onClose: () => void; groups: MyGroup[]; shown: string[] }) {
  const { db, me, today, groupDays, memberCounts, todayCheckIn } = useReady();
  const [full, setFull] = useState(false);
  const { after, onDismiss } = useAfterClose();
  const pinned = new Set(shown);
  const ordered = [...groups.filter((g) => pinned.has(g.id)), ...groups.filter((g) => !pinned.has(g.id))];
  const pin = (id: string) => {
    const next = togglePin(shown, id);
    setFull(next === 'full');
    if (next !== 'full') act(() => setPinnedGroups(db, me, next));
  };
  return (
    <PopOut
      openKey={open || null}
      onDismiss={onDismiss}
      onClose={() => {
        setFull(false);
        onClose();
      }}
      title="All groups"
      // About six rows, then it scrolls.
      maxHeight={6 * 76 + 70}
      footer={full ? <T color="textSecondary" align="center" style={{ paddingBottom: space.lg }}>Unpin a group first</T> : null}
    >
      {ordered.map((g) => {
        const days = groupDays[g.id] ?? {};
        const readers = (days[today] ?? []).length;
        const total = memberCounts[g.id] ?? Math.max(1, readers);
        const on = pinned.has(g.id);
        return (
          <Pressable
            key={g.id}
            accessibilityRole="button"
            accessibilityLabel={`Open ${g.name}`}
            onPress={() => {
              after(() => router.push(`/group/${g.id}`));
              onClose();
            }}
            style={({ pressed }) => [{ paddingVertical: space.sm }, pressed && styles.pressed]}
          >
            <GroupRow
              group={g}
              streak={groupStreak(countsByDay(days), total, today)}
              share={readers / total}
              read={todayCheckIn !== null}
              trailing={<IconButton icon={on ? 'pin.fill' : 'pin'} label={on ? `Unpin ${g.name}` : `Pin ${g.name}`} color={on ? 'accent' : 'iconInactive'} onPress={() => pin(g.id)} />}
            />
          </Pressable>
        );
      })}
    </PopOut>
  );
}

export default function Main() {
  const { me, profile, today, todayCheckIn, myCheckIns, myStats, groups, groupDays, memberCounts, pinnedGroups, photoOf } = useReady();
  const insets = useSafeAreaInsets();
  const openReading = useOpenReading();
  const addGroup = useAddGroupSheet();
  const [allOpen, setAllOpen] = useState(false);
  // The tree blurs and fades as the page scrolls over it.
  const [scrollY] = useState(() => new Animated.Value(0));
  // The page starts below the tree, which sits behind it.
  const [treeHeight, setTreeHeight] = useState(0);

  const streak = liveStreak(profile?.streak, today);
  const week = weekOf(today);
  const myDays = new Set(myCheckIns.map((c) => c.day));

  const ordered = byActivity(groups, groupDays);
  const shown = shownGroupIds(ordered.map((g) => g.id), pinnedGroups);
  const pinned = shown.map((id) => ordered.find((g) => g.id === id)).filter((g): g is MyGroup => !!g);

  // The Bible card offers a group's plan reading first, else the chapter after your last QT.
  const planned = groups
    .map((g) => ({ group: g, status: g.plan ? planStatus(g.plan, today) : null }))
    .filter((p): p is { group: MyGroup; status: Extract<NonNullable<typeof p.status>, { kind: 'active' }> } => p.status?.kind === 'active');
  const lastPassages = myCheckIns.find((c) => c.passages.length)?.passages ?? [];
  const upNext: Passage = planned[0]?.status.reading[0]
    ?? (lastPassages.length ? nextPassage(lastPassages[lastPassages.length - 1]) : { book: 'John', from: 1, to: 1 });
  const inBook = bookProgress(myStats?.chapters ?? new Set(), upNext.book);

  const insights = monthInsights(myCheckIns, monthOf(today));

  return (
    <View style={{ flex: 1 }}>
      <PageBackground />
      {/* The top bar stays put; the page scrolls under it. */}
      <View style={[styles.row, { justifyContent: 'space-between', paddingTop: insets.top + space.sm, paddingBottom: space.sm, paddingHorizontal: margin, zIndex: 1 }]}>
        <T variant="wordmark" accessibilityRole="header">Wellspring</T>
        <View style={[styles.row, { gap: space.md }]}>
          <Streak count={streak} />
          <Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.push(`/person/${me}`)} hitSlop={6}>
            <StatusAvatar uid={me} name={profile?.name ?? ''} photo={photoOf(me)} done={todayCheckIn !== null} size={34} />
          </Pressable>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {/* The tree stays in place behind the page. */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' }} onLayout={(e) => setTreeHeight(e.nativeEvent.layout.height)}>
          <GrowthTree streak={streak} scrollY={scrollY} />
        </View>

        <Screen scrollY={scrollY} background={false} padTop={false} contentInsetAdjustmentBehavior="never" style={{ flex: 1, backgroundColor: 'transparent' }} contentStyle={{ paddingTop: treeHeight }}>
          <SectionTitle>This week</SectionTitle>
          <WeekCircles days={week} today={today} shareOf={(d) => (myDays.has(d) ? 1 : 0)} onPick={(d) => d === today && router.push('/check-in')} />

          <SectionTitle
            action={
              groups.length > 0 ? (
                <Pressable accessibilityRole="button" accessibilityLabel="All groups" onPress={() => setAllOpen(true)} hitSlop={8} style={({ pressed }) => [styles.row, { gap: space.xs, minHeight: sizes.touch }, pressed && styles.pressed]}>
                  <T variant="captionStrong" color="accent">All groups</T>
                  <Icon name="chevron.right" size={12} color="accent" />
                </Pressable>
              ) : undefined
            }
          >
            Groups
          </SectionTitle>
          {pinned.length === 0 ? (
            <EmptyGroupsCard onPress={addGroup.open} />
          ) : (
            pinned.map((g) => (
              <GroupCard key={g.id} group={g} days={groupDays[g.id] ?? {}} count={memberCounts[g.id] ?? null} today={today} read={todayCheckIn !== null} />
            ))
          )}

          <QtCalendar style={{ marginTop: space.xl }} />

          <Card style={{ marginTop: space.lg }}>
            <CardTitle action={<IconButton icon="list.bullet" label="Choose book and chapter" onPress={() => router.push('/scripture?choose=1')} />}>Bible</CardTitle>
            {planned[0] ? (
              <T variant="label" style={{ marginBottom: space.xs }}>
                {planned[0].group.name} · Day {planned[0].status.dayNumber} of {planned[0].group.plan!.days}
              </T>
            ) : null}
            <T variant="heading">{planned[0] ? formatPassages(planned[0].status.reading) : formatPassage(upNext)}</T>
            {inBook.total > 0 ? (
              <View style={{ marginTop: space.md, gap: space.xs }} accessible accessibilityLabel={`${inBook.read} of ${inBook.total} chapters of ${upNext.book} read`}>
                <ProgressBar share={inBook.read / inBook.total} />
                <T variant="caption" color="textSecondary">{inBook.read} of {inBook.total} chapters</T>
              </View>
            ) : null}
            <Button label="Read" icon="book" onPress={() => openReading(upNext)} style={{ marginTop: space.lg }} />
          </Card>

          <Card style={{ marginTop: space.lg }}>
            <CardTitle>Insights</CardTitle>
            <T variant="label">This month</T>
            <View style={[styles.row, { alignItems: 'baseline', gap: space.sm }]}>
              <T variant="number">{insights.days}</T>
              <T color="textSecondary">{insights.days === 1 ? 'day read' : 'days read'}</T>
            </View>
            {insights.books.length ? (
              <View style={[styles.row, { flexWrap: 'wrap', gap: space.xs, marginTop: space.md }]}>
                {insights.books.map((b) => <Chip key={b.book} label={b.book} />)}
              </View>
            ) : null}
          </Card>
        </Screen>
      </View>

      <AllGroups open={allOpen} onClose={() => setAllOpen(false)} groups={ordered} shown={shown} />
      {addGroup.sheet}
    </View>
  );
}
