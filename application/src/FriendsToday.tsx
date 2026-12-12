// Your friends, those who read today first, with what they read. Refreshes when the screen comes into view.
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { friendsCheckInsOn } from './backend/checkins.ts';
import type { CheckIn } from './backend/types.ts';
import { StreakBadge } from './components.tsx';
import { formatPassages } from './domain/passages.ts';
import { extendStreak, liveStreak } from './domain/streaks.ts';
import { useReady } from './session.tsx';
import { space } from './theme.ts';
import { Avatar, Card, T, styles } from './ui.tsx';

/** Friends whose day is looked up, one read each. Past this, rows show without today's status. */
const FRIENDS_LOOKED_UP = 50;

export function FriendsToday() {
  const { db, today, friends, profiles, nameOf, photoOf } = useReady();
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
