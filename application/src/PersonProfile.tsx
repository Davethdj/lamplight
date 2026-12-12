import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { act, confirm } from './act.ts';
import { recentFriendCheckIns } from './backend/checkins.ts';
import { acceptFriend, removeFriend, requestFriend } from './backend/friends.ts';
import { addMembers, getMember } from './backend/groups.ts';
import { AppError, type CheckIn } from './backend/types.ts';
import { StreakBadge } from './components.tsx';
import { relativeDay } from './domain/dates.ts';
import { canManage } from './domain/groups.ts';
import { formatPassages } from './domain/passages.ts';
import { liveStreak } from './domain/streaks.ts';
import { appInviteMessage } from './links.ts';
import { ProfileStats } from './ProfileStats.tsx';
import { useReady } from './session.tsx';
import { StatusOutline } from './status.tsx';
import { space } from './theme.ts';
import { Avatar, Button, Card, Glass, Icon, Screen, SectionTitle, T, styles } from './ui.tsx';

const FACE = 112;
const RING = 2.5;
const RING_GAP = 3;
const PILL = 32;
const CONTROL = 36;

/**
 * The top of your own page: your picture outlined in gold once you've read today, your streak
 * on a pill across its lower edge, your name and @username, then Share Lamplight and Edit profile.
 */
