import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import type { DocumentSnapshot } from 'firebase/firestore';
import { act } from '../../../src/act.ts';
import { groupCheckInsPage, shareCheckInWithGroup, watchGroupFeed } from '../../../src/backend/checkins.ts';
import { countsByDay } from '../../../src/backend/days.ts';
import { membersPage, watchRequests } from '../../../src/backend/groups.ts';
import type { CheckIn, JoinRequest, Member } from '../../../src/backend/types.ts';
import { CheckInCard, PassagePills, StreakBadge, readersLine, useOpenReading } from '../../../src/components.tsx';
import { shortWeekday, weekOf } from '../../../src/domain/dates.ts';
import { canManage, groupStreak, weekInsights } from '../../../src/domain/groups.ts';
import { planStatus } from '../../../src/domain/plans.ts';
import { useGroupToday, useReady } from '../../../src/session.tsx';
import { radius, space } from '../../../src/theme.ts';
import { Avatar, Button, Card, Icon, Screen, SectionTitle, T, styles, useTheme } from '../../../src/ui.tsx';

const PREVIEW = 11;

function AddMemberTile({ groupId }: { groupId: string }) {
  const { palette } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add member"
      onPress={() => router.push(`/group/${groupId}/add`)}
      style={({ pressed }) => ({ width: 72, alignItems: 'center', opacity: pressed ? 0.7 : 1 })}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 26,
          borderWidth: 2,
          borderStyle: 'dashed',
          borderColor: palette.lampText,
          backgroundColor: palette.cardAlt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="plus" size={22} color="lampText" />
      </View>
      <T variant="caption" color="lampText" style={{ marginTop: 6, fontWeight: '700' }}>Add</T>
    </Pressable>
  );
}

