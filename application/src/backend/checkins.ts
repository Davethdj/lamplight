// A check-in is one person's reading for one day. Your own copy lives in users/{uid}/checkins
// (friends see it); each group you share it with gets a copy in groups/{gid}/checkins, plus a
// mark in groups/{gid}/days/{day}.readers, written in the same batch. The day documents are how
// a group of any size knows who read without loading every check-in.
import {
  collection,
  collectionGroup,
  deleteField,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentSnapshot,
  type Firestore,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';
import { addDays, type DayKey } from '../domain/dates.ts';
import { groupCheckInId } from '../domain/groups.ts';
import type { Passage } from '../domain/passages.ts';
import { streakFromDays, type Streak } from '../domain/streaks.ts';
import { addToMyStats } from './settings.ts';
import { AppError, LIMITS, refuseBlockedLanguage, type CheckIn, type CheckInInput, type Comment, type Group } from './types.ts';

function readPassages(data: Record<string, unknown>): Passage[] {
  if (Array.isArray(data.passages)) return data.passages as Passage[];
  // Check-ins from the first build stored a single passage.
  if (data.passage && typeof data.passage === 'object') return [data.passage as Passage];
  return [];
}

function readPhotos(data: Record<string, unknown>): string[] {
  if (Array.isArray(data.photos)) return data.photos.filter((p): p is string => typeof p === 'string');
  // Check-ins before multiple photos stored one.
  return typeof data.photo === 'string' ? [data.photo] : [];
}

export function toCheckIn(id: string, data: Record<string, unknown>): CheckIn {
  return {
    id,
    uid: String(data.uid ?? ''),
    day: String(data.day ?? ''),
    passages: readPassages(data),
    note: typeof data.note === 'string' ? data.note : null,
    photos: readPhotos(data),
    createdAt: (data.createdAt as CheckIn['createdAt']) ?? null,
    groupId: typeof data.groupId === 'string' ? data.groupId : undefined,
    reactions: (data.reactions as Record<string, string>) ?? {},
    commentCount: typeof data.commentCount === 'number' ? data.commentCount : 0,
  };
}

export function cleanCheckIn(input: CheckInInput): CheckInInput {
  const note = input.note?.trim() ? input.note.trim().slice(0, LIMITS.note) : null;
  if (input.photos.length > LIMITS.photos) throw new AppError(`A quiet time holds up to ${LIMITS.photos} photos.`);
  if (input.photos.some((p) => p.length > LIMITS.photo)) throw new AppError('That photo is too large. Try another.');
  const passages = input.passages.slice(0, LIMITS.passages);
  if (passages.length === 0 && !note && input.photos.length === 0) throw new AppError('Add a photo, a passage or a note to check in.');
  refuseBlockedLanguage(note);
  return { day: input.day, passages, note, photos: input.photos };
}

function dayRef(db: Firestore, groupId: string, day: DayKey) {
  return doc(db, 'groups', groupId, 'days', day);
}

function markRead(batch: WriteBatch, db: Firestore, me: string, groupId: string, day: DayKey) {
  batch.set(dayRef(db, groupId, day), { readers: { [me]: true } }, { merge: true });
}

function unmarkRead(batch: WriteBatch, db: Firestore, me: string, groupId: string, day: DayKey) {
  batch.set(dayRef(db, groupId, day), { readers: { [me]: deleteField() } }, { merge: true });
}

/**
 * Checks you in for a day (today, or yesterday if you forgot): your own record plus a copy and
 * a reader mark in each group. Then recomputes your streak.
 */
export async function checkIn(db: Firestore, me: string, raw: CheckInInput, groupIds: readonly string[]): Promise<Streak> {
  const input = cleanCheckIn(raw);
  const fields = { passages: input.passages, note: input.note, photos: input.photos };
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', me, 'checkins', input.day), { uid: me, day: input.day, ...fields, createdAt: serverTimestamp() });
  for (const gid of groupIds) {
    const ref = doc(db, 'groups', gid, 'checkins', groupCheckInId(me, input.day));
    const existing = await getDoc(ref);
    if (existing.exists()) {
      // `photo` held the one photo before check-ins took several.
      batch.update(ref, { ...fields, photo: deleteField() });
    } else {
      batch.set(ref, {
        uid: me,
        day: input.day,
        ...fields,
        createdAt: serverTimestamp(),
        groupId: gid,
        reactions: {},
        commentCount: 0,
      });
      markRead(batch, db, me, gid, input.day);
    }
  }
  await batch.commit();
  return refreshMyStreak(db, me, input.day);
}

/** Recomputes your stored streak from your last 400 days of check-ins, and adds them to your lifetime reading. */
export async function refreshMyStreak(db: Firestore, me: string, today: DayKey): Promise<Streak> {
  const snap = await getDocs(
    query(collection(db, 'users', me, 'checkins'), where('day', '>=', addDays(today, -400)), orderBy('day', 'desc')),
  );
  const days = snap.docs.map((d) => String(d.data().day));
  const latest = days[0] ?? null;
  const count = latest ? streakFromDays(days, latest) : 0;
  const streak: Streak = latest ? { count, lastDay: latest } : { count: 0, lastDay: null };
  await updateDoc(doc(db, 'users', me), { streak });
  // The same days count toward your lifetime reading and longest streak.
  const read = snap.docs.map((d) => ({ day: String(d.data().day), passages: (d.data().passages ?? []) as Passage[] }));
  await addToMyStats(db, me, read, count).catch(() => undefined);
  return streak;
}

/** Deletes a group copy and its comments, and takes your reader mark off that day. */
async function removeGroupCopy(db: Firestore, me: string, groupId: string, day: DayKey): Promise<void> {
  const ref = doc(db, 'groups', groupId, 'checkins', groupCheckInId(me, day));
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const comments = await getDocs(collection(ref, 'comments'));
  for (let i = 0; i < comments.docs.length; i += 400) {
    const b = writeBatch(db);
    for (const c of comments.docs.slice(i, i + 400)) b.delete(c.ref);
    await b.commit();
  }
  const batch = writeBatch(db);
  batch.delete(ref);
  unmarkRead(batch, db, me, groupId, day);
  await batch.commit();
}

/** Takes back a check-in for a day, everywhere it was shared. */
export async function undoCheckIn(db: Firestore, me: string, day: DayKey, groupIds: readonly string[]): Promise<Streak> {
  for (const gid of groupIds) await removeGroupCopy(db, me, gid, day);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', me, 'checkins', day));
  await batch.commit();
  return refreshMyStreak(db, me, day);
}

/** Copies a day's check-in into a group you just joined, so the group sees you read. */
export async function shareCheckInWithGroup(db: Firestore, me: string, day: DayKey, groupId: string): Promise<boolean> {
  const mine = await getDoc(doc(db, 'users', me, 'checkins', day));
  if (!mine.exists()) return false;
  const c = toCheckIn(mine.id, mine.data());
  const ref = doc(db, 'groups', groupId, 'checkins', groupCheckInId(me, day));
  if ((await getDoc(ref)).exists()) return false;
  const batch = writeBatch(db);
  batch.set(ref, {
    uid: me,
    day,
    passages: c.passages,
    note: c.note,
    photos: c.photos,
    createdAt: serverTimestamp(),
    groupId,
    reactions: {},
    commentCount: 0,
  });
  markRead(batch, db, me, groupId, day);
  await batch.commit();
  return true;
}

/** The groups in `groupIds` that already hold your check-in for `day`. */
export async function groupsWithCheckIn(db: Firestore, me: string, day: DayKey, groupIds: readonly string[]): Promise<string[]> {
  const found = await Promise.all(groupIds.map(async (gid) => ((await getDoc(doc(db, 'groups', gid, 'checkins', groupCheckInId(me, day)))).exists() ? gid : null)));
  return found.filter((gid): gid is string => gid !== null);
}

/** How many days you have checked in, ever. One aggregate read, without loading the check-ins. */
export async function countMyCheckIns(db: Firestore, me: string): Promise<number> {
  const snap = await getCountFromServer(collection(db, 'users', me, 'checkins'));
  return snap.data().count;
}

export async function getMyCheckIn(db: Firestore, me: string, day: DayKey): Promise<CheckIn | null> {
  const snap = await getDoc(doc(db, 'users', me, 'checkins', day));
  return snap.exists() ? toCheckIn(snap.id, snap.data()) : null;
}

/**
 * Each friend's check-in for `day`, or null where they haven't checked in. One read per friend,
 * so callers pass a bounded list.
 */
export async function friendsCheckInsOn(db: Firestore, friendIds: readonly string[], day: DayKey): Promise<Record<string, CheckIn | null>> {
  const found = await Promise.all(
    friendIds.map(async (uid) => {
      const snap = await getDoc(doc(db, 'users', uid, 'checkins', day));
      return [uid, snap.exists() ? toCheckIn(snap.id, snap.data()) : null] as const;
    }),
  );
  return Object.fromEntries(found);
}

/** Someone's check-ins from `from` to `to`, both days included, newest first. You or a friend. */
export async function checkInsBetween(db: Firestore, uid: string, from: DayKey, to: DayKey): Promise<CheckIn[]> {
  const snap = await getDocs(
    query(collection(db, 'users', uid, 'checkins'), where('day', '>=', from), where('day', '<=', to), orderBy('day', 'desc')),
  );
  return snap.docs.map((d) => toCheckIn(d.id, d.data()));
}

export type HistoryCursor = QueryDocumentSnapshot<DocumentData>;

/** Read history in small batches, including days with multiple group check-ins. */
export async function checkInHistory(
  db: Firestore,
  me: string,
  groupId: string | undefined,
  cursor: HistoryCursor | null,
): Promise<{ items: CheckIn[]; next: HistoryCursor | null }> {
  const pageSize = 20;
  const source = groupId
    ? collection(db, 'groups', groupId, 'checkins')
    : collection(db, 'users', me, 'checkins');
  const ordered = query(source, orderBy('day', 'desc'));
  const page = await getDocs(cursor ? query(ordered, startAfter(cursor), limit(pageSize + 1)) : query(ordered, limit(pageSize + 1)));
  const docs = page.docs.slice(0, pageSize);
  return {
    items: docs.map((d) => toCheckIn(d.id, d.data())),
    next: page.size > pageSize ? docs[pageSize - 1] : null,
  };
}

/** Your own check-in days from `from` on, newest first. */
export function watchMyCheckIns(
  db: Firestore,
  me: string,
  from: DayKey,
  onChange: (items: CheckIn[]) => void,
  onError?: (e: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'users', me, 'checkins'), where('day', '>=', from), orderBy('day', 'desc')),
    (snap) => onChange(snap.docs.map((d) => toCheckIn(d.id, d.data()))),
    onError,
  );
}

