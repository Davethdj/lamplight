import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  startAfter,
  Timestamp,
  where,
  writeBatch,
  type Firestore,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { clearPhotosPostedBefore, deleteComment, deletePhotos, myComments, removeGroupCopy } from './checkins.ts';
import { deleteReadingWeeks, getMyGroups, leaveGroup, myJoinRequests, nextOwner } from './groups.ts';
import { allMyMessages, myMessages } from './messages.ts';
import { clearMyNudges } from './nudges.ts';
import { allMyPrayers, myPrayers } from './prayers.ts';
import { getProfile } from './profiles.ts';
import { deleteSettings } from './settings.ts';

/** Whether a query failed because the index it needs isn't deployed yet. */
function needsIndex(failure: unknown): boolean {
  return (failure as { code?: string }).code === 'failed-precondition';
}

/**
 * Hands `each` every document `q` finds, `size` at a time, so a long history never loads at once.
 * Returns false, having found nothing, when the query's index isn't deployed yet.
 */
async function eachPage(q: Query, size: number, each: (docs: QueryDocumentSnapshot[]) => Promise<void>): Promise<boolean> {
  let after: QueryDocumentSnapshot | null = null;
  for (;;) {
    let page: QuerySnapshot;
    try {
      page = await getDocs(after ? query(q, startAfter(after), limit(size)) : query(q, limit(size)));
    } catch (failure) {
      if (after === null && needsIndex(failure)) return false;
      throw failure;
    }
    if (!page.empty) await each(page.docs);
    if (page.size < size) return true;
    after = page.docs[page.docs.length - 1];
  }
}

/** Deletes `docs`, up to 400 to a write. */
async function deleteAll(db: Firestore, docs: readonly QueryDocumentSnapshot[]): Promise<void> {
  for (let i = 0; i < docs.length; i += 400) {
    const batch = writeBatch(db);
    docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

/**
 * Deletes every comment you wrote, in any group. In a group you're in, the check-in's comment
 * count follows. In one you left, only members move the count, so it stays one too high.
 */
async function deleteMyComments(db: Firestore, me: string, inGroup: ReadonlySet<string>): Promise<void> {
  for (const c of await myComments(db, me)) {
    const checkIn = doc(db, 'groups', c.groupId, 'checkins', c.checkInId);
    if (inGroup.has(c.groupId) && (await getDoc(checkIn)).exists()) await deleteComment(db, c.groupId, c.checkInId, c.id);
    else await deleteDoc(doc(checkIn, 'comments', c.id));
  }
}

/**
 * Deletes every check-in of yours with its photos: your own, and each group copy with your mark
 * on its day, in any group. In a group you're in, the comments on a copy go with it. In one you
 * left, others' comments stay, since only members can read them.
 */
async function deleteMyCheckIns(db: Firestore, me: string, inGroup: ReadonlySet<string>): Promise<void> {
  const everywhere = query(collectionGroup(db, 'checkins'), where('uid', '==', me));
  // Up to LIMITS.photos photos and the check-in itself, 100 at a time: under a batch's 500 writes.
  const found = await eachPage(everywhere, 100, async (docs) => {
    const own = writeBatch(db);
    for (const d of docs) {
      const [root, groupId] = d.ref.path.split('/');
      const day = String(d.data().day);
      if (root === 'users') {
        deletePhotos(own, d.ref, d.data());
        own.delete(d.ref);
      } else if (inGroup.has(groupId)) {
        await removeGroupCopy(db, me, groupId, day);
      } else {
        const batch = writeBatch(db);
        deletePhotos(batch, d.ref, d.data());
        batch.delete(d.ref);
        batch.set(doc(db, 'groups', groupId, 'days', day), { readers: { [me]: deleteField() } }, { merge: true });
        await batch.commit();
      }
    }
    await own.commit();
  });
  if (found) return;

  // Until that index is deployed: photos in any group, with the index that clears them after
  // their 7 days, then the check-ins in the groups you're in and your own.
  try {
    await clearPhotosPostedBefore(db, me, Timestamp.fromMillis(Date.UTC(9999, 0)));
  } catch (failure) {
    if (!needsIndex(failure)) throw failure;
  }
  for (const groupId of inGroup) {
    const mine = await getDocs(query(collection(db, 'groups', groupId, 'checkins'), where('uid', '==', me)));
    for (const d of mine.docs) await removeGroupCopy(db, me, groupId, String(d.data().day));
  }
  const own = await getDocs(collection(db, 'users', me, 'checkins'));
  for (let i = 0; i < own.docs.length; i += 100) {
    const batch = writeBatch(db);
    own.docs.slice(i, i + 100).forEach((d) => {
      deletePhotos(batch, d.ref, d.data());
      batch.delete(d.ref);
    });
    await batch.commit();
  }
}

/**
 * Deletes everything of yours: your check-ins with their photos (yours and the group copies, with
 * your reader marks), comments, chat messages, prayer requests and join requests, in every group,
 * including ones you left or were removed from; your place in each group; the nudges you sent and
 * got; your friendships, settings, friend code, username and profile. The sign-in account itself,
 * and the photos kept on the phone, are deleted by the caller afterwards.
 *
 * Posts in groups you're no longer in are found with collection-group queries on your uid. Until
 * their indexes are deployed, it deletes what it finds in the groups you're in instead.
 */
export async function deleteMyData(db: Firestore, me: string): Promise<void> {
  const groups = await getMyGroups(db, me);
  const inGroup = new Set(groups.map((g) => g.id));
  await deleteMyComments(db, me, inGroup);
  await deleteMyCheckIns(db, me, inGroup);
  // A message can hold a 400 KB photo, so they're read a few at a time.
  if (!(await eachPage(allMyMessages(db, me), 20, (docs) => deleteAll(db, docs)))) {
    for (const groupId of inGroup) await deleteAll(db, (await myMessages(db, me, groupId)).docs);
  }
  if (!(await eachPage(allMyPrayers(db, me), 100, (docs) => deleteAll(db, docs)))) {
    for (const groupId of inGroup) await deleteAll(db, (await myPrayers(db, me, groupId)).docs);
  }
  // Join requests and the nudges you sent can only be found through their indexes.
  await eachPage(myJoinRequests(db, me), 100, (docs) => deleteAll(db, docs));
  await eachPage(query(collectionGroup(db, 'nudges'), where('from', '==', me)), 100, (docs) => deleteAll(db, docs));
  for (const g of groups) {
    // The last member leaving deletes the group. Its reading goals go first, while you're its admin.
    if (g.ownerId === me && !(await nextOwner(db, g.id, me))) await deleteReadingWeeks(db, g.id);
    await leaveGroup(db, me, g);
  }
  await clearMyNudges(db, me);
  await deleteSettings(db, me);
  const friendships = await getDocs(query(collection(db, 'friendships'), where('members', 'array-contains', me)));
  for (const d of friendships.docs) await deleteDoc(d.ref);
  const profile = await getProfile(db, me);
  if (profile?.friendCode) await deleteDoc(doc(db, 'friendCodes', profile.friendCode));
  if (profile?.username) await deleteDoc(doc(db, 'usernames', profile.username));
  await deleteDoc(doc(db, 'users', me));
}
