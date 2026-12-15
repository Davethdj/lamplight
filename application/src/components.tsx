// Pieces that more than one screen uses: a group's card, the empty groups card and the sheet to
// join or create a group, a QT's card, reading links and the reaction bar.
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import type { Firestore } from 'firebase/firestore';
import * as Haptics from 'expo-haptics';
import { countCommentsBy, react } from './backend/checkins.ts';
import type { MyGroup } from './backend/groups.ts';
import { REACTIONS, type CheckIn } from './backend/types.ts';
import { relativeDay, type DayKey } from './domain/dates.ts';
import { groupStreak } from './domain/groups.ts';
import { formatPassage, type Passage } from './domain/passages.ts';
import { countsByDay, type ReadersByDay } from './backend/days.ts';
import { act } from './act.ts';
import { GroupAvatar, GroupProgressBar, Streak } from './progress.tsx';
import { useReady } from './session.tsx';
import { BottomSheet, useAfterClose } from './sheets.tsx';
import { palette, radius, sizes, space } from './theme.ts';
import { Avatar, Button, Card, Icon, Photos, T, styles } from './ui.tsx';

/** "12 of 40 done today", or "Everyone's done today", for VoiceOver. */
export function readersLine(readers: number, count: number | null): string {
  if (count === null) return readers === 1 ? '1 done today' : `${readers} done today`;
  if (count > 0 && readers >= count) return 'Everyone’s done today';
  return `${readers} of ${count} done today`;
}

/** The sheet to join a group with a code or create one. Render `sheet`; call `open` to show it. */
export function useAddGroupSheet(): { open: () => void; sheet: React.ReactNode } {
  const [shown, setShown] = useState(false);
  const { after, onDismiss } = useAfterClose();
  const go = (path: '/join' | '/new-group') => {
    after(() => router.push(path));
    setShown(false);
  };
  const sheet = (
    <BottomSheet openKey={shown || null} onClose={() => setShown(false)} onDismiss={onDismiss} title="Add a group" contentStyle={{ paddingHorizontal: space.xl, gap: space.sm }}>
      <Button label="Join a group" icon="person.2.badge.plus" onPress={() => go('/join')} />
      <Button label="Create a group" icon="plus" kind="secondary" onPress={() => go('/new-group')} />
    </BottomSheet>
  );
  return { open: () => setShown(true), sheet };
}

/** Stands in for your groups while you have none: a dashed outline that opens the add sheet. */
export function EmptyGroupsCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add or join a group"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { borderStyle: 'dashed', borderWidth: 1.5, borderColor: palette.statusGray, paddingVertical: space.xl },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.row, { justifyContent: 'center', gap: space.sm }]}>
        <Icon name="plus" size={18} color="accent" />
        <T variant="bodyStrong" color="textSecondary">Add or join a group</T>
      </View>
    </Pressable>
  );
}

/**
 * A group, the same on Main and People: its picture and leaf streak on the left, its name and
 * how much of the group is done today on the right. Opens the group.
 */
export function GroupCard({ group, days, count, today, read, onPress, trailing }: {
  group: MyGroup;
  days: ReadersByDay;
  count: number | null;
  today: DayKey;
  /** Whether you've done your QT today, which outlines the bar in gold. */
  read: boolean;
  /** Instead of opening the group. */
  onPress?: () => void;
  /** At the far right, such as a pin button. */
  trailing?: React.ReactNode;
}) {
  const readers = (days[today] ?? []).length;
  const total = count ?? Math.max(1, readers);
  const streak = groupStreak(countsByDay(days), total, today);
  return (
    <Card
      onPress={onPress ?? (() => router.push(`/group/${group.id}`))}
      accessibilityLabel={`Open ${group.name}. ${streak}-day group streak. ${readersLine(readers, count)}`}
      style={{ marginTop: space.sm, paddingVertical: space.md }}
    >
      <GroupRow group={group} streak={streak} share={readers / total} read={read} trailing={trailing} />
    </Card>
  );
}

