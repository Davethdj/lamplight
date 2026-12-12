// Pieces that more than one screen uses: a group's card, a check-in card, the week strip,
// reading links and the reaction bar.
import { Alert, Image, Pressable, View } from 'react-native';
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
import { COMPLETE_RING, StatusOutline } from './status.tsx';
import { radius, space } from './theme.ts';
import { Avatar, Card, Icon, Photos, Pill, T, styles, useTheme } from './ui.tsx';

export function StreakBadge({ count, label }: { count: number; label?: string }) {
  return (
    <View style={[styles.row, { gap: 4 }]} accessibilityLabel={`${count} day streak${label ? ` ${label}` : ''}`}>
      <Icon name="leaf.fill" size={16} color={count > 0 ? 'done' : 'inkFaint'} />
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
 * How much of a group has read today, as a bar with no number. Its outline is yours: gray until
 * you have done your QT today, then shimmering gold.
 */
/** How tall the share bar stands on Main, and the ring StatusOutline draws around it. */
const GLANCE_BAR = 72;
const BAR_RING = 2 + 1.5;
/** The picture on a group's card in a list. */
const CARD_FACE = 48;

/** Join a group with a code, or create one. */
export function chooseAddGroup() {
  Alert.alert('Add a group', undefined, [
    { text: 'Join a group', onPress: () => router.push('/join') },
    { text: 'Create a group', onPress: () => router.push('/new-group') },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

/**
 * Stands in for your groups while you have none: a dashed outline the size of a group's card,
 * on Main (`glance`) or in a list, that offers to join or create one.
 */
export function AddGroupCard({ glance }: { glance?: boolean }) {
  const { palette } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add or join a group"
      onPress={chooseAddGroup}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: 'transparent',
          borderStyle: 'dashed',
          borderWidth: 1,
          // Mist at 30%.
          borderColor: `${palette.mist}4D`,
          opacity: pressed ? 0.6 : 1,
        },
        glance ? { padding: space.md } : null,
      ]}
    >
      <View style={[styles.row, { justifyContent: 'center', gap: space.sm, minHeight: glance ? GLANCE_BAR + 2 * BAR_RING : CARD_FACE }]}>
        <Icon name="plus" size={18} color="peacock" />
        <T variant="bodyStrong" color="inkSoft">Add or join a group</T>
      </View>
    </Pressable>
  );
}

export function ShareBar({ share, read, height }: {
  share: number;
  read: boolean;
  /** Stands the bar up at this height, filling from the bottom. Otherwise it lies flat across its space. */
  height?: number;
}) {
  const { palette } = useTheme();
  const fill = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%` as const;
  return (
    <StatusOutline done={read} radius={7} gap={1.5} gapColor={palette.card} style={height ? undefined : { alignSelf: 'stretch' }}>
      <View style={[{ backgroundColor: palette.cardAlt, borderRadius: 4, overflow: 'hidden' }, height ? { width: 8, height, justifyContent: 'flex-end' } : { height: 8 }]}>
        {/* The share that read, in the same green as a day's pie. */}
        <View style={[{ backgroundColor: palette.complete, borderRadius: 4 }, height ? { height: fill } : { width: fill, height: '100%' }]} />
      </View>
    </StatusOutline>
  );
}

/**
 * A group in a list: its picture and name, who read today, the group streak and how much of the
 * group has read today. Opens the group.
 */
export function GroupCard({ group, days, count, today, read, nameOf, photoOf }: {
  group: MyGroup;
  days: ReadersByDay;
  count: number | null;
  today: DayKey;
  /** Whether you have done your QT today, which outlines the bar in gold. */
  read: boolean;
  nameOf: (uid: string) => string;
  photoOf: (uid: string) => string | null;
}) {
  const readers = days[today] ?? [];
  const total = count ?? Math.max(1, readers.length);
  const streak = groupStreak(countsByDay(days), total, today);
  return (
    <Card onPress={() => router.push(`/group/${group.id}`)} accessibilityLabel={`Open ${group.name}. ${readersLine(readers.length, count)}`}>
      <View style={[styles.row, { gap: space.md }]}>
        <Avatar uid={group.id} name={group.name} size={CARD_FACE} photo={group.photo} />
        <View style={{ flex: 1, gap: 6 }}>
          <T variant="bodyStrong" numberOfLines={1}>{group.name}</T>
          {readers.length > 0 ? <AvatarRow uids={readers} nameOf={nameOf} photoOf={photoOf} size={22} max={6} done /> : null}
        </View>
        <View style={{ width: 64, alignItems: 'flex-end', gap: space.sm }}>
          <StreakBadge count={streak} label="for the group" />
          <ShareBar share={readers.length / total} read={read} />
        </View>
      </View>
    </Card>
  );
}

/**
 * A group at a glance on Main: its picture over its streak, and a bar of how much of the group
 * has read today. Opens the group.
 */
export function GroupGlance({ group, days, count, today, read }: {
  group: MyGroup;
  days: ReadersByDay;
  count: number | null;
  today: DayKey;
  /** Whether you have done your QT today, which outlines the bar in gold. */
  read: boolean;
}) {
  const readers = (days[today] ?? []).length;
  const total = count ?? Math.max(1, readers);
  const streak = groupStreak(countsByDay(days), total, today);
  return (
    <Card
      onPress={() => router.push(`/group/${group.id}`)}
      accessibilityLabel={`Open ${group.name}. ${streak}-day group streak. ${readersLine(readers, count)}`}
      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md }}
    >
      <View style={{ flex: 1, gap: space.sm }}>
        <Avatar uid={group.id} name={group.name} size={40} photo={group.photo} />
        <StreakBadge count={streak} />
      </View>
      <ShareBar share={readers / total} read={read} height={GLANCE_BAR} />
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
                // A completed day matches a full pie; the rest, its track (Mist at 6%).
                backgroundColor: isDone ? palette.complete : `${palette.mist}0F`,
                borderWidth: isToday || isDone ? COMPLETE_RING : 0,
                borderColor: palette.lamp,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {photo ? (
                <Image source={{ uri: `data:image/jpeg;base64,${photo}` }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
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
