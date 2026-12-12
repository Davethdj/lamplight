// Who did their QT on one of a group's days, in a glass sheet over the group page.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { DocumentSnapshot } from 'firebase/firestore';
import { membersByIds, membersPage, sortName } from './backend/groups.ts';
import type { Member } from './backend/types.ts';
import { parseDayKey, type DayKey } from './domain/dates.ts';
import { useReady } from './session.tsx';
import { GlassSheet } from './GlassSheet.tsx';
import { StatusOutline } from './status.tsx';
import { onGlass, space } from './theme.ts';
import { Avatar, T } from './ui.tsx';

/** A day tapped on the group page, with who read on it. */
export type PickedDay = { day: DayKey; readers: readonly string[] };

const FACE = 56;
const OUTLINE = 2.5;
const GAP = 2;
const PAGE = 60;

/**
 * The group's members, a page at a time in name order, kept while the sheet is mounted (the group
 * page remounts it when the member count changes). Readers of a day are looked up by id, so they
 * can be listed first in a group of any size.
 */
function useMembers(groupId: string) {
  const { db, loadProfiles } = useReady();
  const [known, setKnown] = useState<Record<string, Member>>({});
  const [order, setOrder] = useState<string[]>([]);
  // undefined: no page yet. null: every page is in.
  const cursor = useRef<DocumentSnapshot | null | undefined>(undefined);
  const paging = useRef<Promise<void> | null>(null);
  const looked = useRef(new Set<string>());

  const add = useCallback(
    (members: Member[]) => {
      setKnown((k) => ({ ...k, ...Object.fromEntries(members.map((m) => [m.uid, m])) }));
      loadProfiles(members.map((m) => m.uid));
    },
    [loadProfiles],
  );

  const nextPage = useCallback((): Promise<void> => {
    if (cursor.current === null) return Promise.resolve();
    if (paging.current) return paging.current;
    paging.current = membersPage(db, groupId, { size: PAGE, after: cursor.current ?? null })
      .then((page) => {
        cursor.current = page.cursor;
        add(page.members);
        setOrder((o) => [...o, ...page.members.map((m) => m.uid).filter((u) => !o.includes(u))]);
      })
      .catch(() => undefined)
      .finally(() => {
        paging.current = null;
      });
    return paging.current;
  }, [db, groupId, add]);

  /** Loads the first page and any of `readers` not seen yet. */
  const prepare = useCallback(
    async (readers: readonly string[]) => {
      const missing = readers.filter((u) => !looked.current.has(u));
      missing.forEach((u) => looked.current.add(u));
      await Promise.all([
        cursor.current === undefined ? nextPage() : Promise.resolve(),
        missing.length ? membersByIds(db, groupId, missing).then(add).catch(() => undefined) : Promise.resolve(),
      ]);
    },
    [db, groupId, nextPage, add],
  );

  return { known, order, nextPage, prepare, more: () => cursor.current !== null };
}

/** One face in the grid: a gold outline if they read that day, else a gray one, dimmed. */
function Face({ member, read, label }: { member: Member; read: boolean; label: string }) {
  const { photoOf } = useReady();
  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${read ? 'did their QT' : 'not that day'}`}
      style={{ width: '33.333%', alignItems: 'center', paddingVertical: space.sm, opacity: read ? 1 : 0.45 }}
    >
      <StatusOutline done={read} radius={FACE} width={OUTLINE} gap={GAP} gapColor={onGlass.card}>
        <Avatar uid={member.uid} name={member.name} size={FACE} photo={photoOf(member.uid)} />
      </StatusOutline>
      <T variant="caption" numberOfLines={1} style={{ marginTop: 6, maxWidth: '92%' }}>
        {label}
      </T>
    </View>
  );
}

/**
 * Who did their QT on `picked.day`, for the group page. Slides up when `picked` is set; tapping
 * outside or swiping it down slides it away, then calls `onClose`, which should clear `picked`.
 */
export function DaySheet({ groupId, total, picked, onClose }: {
  groupId: string;
  total: number;
  picked: PickedDay | null;
  onClose: () => void;
}) {
  const { me } = useReady();
  const { known, order, nextPage, prepare, more } = useMembers(groupId);
  // The day whose members are in, so a new day shows the spinner until its readers load.
  const [readyFor, setReadyFor] = useState<PickedDay | null>(null);

  useEffect(() => {
    if (!picked) return;
    let live = true;
    prepare(picked.readers).finally(() => {
      if (live) setReadyFor(picked);
    });
    return () => {
      live = false;
    };
  }, [picked, prepare]);

  const ready = picked !== null && readyFor === picked;
  const readerSet = new Set(picked?.readers ?? []);
  const byName = (a: Member, b: Member) => sortName(a.name).localeCompare(sortName(b.name));
  const read = [...readerSet].map((u) => known[u]).filter((m): m is Member => !!m).sort(byName);
  const notRead = order.filter((u) => !readerSet.has(u)).map((u) => known[u]).filter((m): m is Member => !!m);
  const done = ready ? read.length : Math.min(readerSet.size, total);
  const title = picked ? parseDayKey(picked.day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) : '';

  return (
    <GlassSheet
      openKey={picked}
      onClose={onClose}
      title={title}
      trailing={`${done} of ${total}`}
      loading={!ready}
      onEndReached={() => {
        if (more()) nextPage();
      }}
      contentStyle={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.md }}
    >
      {read.map((m) => <Face key={m.uid} member={m} read label={m.uid === me ? 'You' : m.name} />)}
      {notRead.map((m) => <Face key={m.uid} member={m} read={false} label={m.uid === me ? 'You' : m.name} />)}
    </GlassSheet>
  );
}
