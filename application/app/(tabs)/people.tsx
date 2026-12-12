import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { router } from 'expo-router';
import { act, confirm } from '../../src/act.ts';
import { acceptFriend, removeFriend } from '../../src/backend/friends.ts';
import { GroupCard, StreakBadge } from '../../src/components.tsx';
import { FriendsToday } from '../../src/FriendsToday.tsx';
import { inviteLink } from '../../src/domain/codes.ts';
import { liveStreak } from '../../src/domain/streaks.ts';
import { useReady } from '../../src/session.tsx';
import { space } from '../../src/theme.ts';
import { Avatar, Button, Card, Empty, Icon, Screen, SectionTitle, T, styles } from '../../src/ui.tsx';

function PersonRow({ uid, subtitle, children, onPress }: { uid: string; subtitle?: string; children?: React.ReactNode; onPress?: () => void }) {
  const { me, profile, nameOf, photoOf, profiles, today } = useReady();
  const streak = liveStreak(uid === me ? profile?.streak : profiles[uid]?.streak, today);
  const body = (
    <View style={[styles.row, { gap: space.md, paddingVertical: space.sm }]}>
      <Avatar uid={uid} name={nameOf(uid)} size={42} photo={photoOf(uid)} />
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" numberOfLines={1}>{nameOf(uid)}</T>
        {subtitle ? <T variant="caption" color="inkSoft">{subtitle}</T> : null}
      </View>
      {children ?? <StreakBadge count={streak} />}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={nameOf(uid)} onPress={onPress}>
      {body}
    </Pressable>
  );
}

export default function People() {
  const { db, me, profile, friends, incoming, outgoing, groups, groupDays, memberCounts, today, nameOf, photoOf } = useReady();
  const [busy, setBusy] = useState<string | null>(null);

  const shareCode = () => {
    if (!profile) return;
    Share.share({
      message: `Add me on Lamplight so we can read the Bible together. My friend code is ${profile.friendCode}: ${inviteLink('friend', profile.friendCode)}`,
    }).catch(() => undefined);
  };

  return (
    <Screen>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <T variant="title">People</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Activity" onPress={() => router.push('/activity')} hitSlop={12} style={{ padding: space.sm }}>
          <Icon name="bell" size={24} color="inkSoft" />
        </Pressable>
      </View>
      <Card>
        <PersonRow uid={me} subtitle="Your profile" onPress={() => router.push(`/person/${me}`)} />
      </Card>

      <SectionTitle
        action={
          groups.length > 0 ? (
            <View style={[styles.row, { gap: space.lg }]}>
              <Pressable accessibilityRole="button" onPress={() => router.push('/join')} hitSlop={8}>
                <T variant="bodyStrong" color="lampText">Join</T>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => router.push('/new-group')} hitSlop={8}>
                <T variant="bodyStrong" color="lampText">New</T>
              </Pressable>
            </View>
          ) : undefined
        }
      >
        Your groups
      </SectionTitle>
      {groups.length === 0 ? (
        <Empty title="Read together" body="Start a group and invite as many people as you like, or join one with a code someone sent you.">
          <Button label="Start a group" icon="plus" onPress={() => router.push('/new-group')} />
          <Button label="Join with a code" kind="secondary" onPress={() => router.push('/join')} style={{ marginTop: space.sm }} />
        </Empty>
      ) : (
        groups.map((g) => (
          <GroupCard key={g.id} group={g} days={groupDays[g.id] ?? {}} count={memberCounts[g.id] ?? null} today={today} nameOf={nameOf} photoOf={photoOf} />
        ))
      )}

      {incoming.length > 0 ? (
        <>
          <SectionTitle>Friend requests</SectionTitle>
          <Card>
            {incoming.map((uid) => (
              <PersonRow key={uid} uid={uid}>
                <View style={[styles.row, { gap: space.sm }]}>
                  <Button
                    label="Accept"
                    busy={busy === uid}
                    onPress={() => act(() => acceptFriend(db, me, uid), (b) => setBusy(b ? uid : null))}
                    style={{ minHeight: 36, paddingHorizontal: space.lg }}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Decline ${nameOf(uid)}`}
                    hitSlop={8}
                    onPress={() => act(() => removeFriend(db, me, uid))}
                  >
                    <Icon name="xmark" size={18} color="inkSoft" />
                  </Pressable>
                </View>
              </PersonRow>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle
        action={
          <Pressable accessibilityRole="button" accessibilityLabel="Add a friend" onPress={() => router.push('/add-friend')} hitSlop={8}>
            <T variant="bodyStrong" color="lampText">Add</T>
          </Pressable>
        }
      >
        {friends.length === 1 ? '1 friend' : `${friends.length} friends`}
      </SectionTitle>
      {friends.length === 0 ? (
        <Empty
          title="Find your people"
          body="Send your friend code to someone, or enter theirs. Friends can add each other to groups and see each other’s check-ins."
        >
          <Button label="Add a friend" icon="person.badge.plus" onPress={() => router.push('/add-friend')} />
        </Empty>
      ) : (
        <FriendsToday />
      )}

      {outgoing.length > 0 ? (
        <>
          <SectionTitle>Waiting for them to accept</SectionTitle>
          <Card>
            {outgoing.map((uid) => (
              <PersonRow key={uid} uid={uid}>
                <Button
                  label="Cancel"
                  kind="quiet"
                  onPress={() => confirm('Cancel request?', `This takes back your friend request to ${nameOf(uid)}.`, 'Cancel request', () => act(() => removeFriend(db, me, uid)))}
                />
              </PersonRow>
            ))}
          </Card>
        </>
      ) : null}

      {profile ? (
        <>
          <SectionTitle>Your friend code</SectionTitle>
          <Card style={{ alignItems: 'center' }}>
            <T variant="code" selectable>{profile.friendCode}</T>
            <Button label="Share your code" kind="secondary" icon="square.and.arrow.up" onPress={shareCode} style={{ marginTop: space.md, alignSelf: 'stretch' }} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