/** The newest check-ins in a group. Large groups load more with groupCheckInsPage. */
export function watchGroupFeed(
  db: Firestore,
  groupId: string,
  onChange: (items: CheckIn[], last: DocumentSnapshot | null) => void,
  onError?: (e: Error) => void,
  size = 30,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'groups', groupId, 'checkins'), orderBy('createdAt', 'desc'), limit(size)),
    (snap) =>
      onChange(
        snap.docs.map((d) => toCheckIn(d.id, d.data())),
        snap.docs[snap.docs.length - 1] ?? null,
      ),
    onError,
  );
}

/** The newest check-ins in a group, read once, for the Activity tab. */
export async function recentGroupCheckIns(db: Firestore, groupId: string, count = 30): Promise<CheckIn[]> {
  const snap = await getDocs(
    query(collection(db, 'groups', groupId, 'checkins'), orderBy('createdAt', 'desc'), limit(count)),
  );
  return snap.docs.map((d) => toCheckIn(d.id, d.data()));
}

export async function groupCheckInsPage(
  db: Firestore,
  groupId: string,
  after: DocumentSnapshot,
  size = 30,
): Promise<{ items: CheckIn[]; last: DocumentSnapshot | null }> {
  const snap = await getDocs(
    query(collection(db, 'groups', groupId, 'checkins'), orderBy('createdAt', 'desc'), startAfter(after), limit(size)),
  );
  return { items: snap.docs.map((d) => toCheckIn(d.id, d.data())), last: snap.docs[snap.docs.length - 1] ?? null };
}

