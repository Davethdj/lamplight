// Pieces that more than one screen uses: a group's card, a check-in card, the week strip,
// reading links and the reaction bar.
import { Image, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import type { Firestore } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';
import { react } from './backend/checkins.ts';
import type { MyGroup } from './backend/groups.ts';
import { REACTIONS, type CheckIn } from './backend/types.ts';
import { relativeDay, shortWeekday, type DayKey } from './domain/dates.ts';
import { groupStreak } from './domain/groups.ts';
import { formatPassage, type Passage } from './domain/passages.ts';
import { countsByDay, type ReadersByDay } from './backend/days.ts';
import { act } from './act.ts';
import { radius, space } from './theme.ts';
import { Avatar, Card, Icon, Photos, Pill, T, styles, useTheme } from './ui.tsx';

export function StreakBadge({ count, label }: { count: number; label?: string }) {
  return (
    <View style={[styles.row, { gap: 4 }]} accessibilityLabel={`${count} day streak${label ? ` ${label}` : ''}`}>
      <Icon name="flame.fill" size={16} color={count > 0 ? 'lamp' : 'inkFaint'} />
      <T variant="bodyStrong" color={count > 0 ? 'ink' : 'inkFaint'}>{count}</T>
    </View>
  );
}

/** Faces in a row with a "+N" for the rest. `total` counts people beyond the ones passed in. */
export function AvatarRow({ uids, total, nameOf, photoOf, size = 30, max = 7, done }: {
  uids: readonly string[];
  total?: number;
  nameOf: (uid: string) => string;
  photoOf?: (uid: string) => string | null;
  size?: number;
  max?: number;
  done?: boolean;
}) {
  const shown = uids.slice(0, max);
  const rest = (total ?? uids.length) - shown.length;
  return (
    <View style={[styles.row, { flexWrap: 'wrap', gap: 6 }]}>
      {shown.map((u) => (
        <Avatar key={u} uid={u} name={nameOf(u)} size={size} done={done} photo={photoOf?.(u)} />
      ))}
      {rest > 0 ? <T variant="caption" color="inkSoft">+{rest}</T> : null}
    </View>
  );
}

/** "12 of 40 read today", or "Everyone read today". */
export function readersLine(readers: number, count: number | null): string {
  if (count === null) return readers === 1 ? '1 read today' : `${readers} read today`;
  if (count > 0 && readers >= count) return 'Everyone read today';
  return `${readers} of ${count} read today`;
}

/**
 * A group in a list: its picture and name, who read today, how many of the group that is, and
 * the group streak. Opens the group.
 */
export function GroupCard({ group, days, count, today, nameOf, photoOf }: {
  group: MyGroup;
  days: ReadersByDay;
  count: number | null;
  today: DayKey;
  nameOf: (uid: string) => string;
  photoOf: (uid: string) => string | null;
}) {
  const { palette } = useTheme();
  const readers = days[today] ?? [];
  const streak = groupStreak(countsByDay(days), count ?? Math.max(1, readers.length), today);
  const all = count !== null && count > 0 && readers.length >= count;
  return (
    <Card onPress={() => router.push(`/group/${group.id}`)} accessibilityLabel={`Open ${group.name}. ${readersLine(readers.length, count)}`}>
      <View style={[styles.row, { gap: space.md }]}>
        <Avatar uid={group.id} name={group.name} size={48} photo={group.photo} />
        <View style={{ flex: 1, gap: 6 }}>
          <T variant="bodyStrong" numberOfLines={1}>{group.name}</T>
          {readers.length > 0 ? <AvatarRow uids={readers} nameOf={nameOf} photoOf={photoOf} size={22} max={6} done /> : null}
        </View>
        <View
          style={{
            minWidth: 44,
            height: 28,
            paddingHorizontal: space.sm,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: all ? palette.done : palette.cardAlt,
          }}
        >
          {all ? (
            <Icon name="checkmark" size={14} color="card" />
          ) : (
            <T variant="caption" color="inkSoft">{count !== null ? `${readers.length}/${count}` : readers.length}</T>
          )}
        </View>
        <StreakBadge count={streak} label="for the group" />
      </View>
    </Card>
  );
}

/**
 * One circle per day: a check mark on days you read, or that day's check-in photo when it has
 * one. Days without a photo keep the check mark.
 */
export function WeekStrip({ days, done, today, photos }: {
  days: readonly DayKey[];
  done: ReadonlySet<DayKey>;
  today: DayKey;
  /** Check-in photos (base64 JPEG) by day. */
  photos?: ReadonlyMap<DayKey, string>;
}) {
  const { palette } = useTheme();
  const size = photos ? 40 : 30;
  return (
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      {days.map((d) => {
        const isDone = done.has(d);
        const isToday = d === today;
        const photo = isDone ? photos?.get(d) : undefined;
        return (
          <View
            key={d}
            style={{ alignItems: 'center', gap: 6 }}
            accessibilityLabel={`${shortWeekday(d)}${isDone ? (photo ? ', read, with a photo' : ', read') : ''}`}
          >
            <T variant="caption" color={isToday ? 'ink' : 'inkFaint'}>{shortWeekday(d)}</T>
            <View
              style={{
                width: size,
                height: size,
                borderRadius: size / 2,
                overflow: 'hidden',
                backgroundColor: isDone ? palette.done : palette.cardAlt,
                borderWidth: isToday ? 2 : 0,
                borderColor: palette.lamp,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {photo ? (
                <Image source={{ uri: `data:image/jpeg;base64,${photo}` }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : isDone ? (
                <Icon name="checkmark" size={size * 0.46} color="card" />
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Opens the first chapter of a passage in the Bible reader. */
export function useOpenReading() {
  return (passage: Passage) => {
    router.push({ pathname: '/scripture', params: { book: passage.book, chapter: String(passage.from) } });
  };
}

/** Passages as tappable pills that open the reading. */
export function PassagePills({ passages }: { passages: readonly Passage[] }) {
  const open = useOpenReading();
  const { palette } = useTheme();
  if (passages.length === 0) return null;
  return (
    <View style={[styles.row, { flexWrap: 'wrap', gap: 6 }]}>
      {passages.map((p) => (
        <Pressable
          key={`${p.book}${p.from}${p.to}`}
          accessibilityRole="link"
          accessibilityLabel={`Read ${formatPassage(p)}`}
          onPress={() => open(p)}
          style={[styles.row, { gap: 4, backgroundColor: palette.cardAlt, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }]}
        >
          <Icon name="book" size={12} color="inkSoft" />
          <T variant="caption" color="inkSoft" style={{ fontWeight: '700' }}>{formatPassage(p)}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function ReactionPicker({ reactions, me, onPick }: {
  reactions: Readonly<Record<string, string>>;
  me: string;
  onPick: (emoji: string | null) => void;
}) {
  const { palette } = useTheme();
  const mine = reactions[me] ?? null;
  return (
    <View style={[styles.row, { gap: 6, flexWrap: 'wrap' }]}>
      {REACTIONS.map((emoji) => {
        const count = Object.values(reactions).filter((r) => r === emoji).length;
        const selected = mine === emoji;
        return (
          <Pressable
            key={emoji}
            accessibilityRole="button"
            accessibilityLabel={`${emoji} ${count}`}
            accessibilityState={{ selected }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              onPick(selected ? null : emoji);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: radius.pill,
              backgroundColor: selected ? palette.lamp : palette.cardAlt,
            }}
          >
            <T>{emoji}</T>
            {count > 0 ? <T variant="caption" color={selected ? 'onLamp' : 'inkSoft'} style={{ marginLeft: 4 }}>{count}</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function ReactionBar({ db, checkIn, groupId, me }: { db: Firestore; checkIn: CheckIn; groupId: string; me: string }) {
  return (
    <ReactionPicker
      reactions={checkIn.reactions ?? {}}
      me={me}
      onPick={(emoji) => act(() => react(db, me, groupId, checkIn.id, emoji))}
    />
  );
}

export function CheckInCard({ db, checkIn, groupId, me, today, nameOf, photoOf, showComments = true, groupName }: {
  db: Firestore;
  checkIn: CheckIn;
  groupId: string;
  me: string;
  today: DayKey;
  nameOf: (uid: string) => string;
  photoOf?: (uid: string) => string | null;
  showComments?: boolean;
  groupName?: string;
}) {
  const name = checkIn.uid === me ? 'You' : nameOf(checkIn.uid);
  const comments = checkIn.commentCount ?? 0;
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${name}'s check-in`}
        onPress={() => router.push(`/group/${groupId}/checkin/${checkIn.id}`)}
        disabled={!showComments}
      >
        <View style={[styles.row, { gap: space.md }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${name}'s profile`} onPress={() => router.push(`/person/${checkIn.uid}`)}>
            <Avatar uid={checkIn.uid} name={nameOf(checkIn.uid)} size={40} photo={photoOf?.(checkIn.uid)} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{name}</T>
            <T variant="caption" color="inkSoft">
              {relativeDay(checkIn.day, today)}{groupName ? ` · ${groupName}` : ''}
            </T>
          </View>
        </View>
        {checkIn.passages.length ? <View style={{ marginTop: space.md }}><PassagePills passages={checkIn.passages} /></View> : null}
        {checkIn.note ? <T style={{ marginTop: space.md }}>{checkIn.note}</T> : null}
        {checkIn.photos.length ? <View style={{ marginTop: space.md }}><Photos photos={checkIn.photos} /></View> : null}
      </Pressable>
      <View style={{ marginTop: space.md }}>
        <ReactionBar db={db} checkIn={checkIn} groupId={groupId} me={me} />
      </View>
      {showComments ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/group/${groupId}/checkin/${checkIn.id}`)}
          style={[styles.row, { marginTop: space.md, gap: 6 }]}
        >
          <Icon name="bubble.left" size={16} color="inkSoft" />
          <T variant="caption" color="inkSoft">
            {comments === 0 ? 'Comment' : comments === 1 ? '1 comment' : `${comments} comments`}
          </T>
        </Pressable>
      ) : null}
    </Card>
  );
}

export { Pill };
