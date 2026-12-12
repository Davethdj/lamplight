import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { GroupCard } from '../../src/components.tsx';
import { FriendsStrip, PersonRow } from '../../src/Friends.tsx';
import { useReady } from '../../src/session.tsx';
import { space } from '../../src/theme.ts';
import { Button, Card, Empty, Icon, Screen, SectionTitle, T, styles } from '../../src/ui.tsx';

export default function People() {
  const { me, friends, incoming, groups, groupDays, memberCounts, today, todayCheckIn, nameOf, photoOf } = useReady();

  const addGroup = () =>
    Alert.alert('Add a group', undefined, [
      { text: 'Join a group', onPress: () => router.push('/join') },
      { text: 'Create a group', onPress: () => router.push('/new-group') },
      { text: 'Cancel', style: 'cancel' },
    ]);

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
          <Pressable accessibilityRole="button" accessibilityLabel="Join or create a group" onPress={addGroup} hitSlop={12}>
            <Icon name="plus" size={22} color="lampText" />
          </Pressable>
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
          <GroupCard key={g.id} group={g} days={groupDays[g.id] ?? {}} count={memberCounts[g.id] ?? null} today={today} read={todayCheckIn !== null} nameOf={nameOf} photoOf={photoOf} />
        ))
      )}

      <SectionTitle
        action={
          <Pressable accessibilityRole="button" accessibilityLabel="See all friends" onPress={() => router.push('/friends')} hitSlop={8}>
            <T variant="bodyStrong" color="lampText">See all</T>
          </Pressable>
        }
      >
        Friends
      </SectionTitle>
      {incoming.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/friends')} style={{ marginBottom: space.sm }}>
          <T variant="bodyStrong" color="lampText">
            {incoming.length === 1 ? `${nameOf(incoming[0])} wants to be friends` : `${incoming.length} friend requests`}
          </T>
        </Pressable>
      ) : null}
      {friends.length === 0 ? (
        <Button label="Add a friend" icon="person.badge.plus" kind="secondary" onPress={() => router.push('/add-friend')} />
      ) : (
        <FriendsStrip />
      )}
    </Screen>
  );
}