export async function getGroupCheckIn(db: Firestore, groupId: string, checkInId: string): Promise<CheckIn | null> {
  const snap = await getDoc(doc(db, 'groups', groupId, 'checkins', checkInId));
  return snap.exists() ? toCheckIn(snap.id, snap.data()) : null;
}

export function watchGroupCheckIn(
  db: Firestore,
  groupId: string,
  checkInId: string,
  onChange: (item: CheckIn | null) => void,
): Unsubscribe {
  return onSnapshot(doc(db, 'groups', groupId, 'checkins', checkInId), (snap) =>
    onChange(snap.exists() ? toCheckIn(snap.id, snap.data()) : null),
  );
}

export async function recentFriendCheckIns(db: Firestore, friendId: string, count = 10): Promise<CheckIn[]> {
  const snap = await getDocs(query(collection(db, 'users', friendId, 'checkins'), orderBy('day', 'desc'), limit(count)));
  return snap.docs.map((d) => toCheckIn(d.id, d.data()));
}

/** Sets your reaction on a group check-in, or clears it with null. */
export async function react(db: Firestore, me: string, groupId: string, checkInId: string, emoji: string | null) {
  await updateDoc(doc(db, 'groups', groupId, 'checkins', checkInId), {
    [`reactions.${me}`]: emoji ?? deleteField(),
  });
}

