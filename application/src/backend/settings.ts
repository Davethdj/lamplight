// Your own settings and totals, in users/{uid}/settings: main holds your pinned groups, stats your
// lifetime reading. Only you can read or write them.
import { deleteDoc, doc, getDoc, onSnapshot, setDoc, type Firestore, type Unsubscribe } from 'firebase/firestore';
import type { DayKey } from '../domain/dates.ts';
import { PINS } from '../domain/groups.ts';
import type { Passage } from '../domain/passages.ts';
import { chaptersOf, decodeChapters, encodeChapters, longestRun } from '../domain/reading.ts';

function settingsDoc(db: Firestore, me: string) {
  return doc(db, 'users', me, 'settings', 'main');
}

/** The groups you pinned to Main, live; null until you've pinned or unpinned one. */
export function watchPinnedGroups(db: Firestore, me: string, onChange: (pinned: string[] | null) => void): Unsubscribe {
  return onSnapshot(
    settingsDoc(db, me),
    (snap) => {
      const pinned: unknown = snap.data()?.pinnedGroups;
      onChange(Array.isArray(pinned) ? pinned.filter((id): id is string => typeof id === 'string') : null);
    },
    () => onChange(null),
  );
}

export async function setPinnedGroups(db: Firestore, me: string, pinned: readonly string[]): Promise<void> {
  await setDoc(settingsDoc(db, me), { pinnedGroups: pinned.slice(0, PINS) }, { merge: true });
}

/** Deletes both of your settings documents: pins and lifetime reading. */
export async function deleteSettings(db: Firestore, me: string): Promise<void> {
  await Promise.all([deleteDoc(settingsDoc(db, me)), deleteDoc(statsDoc(db, me))]);
}

/** Your lifetime reading, kept in settings/stats so only you see it. */
export type MyStats = { chapters: Set<number>; longestStreak: number };

function statsDoc(db: Firestore, me: string) {
  return doc(db, 'users', me, 'settings', 'stats');
}

/** Your lifetime reading, live; null until it's first counted. */
export function watchMyStats(db: Firestore, me: string, onChange: (stats: MyStats | null) => void): Unsubscribe {
  return onSnapshot(
    statsDoc(db, me),
    (snap) => {
      const data = snap.data();
      if (!data) return onChange(null);
      onChange({
        chapters: decodeChapters(typeof data.chapters === 'string' ? data.chapters : ''),
        longestStreak: typeof data.longestStreak === 'number' ? data.longestStreak : 0,
      });
    },
    () => onChange(null),
  );
}

/**
 * Adds `checkIns` to your lifetime reading: their chapters join the ones already counted, and the
 * longest streak becomes the longest run among them if that's longer.
 */
export async function addToMyStats(db: Firestore, me: string, checkIns: readonly { day: DayKey; passages: readonly Passage[] }[], currentStreak: number): Promise<void> {
  const ref = statsDoc(db, me);
  const stored = (await getDoc(ref)).data();
  const chapters = decodeChapters(typeof stored?.chapters === 'string' ? stored.chapters : '');
  for (const c of checkIns) for (const ch of chaptersOf(c.passages)) chapters.add(ch);
  const longest = Math.max(typeof stored?.longestStreak === 'number' ? stored.longestStreak : 0, longestRun(checkIns.map((c) => c.day)), currentStreak);
  await setDoc(ref, { chapters: encodeChapters(chapters), longestStreak: longest });
}
