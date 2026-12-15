import { collection, deleteDoc, doc, getDocs, query, Timestamp, where, writeBatch, type Firestore } from 'firebase/firestore';
import { clearPhotosPostedBefore, deleteComment, deletePhotos, myComments, removeGroupCopy } from './checkins.ts';
import { getMyGroups, leaveGroup } from './groups.ts';
import { myMessages } from './messages.ts';
import { clearMyNudges } from './nudges.ts';
import { myPrayers } from './prayers.ts';
import { getProfile } from './profiles.ts';
import { deleteSettings } from './settings.ts';

/**
 * Deletes everything of yours: your photos, in any group, your check-ins (yours and the group
 * copies, with your reader marks), your comments, chat messages and prayer requests, your place
 * in each group, your nudges, friendships, settings, friend code, username and profile. The
 * sign-in account itself, and the photos kept on the phone, are deleted by the caller afterwards.
 */
export async function deleteMyData(db: Firestore, me: string): Promise<void> {
  try {
    await clearPhotosPostedBefore(db, me, Timestamp.fromMillis(Date.UTC(9999, 0)));
  } catch (failure) {
    // That query needs the photosPostedAt index. Until it's deployed, the photos are deleted below
    // with each check-in instead, which only misses ones left in groups you already left.
    if ((failure as { code?: string }).code !== 'failed-precondition') throw failure;
  }
  for (const c of await myComments(db, me)) {
    await deleteComment(db, c.groupId, c.checkInId, c.id).catch(() => undefined);
  }
  const groups = await getMyGroups(db, me);
  for (const g of groups) {
    const mine = await getDocs(query(collection(db, 'groups', g.id, 'checkins'), where('uid', '==', me)));
    for (const d of mine.docs) await removeGroupCopy(db, me, g.id, String(d.data().day));
    for (const m of (await myMessages(db, me, g.id)).docs) await deleteDoc(m.ref);
    for (const p of (await myPrayers(db, me, g.id)).docs) await deleteDoc(p.ref);
    await leaveGroup(db, me, g);
  }
  const own = await getDocs(collection(db, 'users', me, 'checkins'));
  // Up to LIMITS.photos photos and the check-in itself: well under a batch's 500 writes.
  for (let i = 0; i < own.docs.length; i += 100) {
    const batch = writeBatch(db);
    own.docs.slice(i, i + 100).forEach((d) => {
      deletePhotos(batch, d.ref, d.data());
      batch.delete(d.ref);
    });
    await batch.commit();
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
