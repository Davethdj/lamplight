// Friends on People and the Friends page: who read today, as a compact row of faces or a full list.
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { friendsCheckInsOn } from './backend/checkins.ts';
import type { CheckIn } from './backend/types.ts';
import { StreakBadge } from './components.tsx';
import { formatPassages } from './domain/passages.ts';
import { extendStreak, liveStreak } from './domain/streaks.ts';
import { useReady } from './session.tsx';
import { space } from './theme.ts';
import { Avatar, Card, T, styles } from './ui.tsx';

/** Friends whose day is looked up, one read each. Past this, they show without today's status. */
const FRIENDS_LOOKED_UP = 50;

/** A person with their picture, name and streak, or whatever `children` puts on the right. */
export function PersonRow({ uid, subtitle, children, onPress }: { uid: string; subtitle?: string; children?: React.ReactNode; onPress?: () => void }) {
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

/**
 * Your friends with today's check-in for each, those who read first, then by name. Refreshes when
 * the screen comes into view.
 */
function useFriendsToday() {
  const { db, today, friends, nameOf } = useReady();
  const [read, setRead] = useState<Record<string, CheckIn | null>>({});
  const byName = useMemo(() => [...friends].sort((a, b) => nameOf(a).localeCompare(nameOf(b))), [friends, nameOf]);
  const key = byName.slice(0, FRIENDS_LOOKED_UP).join(',');

  const load = useCallback(async () => {
    if (key) setRead(await friendsCheckInsOn(db, key.split(','), today));
  }, [db, key, today]);
  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load]),
  );

  const ordered = [...byName.filter((u) => read[u]), ...byName.filter((u) => !read[u])];
  return { ordered, read };
}

/** One row of small faces, a green ring for each friend who read today. Tapping a face opens them. */
export function FriendsStrip() {
  const { nameOf, photoOf } = useReady();
  const { ordered, read } = useFriendsToday();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingVertical: space.xs }}>
      {ordered.map((uid) => (
        <Pressable
          key={uid}
          accessibilityRole="button"
          accessibilityLabel={`${nameOf(uid)}${uid in read ? (read[uid] ? ', read today' : ', not yet today') : ''}`}
          onPress={() => router.push(`/person/${uid}`)}
          style={{ alignItems: 'center', width: 52, gap: 4 }}
        >
          <Avatar uid={uid} name={nameOf(uid)} size={40} photo={photoOf(uid)} done={!!read[uid]} />
          <T variant="caption" color="inkSoft" numberOfLines={1}>{nameOf(uid).split(' ')[0]}</T>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Every friend with what they read today and their streak. */
export function FriendsList() {
  const { today, profiles, nameOf, photoOf } = useReady();
  const { ordered, read } = useFriendsToday();
  return (
    <Card>
      {ordered.map((uid) => {
        const checkIn = read[uid];
        const looked = uid in read;
        const streak = checkIn ? extendStreak(profiles[uid]?.streak, today).count : liveStreak(profiles[uid]?.streak, today);
        return (
          <Pressable
            key={uid}
            accessibilityRole="button"
            accessibilityLabel={`${nameOf(uid)}${looked ? (checkIn ? ', read today' : ', not yet today') : ''}`}
            onPress={() => router.push(`/person/${uid}`)}
            style={[styles.row, { gap: space.md, paddingVertical: space.sm }]}
          >
            <Avatar uid={uid} name={nameOf(uid)} size={40} photo={photoOf(uid)} done={!!checkIn} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong" numberOfLines={1}>{nameOf(uid)}</T>
              {looked ? (
                <T variant="caption" color={checkIn ? 'done' : 'inkFaint'} numberOfLines={1}>
                  {checkIn ? (checkIn.passages.length ? `Read ${formatPassages(checkIn.passages)}` : 'Read today') : 'Not yet today'}
                </T>
              ) : null}
            </View>
            <StreakBadge count={streak} />
          </Pressable>
        );
      })}
    </Card>
  );
}
