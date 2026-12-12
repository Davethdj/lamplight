import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import type { DocumentSnapshot } from 'firebase/firestore';
import { act } from '../../../src/act.ts';
import { groupCheckInsPage, shareCheckInWithGroup, watchGroupFeed } from '../../../src/backend/checkins.ts';
import { countsByDay } from '../../../src/backend/days.ts';
import { membersPage, watchRequests } from '../../../src/backend/groups.ts';
import type { CheckIn, JoinRequest, Member } from '../../../src/backend/types.ts';
import { CheckInCard, PassagePills, StreakBadge, useOpenReading } from '../../../src/components.tsx';
import { DaySheet, type PickedDay } from '../../../src/DaySheet.tsx';
import { GroupCalendar, GroupWeek } from '../../../src/GroupDays.tsx';
import { StatusOutline } from '../../../src/status.tsx';
import { weekOf } from '../../../src/domain/dates.ts';
import { canManage, groupStreak } from '../../../src/domain/groups.ts';
import { planStatus } from '../../../src/domain/plans.ts';
import { useGroupToday, useReady } from '../../../src/session.tsx';
import { space } from '../../../src/theme.ts';
import { Avatar, Button, Card, Empty, Icon, Screen, SectionTitle, Segmented, T, styles, useTheme } from '../../../src/ui.tsx';

const PREVIEW = 11;

/** Sizes for the members row: a small face with a first name under it. */
const FACE = 40;
/** The outline and the gap inside it, around each face. */
const RING = 4;
const FACE_SLOT = 56;

function AddMemberTile({ groupId }: { groupId: string }) {
  const { palette } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add member"
      onPress={() => router.push(`/group/${groupId}/add`)}
      style={({ pressed }) => ({ width: FACE_SLOT, alignItems: 'center', opacity: pressed ? 0.7 : 1 })}
    >
      <View
        style={{
          width: FACE + RING * 2,
          height: FACE + RING * 2,
          borderRadius: FACE / 2 + RING,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: palette.lampText,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="plus" size={18} color="lampText" />
      </View>
      <T variant="caption" color="lampText" style={{ marginTop: 4 }}>Add</T>
    </Pressable>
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
  // Group: the week, members and check-ins. Notes: the passage the group reads together.
  const [tab, setTab] = useState<'group' | 'notes'>('group');
  // A day tapped in the week or the calendar, shown in a sheet of who read on it.
  const [picked, setPicked] = useState<PickedDay | null>(null);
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
        <Button label="Back to Main" kind="secondary" onPress={() => router.navigate('/')} style={{ marginTop: space.lg }} />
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
  const week = weekOf(today);
  const plan = group.plan ? planStatus(group.plan, today) : null;
  const myToday = myCheckIns.find((c) => c.day === today);
  const sharedHere = readers.includes(me);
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

      <Segmented
        value={tab}
        options={[
          { value: 'group', label: 'Group' },
          { value: 'notes', label: 'Notes' },
        ]}
        onChange={setTab}
      />

      {tab === 'notes' ? (
        // The passage the group reads together: the group's reading plan.
        plan?.kind === 'active' ? (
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
        ) : (
          <Empty title="No reading plan" body="An admin can choose one in group settings." />
        )
      ) : (
        <>
          {group.description ? <T color="inkSoft" style={{ marginTop: space.md }}>{group.description}</T> : null}

          <SectionTitle
            badge={<StreakBadge count={streak} label="for the group" />}
            action={<Button label="Goal and recap" kind="quiet" onPress={() => router.push(`/group/${group.id}/week`)} />}
          >
            This week
          </SectionTitle>
          <GroupWeek days={week} byDay={days} total={total} today={today} onPick={(day, who) => setPicked({ day, readers: who })} />
          {myToday && !sharedHere ? (
            <Button
              label="Share today’s check-in here"
              kind="quiet"
              busy={busy === 'share'}
              onPress={() => act(() => shareCheckInWithGroup(db, me, today, group.id), (b) => setBusy(b ? 'share' : null))}
              style={{ marginTop: space.sm }}
            />
          ) : null}

          <SectionTitle
            action={
              <Pressable accessibilityRole="button" onPress={() => router.push(`/group/${group.id}/members`)} hitSlop={8}>
                <T variant="bodyStrong" color="lampText">See all</T>
              </Pressable>
            }
          >
            {count === null ? 'Members' : `Members · ${count}`}
          </SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            <AddMemberTile groupId={group.id} />
            {preview.map((m) => (
              <Pressable
                key={m.uid}
                accessibilityRole="button"
                accessibilityLabel={`${m.uid === me ? 'You' : m.name}, ${readers.includes(m.uid) ? 'read today' : 'not yet today'}`}
                onPress={() => router.push(`/person/${m.uid}`)}
                style={{ width: FACE_SLOT, alignItems: 'center' }}
              >
                <StatusOutline done={readers.includes(m.uid)} radius={FACE} gap={RING / 2}>
                  <Avatar uid={m.uid} name={m.name} size={FACE} photo={photoOf(m.uid)} />
                </StatusOutline>
                <T variant="caption" numberOfLines={1} style={{ marginTop: 4, maxWidth: FACE_SLOT }}>
                  {m.uid === me ? 'You' : m.name.split(/\s+/)[0]}
                </T>
              </Pressable>
            ))}
          </ScrollView>
          {admin && requests.length > 0 ? (
            <Card onPress={() => router.push(`/group/${group.id}/members`)} style={{ borderColor: palette.lamp, borderWidth: 1.5 }}>
              <T variant="bodyStrong">{requests.length === 1 ? `${requests[0].name} asked to join` : `${requests.length} people asked to join`}</T>
              <T variant="caption" color="lampText">Review requests</T>
            </Card>
          ) : null}

          <GroupCalendar groupId={group.id} total={total} style={{ marginTop: space.xl }} onPick={(day, who) => setPicked({ day, readers: who })} />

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
        </>
      )}
      <DaySheet key={`${group.id}:${total}`} groupId={group.id} total={total} picked={picked} onClose={() => setPicked(null)} />
    </Screen>
  );
}