function MyHeader() {
  const { me, profile, myCheckIns, today, photoOf } = useReady();
  const name = profile?.name ?? '';
  const readToday = myCheckIns.some((c) => c.day === today);
  const share = () => {
    if (profile) Share.share({ message: appInviteMessage(profile.friendCode) }).catch(() => undefined);
  };
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ marginBottom: PILL / 2 }}>
        <StatusOutline done={readToday} radius={FACE} width={RING} gap={RING_GAP}>
          <Avatar uid={me} name={name} size={FACE} photo={photoOf(me)} />
        </StatusOutline>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: -PILL / 2, alignItems: 'center' }}>
          <Glass height={PILL} style={{ paddingHorizontal: space.md }}>
            <StreakBadge count={liveStreak(profile?.streak, today)} />
          </Glass>
        </View>
      </View>
      <T variant="title" align="center" style={{ marginTop: space.md }}>{name}</T>
      {profile?.username ? <T color="inkSoft" align="center" selectable>@{profile.username}</T> : null}
      <View style={[styles.row, { gap: space.sm, marginTop: space.md }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share Lamplight"
          disabled={!profile}
          onPress={share}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Glass height={CONTROL} style={[styles.row, { gap: 6, paddingHorizontal: space.md }]}>
            <Icon name="square.and.arrow.up" size={16} />
            <T variant="bodyStrong">Share</T>
          </Glass>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          onPress={() => router.push('/edit-profile')}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Glass height={CONTROL}>
            <Icon name="pencil" size={16} />
          </Glass>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * A person's page: picture, name, streak, shared groups and recent reading. Your own page has
 * Share Lamplight and Edit profile under your name, then your lifetime numbers and a weekly report.
 */
export function PersonProfile({ uid }: { uid: string }) {
  const { db, me, friends, incoming, outgoing, groups, profiles, memberCounts, today, nameOf, photoOf, loadProfiles } = useReady();
  const [recent, setRecent] = useState<CheckIn[]>([]);
  const [memberOf, setMemberOf] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const isMe = uid === me;
  const isFriend = friends.includes(uid);
  const name = nameOf(uid);
  const photo = photoOf(uid);

  useEffect(() => {
    if (!isMe) loadProfiles([uid]);
  }, [uid, isMe, loadProfiles]);

  useEffect(() => {
    if (!isFriend) return;
    recentFriendCheckIns(db, uid, 7).then(setRecent).catch(() => setRecent([]));
  }, [db, uid, isFriend]);

  // One member read per group: which of your groups they are already in.
  const groupKey = groups.map((g) => g.id).join(',');
  useEffect(() => {
    if (isMe) return;
    let live = true;
    const ids = groupKey ? groupKey.split(',') : [];
    Promise.all(ids.map((gid) => getMember(db, gid, uid).then((m) => (m ? gid : null)).catch(() => null)))
      .then((found) => live && setMemberOf(new Set(found.filter((g): g is string => g !== null))))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [db, uid, groupKey, isMe]);

  const busyFor = (key: string) => (b: boolean) => setBusy(b ? key : null);
  const shared = isMe ? groups : memberOf ? groups.filter((g) => memberOf.has(g.id)) : [];
  // Friends load your last 7 check-ins on this page; yours are already on the phone.
  // In a group that approves new members, only admins add people.
  const addable = memberOf
    ? groups.filter((g) => !memberOf.has(g.id) && (g.joinMode === 'open' || canManage({ me, ownerId: g.ownerId, role: g.myRole })))
    : [];
  const add = (groupId: string) =>
    act(async () => {
      const { added } = await addMembers(db, groupId, [{ uid, name }]);
      if (added.length === 0) throw new AppError(`${name} couldn’t be added. Check that you’re still friends.`);
      setMemberOf((prev) => new Set([...(prev ?? []), groupId]));
    }, busyFor(groupId));

  return (
    <Screen padTop={false}>
      <Stack.Screen options={{ title: isMe ? 'Your profile' : '' }} />
      {isMe ? (
        <MyHeader />
      ) : (
        <View style={{ alignItems: 'center' }}>
          <Avatar uid={uid} name={name} size={84} photo={photo} />
          <T variant="title" align="center" style={{ marginTop: space.md }}>{name}</T>
          {profiles[uid]?.username ? <T color="inkSoft" align="center" selectable>@{profiles[uid].username}</T> : null}
          <View style={{ marginTop: space.sm }}>
            <StreakBadge count={liveStreak(profiles[uid]?.streak, today)} />
          </View>
        </View>
      )}

      {!isMe && !isFriend ? (
        <Card>
          {incoming.includes(uid) ? (
            <Button label={`Accept ${name.split(/\s+/)[0]}’s request`} busy={busy === 'f'} onPress={() => act(() => acceptFriend(db, me, uid), busyFor('f'))} />
          ) : outgoing.includes(uid) ? (
            <T color="inkSoft" align="center">Friend request sent. It’s waiting for them to accept.</T>
          ) : (
            <Button label="Add friend" icon="person.badge.plus" busy={busy === 'f'} onPress={() => act(() => requestFriend(db, me, uid), busyFor('f'))} />
          )}
        </Card>
      ) : null}

      {isMe ? <ProfileStats /> : null}

      {isFriend ? (
        <>
          <SectionTitle>Add to a group</SectionTitle>
          {addable.length === 0 ? (
            <Card>
              <T color="inkSoft">{groups.length === 0 ? 'Start a group to read together.' : `${name.split(/\s+/)[0]} is in all your groups.`}</T>
              {groups.length === 0 ? <Button label="Start a group" kind="secondary" onPress={() => router.push('/new-group')} style={{ marginTop: space.md }} /> : null}
            </Card>
          ) : (
            <Card>
              {addable.map((g) => (
                <View key={g.id} style={[styles.row, { paddingVertical: space.sm, gap: space.md }]}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" numberOfLines={1}>{g.name}</T>
                    {memberCounts[g.id] !== undefined ? (
                      <T variant="caption" color="inkSoft">{memberCounts[g.id] === 1 ? '1 member' : `${memberCounts[g.id]} members`}</T>
                    ) : null}
                  </View>
                  <Button
                    label="Add"
                    busy={busy === g.id}
                    onPress={() => add(g.id)}
                    style={{ minHeight: 36, paddingHorizontal: space.lg }}
                  />
                </View>
              ))}
            </Card>
          )}
        </>
      ) : null}

      {shared.length > 0 ? (
        <>
          <SectionTitle>{isMe ? 'Your groups' : 'Groups together'}</SectionTitle>
          <Card>
            {shared.map((g) => (
              <T key={g.id} variant="bodyStrong" color="lampText" style={{ paddingVertical: space.xs }} onPress={() => router.push(`/group/${g.id}`)}>
                {g.name}
              </T>
            ))}
          </Card>
        </>
      ) : null}

      {isFriend ? (
        <>
          <SectionTitle>Recent reading</SectionTitle>
          <Card>
            {recent.length === 0 ? (
              <T color="inkSoft">Their check-ins show here.</T>
            ) : (
              recent.map((c) => (
                <View key={c.id} style={[styles.row, { justifyContent: 'space-between', paddingVertical: space.xs }]}>
                  <T color="inkSoft">{relativeDay(c.day, today)}</T>
                  <T variant="bodyStrong">{c.passages.length ? formatPassages(c.passages) : 'Checked in'}</T>
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}

      {isFriend ? (
        <>
          <Button
            label="Remove friend"
            kind="danger"
            onPress={() =>
              confirm(`Remove ${name}?`, 'You stay in any groups you share. You can add each other again with your friend codes.', 'Remove', () =>
                act(async () => {
                  await removeFriend(db, me, uid);
                  router.back();
                }),
              )
            }
            style={{ marginTop: space.xl }}
          />
        </>
      ) : null}
    </Screen>
  );
}