/** A group's picture and streak, then its name over its progress bar. */
export function GroupRow({ group, streak, share, read, trailing }: {
  group: MyGroup;
  streak: number;
  share: number;
  read: boolean;
  trailing?: React.ReactNode;
}) {
  return (
    <View style={[styles.row, { gap: space.md }]}>
      <View style={{ alignItems: 'center', gap: space.xs, width: sizes.touch + space.sm }}>
        <GroupAvatar id={group.id} name={group.name} photo={group.photo} size={sizes.touch} />
        <Streak count={streak} size="sm" label="for the group" />
      </View>
      <View style={{ flex: 1, gap: space.sm }}>
        <T variant="bodyStrong" numberOfLines={1}>{group.name}</T>
        <GroupProgressBar share={share} mine={read} />
      </View>
      {trailing}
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
  if (passages.length === 0) return null;
  return (
    <View style={[styles.row, { flexWrap: 'wrap', gap: 6 }]}>
      {passages.map((p) => (
        <Pressable
          key={`${p.book}${p.from}${p.to}`}
          accessibilityRole="link"
          accessibilityLabel={`Read ${formatPassage(p)}`}
          onPress={() => open(p)}
          style={({ pressed }) => [styles.row, { gap: space.xs, backgroundColor: palette.track, borderRadius: radius.round, paddingHorizontal: space.md, paddingVertical: space.xs }, pressed && styles.pressed]}
        >
          <Icon name="book" size={12} color="accent" />
          <T variant="captionStrong">{formatPassage(p)}</T>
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
              minHeight: 34,
              paddingHorizontal: space.md,
              borderRadius: radius.round,
              backgroundColor: selected ? palette.accent : palette.track,
            }}
          >
            <T>{emoji}</T>
            {count > 0 ? <T variant="caption" color={selected ? 'onAccent' : 'textSecondary'} style={{ marginLeft: 4 }}>{count}</T> : null}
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

export function CheckInCard({ db, checkIn, groupId, me, today, nameOf, photoOf, showComments = true, groupName, flat }: {
  db: Firestore;
  checkIn: CheckIn;
  groupId: string;
  me: string;
  today: DayKey;
  nameOf: (uid: string) => string;
  photoOf?: (uid: string) => string | null;
  showComments?: boolean;
  groupName?: string;
  /** Inside another card: no card of its own, a line above instead. */
  flat?: boolean;
}) {
  const name = checkIn.uid === me ? 'You' : nameOf(checkIn.uid);
  const Frame = flat ? FlatFrame : Card;
  return (
    <Frame>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${name}'s quiet time`}
        onPress={() => router.push(`/group/${groupId}/checkin/${checkIn.id}`)}
        disabled={!showComments}
      >
        <View style={[styles.row, { gap: space.md }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${name}'s profile`} onPress={() => router.push(`/person/${checkIn.uid}`)}>
            <Avatar uid={checkIn.uid} name={nameOf(checkIn.uid)} size={40} photo={photoOf?.(checkIn.uid)} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{name}</T>
            <T variant="caption" color="textSecondary">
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
      {showComments ? <CommentLink db={db} checkIn={checkIn} groupId={groupId} /> : null}
    </Frame>
  );
}

/** Comments by blocked people on each quiet time, keyed by group, quiet time, comment count and who's blocked. */
const blockedComments = new Map<string, number>();

/**
 * "3 comments" under a quiet time. Comments by people you blocked aren't counted, as the quiet
 * time's page doesn't show them; until the server has counted those, it says "Comments".
 */
function CommentLink({ db, checkIn, groupId }: { db: Firestore; checkIn: CheckIn; groupId: string }) {
  const { blocked } = useReady();
  const total = checkIn.commentCount ?? 0;
  const blockedIds = [...blocked].sort().join(',');
  const needsCount = total > 0 && blockedIds !== '';
  const key = `${groupId}/${checkIn.id}/${total}/${blockedIds}`;
  const [, setCounted] = useState<string | null>(null);
  useEffect(() => {
    if (!needsCount || blockedComments.has(key)) return;
    let live = true;
    countCommentsBy(db, groupId, checkIn.id, blockedIds.split(','))
      .then((n) => {
        blockedComments.set(key, n);
        if (live) setCounted(key);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [db, groupId, checkIn.id, key, needsCount, blockedIds]);
  const hidden = needsCount ? blockedComments.get(key) : 0;
  const comments = hidden === undefined ? null : Math.max(0, total - hidden);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/group/${groupId}/checkin/${checkIn.id}`)}
      style={[styles.row, { marginTop: space.md, gap: 6 }]}
    >
      <Icon name="bubble.left" size={16} color="textSecondary" />
      <T variant="caption" color="textSecondary">
        {comments === null ? 'Comments' : comments === 0 ? 'Comment' : comments === 1 ? '1 comment' : `${comments} comments`}
      </T>
    </Pressable>
  );
}

function FlatFrame({ children }: { children: React.ReactNode }) {
  return <View style={{ paddingVertical: space.lg, borderTopWidth: 1, borderTopColor: palette.border }}>{children}</View>;
}