export async function addComment(db: Firestore, me: string, groupId: string, checkInId: string, raw: string, replyTo?: string) {
  const text = raw.trim().slice(0, LIMITS.comment);
  if (!text) return;
  refuseBlockedLanguage(text);
  const parent = doc(db, 'groups', groupId, 'checkins', checkInId);
  const batch = writeBatch(db);
  batch.set(doc(collection(parent, 'comments')), {
    uid: me, text, createdAt: serverTimestamp(), ...(replyTo ? { replyTo } : {}),
  });
  batch.update(parent, { commentCount: increment(1) });
  await batch.commit();
}

export async function deleteComment(db: Firestore, groupId: string, checkInId: string, commentId: string) {
  const parent = doc(db, 'groups', groupId, 'checkins', checkInId);
  const batch = writeBatch(db);
  batch.delete(doc(parent, 'comments', commentId));
  batch.update(parent, { commentCount: increment(-1) });
  await batch.commit();
}

/**
 * How many comments on a quiet time these people wrote, counted on the server without reading
 * the comments: one count per 30 people. The feed takes them off `commentCount` for people you
 * blocked.
 */
export async function countCommentsBy(db: Firestore, groupId: string, checkInId: string, uids: readonly string[]): Promise<number> {
  const comments = collection(db, 'groups', groupId, 'checkins', checkInId, 'comments');
  let total = 0;
  for (let i = 0; i < uids.length; i += 30) {
    const snap = await getCountFromServer(query(comments, where('uid', 'in', uids.slice(i, i + 30))));
    total += snap.data().count;
  }
  return total;
}

/** Every comment you wrote, anywhere, as group, check-in and comment ids. */
export async function myComments(db: Firestore, me: string): Promise<{ groupId: string; checkInId: string; id: string }[]> {
  const snap = await getDocs(query(collectionGroup(db, 'comments'), where('uid', '==', me)));
  return snap.docs
    .map((d) => d.ref.path.split('/'))
    .filter((p) => p.length === 6 && p[0] === 'groups' && p[2] === 'checkins')
    .map((p) => ({ groupId: p[1], checkInId: p[3], id: p[5] }));
}

export function watchComments(
  db: Firestore,
  groupId: string,
  checkInId: string,
  onChange: (items: Comment[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'groups', groupId, 'checkins', checkInId, 'comments'), orderBy('createdAt', 'asc')),
    (snap) =>
      onChange(
        snap.docs.map((d) => ({
          id: d.id,
          uid: String(d.data().uid),
          text: String(d.data().text),
          createdAt: d.data().createdAt ?? null,
          replyTo: typeof d.data().replyTo === 'string' ? d.data().replyTo : undefined,
        })),
      ),
  );
}

export { removeGroupCopy };
export type { Group };