function WeekChart({ perDay, today }: { perDay: { day: string; readers: number; share: number; future: boolean }[]; today: string }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.row, { alignItems: 'flex-end', height: 110, gap: 8 }]}>
      {perDay.map((d) => (
        <View key={d.day} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessibilityLabel={`${shortWeekday(d.day)}: ${d.readers} read`}>
          <T variant="caption" color="inkFaint">{d.future ? '' : d.readers}</T>
          <View style={{ width: '100%', height: 70, justifyContent: 'flex-end', backgroundColor: palette.cardAlt, borderRadius: radius.sm, overflow: 'hidden' }}>
            <View style={{ height: `${Math.round(d.share * 100)}%`, backgroundColor: d.day === today ? palette.lamp : palette.done }} />
          </View>
          <T variant="caption" color={d.day === today ? 'ink' : 'inkFaint'}>{shortWeekday(d.day)}</T>
        </View>
      ))}
    </View>
  );
}

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, me, groups, today, nameOf, photoOf, myCheckIns, rememberNames, refreshCounts } = useReady();
  const { days, readers, count } = useGroupToday(id ?? '');
  const { palette } = useTheme();
  const openReading = useOpenReading();
  const group = groups.find((g) => g.id === id);
  const [feed, setFeed] = useState<CheckIn[]>([]);
  const [older, setOlder] = useState<CheckIn[]>([]);
  const [cursor, setCursor] = useState<DocumentSnapshot | null>(null);
  const [more, setMore] = useState(true);
  const [preview, setPreview] = useState<Member[]>([]);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const admin = group ? canManage({ me, ownerId: group.ownerId, role: group.myRole }) : false;

  useEffect(() => {
    if (!id) return;
    return watchGroupFeed(db, id, (items, last) => {
      setFeed(items);
      setCursor((c) => c ?? last);
      setMore(items.length >= 30);
    });
  }, [db, id]);

  useEffect(() => {
    if (!id || !admin) return;
    return watchRequests(db, id, setRequests, () => setRequests([]));
  }, [db, id, admin]);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      refreshCounts();
      membersPage(db, id, { size: PREVIEW })
        .then((page) => {
          setPreview(page.members);
          rememberNames(page.members);
        })
        .catch(() => undefined);
    }, [db, id, refreshCounts, rememberNames]),
  );

  if (!group) {
    return (
      <Screen padTop={false}>
        <Stack.Screen options={{ title: '' }} />
        <T variant="heading">You’ve left this group, or its owner closed it.</T>
        <Button label="Back to Today" kind="secondary" onPress={() => router.navigate('/')} style={{ marginTop: space.lg }} />
      </Screen>
    );
  }

  const loadOlder = () =>
    act(async () => {
      if (!cursor) return;
      const page = await groupCheckInsPage(db, group.id, cursor);
      setOlder((o) => [...o, ...page.items]);
      setCursor(page.last);
      setMore(page.items.length >= 30);
    }, (b) => setBusy(b ? 'more' : null));

  const total = count ?? Math.max(readers.length, 1);
  const counts = countsByDay(days);
  const streak = groupStreak(counts, total, today);
  const insights = weekInsights(counts, total, weekOf(today), today);
  const plan = group.plan ? planStatus(group.plan, today) : null;
  const myToday = myCheckIns.find((c) => c.day === today);
  const sharedHere = readers.includes(me);
  const readSet = new Set(readers);
  const items = [...feed, ...older.filter((o) => !feed.some((f) => f.id === o.id))];

  return (
    <Screen padTop={false}>
      <Stack.Screen
        options={{
          title: group.name,
          headerRight: () => (
            <View style={[styles.row, { gap: space.lg }]}>
              <Pressable accessibilityRole="button" accessibilityLabel="Group chat" hitSlop={10} onPress={() => router.push(`/group/${group.id}/chat`)}>
                <Icon name="bubble.left.and.bubble.right" size={22} color="lampText" />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Prayer requests" hitSlop={10} onPress={() => router.push(`/group/${group.id}/prayers`)}>
                <Icon name="hands.sparkles" size={22} color="lampText" />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Group settings" hitSlop={10} onPress={() => router.push(`/group/${group.id}/settings`)}>
                <Icon name="gearshape" size={22} color="lampText" />
              </Pressable>
            </View>
          ),
        }}
      />

      {group.description ? <T color="inkSoft" style={{ marginBottom: space.sm }}>{group.description}</T> : null}

      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <T color="inkSoft">{readersLine(readers.length, count)}</T>
        <StreakBadge count={streak} label="for the group" />
      </View>
      <T variant="caption" color="inkFaint">The group streak grows each day at least half the group reads.</T>

      {admin && requests.length > 0 ? (
        <Card onPress={() => router.push(`/group/${group.id}/members`)} style={{ borderColor: palette.lamp, borderWidth: 1.5 }}>
          <T variant="bodyStrong">{requests.length === 1 ? `${requests[0].name} asked to join` : `${requests.length} people asked to join`}</T>
          <T variant="caption" color="lampText">Review requests</T>
        </Card>
      ) : null}

      {plan?.kind === 'active' ? (
        <Card>
          <T variant="label" color="inkSoft">{group.plan!.title} · Day {plan.dayNumber} of {group.plan!.days}</T>
          <View style={{ marginTop: space.sm }}><PassagePills passages={plan.reading} /></View>
          <View style={[styles.row, { gap: space.sm, marginTop: space.md }]}>
            <Button label="Read" icon="book" kind="secondary" onPress={() => plan.reading[0] && openReading(plan.reading[0])} style={{ flex: 1 }} />
            {!myToday ? <Button label="Check in" onPress={() => router.push(`/check-in?plan=${group.id}`)} style={{ flex: 1 }} /> : null}
          </View>
        </Card>
      ) : plan?.kind === 'upcoming' ? (
        <Card>
          <T variant="label" color="inkSoft">{group.plan!.title}</T>
          <T style={{ marginTop: space.xs }}>Starts in {plan.startsIn} {plan.startsIn === 1 ? 'day' : 'days'}.</T>
        </Card>
      ) : admin ? (
        <Card onPress={() => router.push(`/group/${group.id}/settings`)}>
          <T variant="bodyStrong">{plan?.kind === 'finished' ? 'Plan finished. Pick the next one?' : 'Read the same passage together'}</T>
          <T variant="caption" color="lampText">Choose a reading plan in group settings</T>
        </Card>
      ) : null}

      {/* Members, with the add tile always in view. */}
      <Card style={{ borderColor: palette.lamp, borderWidth: 1.5 }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <T variant="heading">Members</T>
          <Pressable accessibilityRole="button" onPress={() => router.push(`/group/${group.id}/members`)} hitSlop={8}>
            <T variant="bodyStrong" color="lampText">{count === null ? 'See all' : `See all ${count}`}</T>
          </Pressable>
        </View>
        <View style={[styles.row, { flexWrap: 'wrap', marginTop: space.md, rowGap: space.md }]}>
          <AddMemberTile groupId={group.id} />
          {preview.map((m) => (
            <Pressable
              key={m.uid}
              accessibilityRole="button"
              onPress={() => router.push(`/person/${m.uid}`)}
              style={{ width: 72, alignItems: 'center' }}
            >
              <Avatar uid={m.uid} name={m.name} size={52} done={readSet.has(m.uid)} photo={photoOf(m.uid)} />
              <T variant="caption" numberOfLines={1} style={{ marginTop: 6, maxWidth: 68 }}>
                {m.uid === me ? 'You' : m.name.split(/\s+/)[0]}
              </T>
            </Pressable>
          ))}
        </View>
        <Button label="Add member" icon="person.badge.plus" onPress={() => router.push(`/group/${group.id}/add`)} style={{ marginTop: space.lg }} />
        <T variant="caption" color="inkSoft" align="center" style={{ marginTop: space.sm }}>
          {group.joinMode === 'approval'
            ? `Share the code ${group.inviteCode}. ${admin ? 'You approve' : 'An admin approves'} each request.`
            : `Add friends straight in, or share the code ${group.inviteCode}.`}
        </T>
        {count !== null && readers.length < count ? (
          <Button label="See who hasn’t read yet" kind="quiet" onPress={() => router.push(`/group/${group.id}/members?filter=waiting`)} />
        ) : null}
      </Card>

      {!myToday ? (
        <Button label="Check in for today" icon="checkmark" kind="secondary" onPress={() => router.push('/check-in')} style={{ marginTop: space.md }} />
      ) : !sharedHere ? (
        <Button
          label="Share today’s check-in here"
          kind="secondary"
          busy={busy === 'share'}
          onPress={() => act(() => shareCheckInWithGroup(db, me, today, group.id), (b) => setBusy(b ? 'share' : null))}
          style={{ marginTop: space.md }}
        />
      ) : null}

      <SectionTitle
        action={<Button label="Goal and recap" kind="quiet" onPress={() => router.push(`/group/${group.id}/week`)} />}
      >
        This week
      </SectionTitle>
      <Card>
        <WeekChart perDay={insights.perDay} today={today} />
        <View style={[styles.row, { justifyContent: 'space-between', marginTop: space.md }]}>
          <T variant="caption" color="inkSoft">Average {Math.round(insights.average * 100)}% of the group</T>
          <T variant="caption" color="inkSoft">Best day: {insights.best} read</T>
        </View>
      </Card>

      <SectionTitle>Check-ins</SectionTitle>
      <Button
        label="Group history"
        kind="secondary"
        onPress={() => router.push({ pathname: '/history', params: { groupId: group.id } })}
      />
      {items.length === 0 ? (
        <Card>
          <T color="inkSoft">Check-ins show here as members read, with reactions and comments.</T>
        </Card>
      ) : (
        items.map((c) => (
          <CheckInCard key={c.id} db={db} checkIn={c} groupId={group.id} me={me} today={today} nameOf={nameOf} photoOf={photoOf} />
        ))
      )}
      {more && items.length > 0 ? (
        <Button label="Show older check-ins" kind="quiet" busy={busy === 'more'} onPress={loadOlder} style={{ marginTop: space.md }} />
      ) : null}
    </Screen>
  );
}
