// Your own settings, in users/{uid}/settings/main. Only you can read or write them.
import { deleteDoc, doc, onSnapshot, setDoc, type Firestore, type Unsubscribe } from 'firebase/firestore';
import { PINS } from '../domain/groups.ts';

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

export async function deleteSettings(db: Firestore, me: string): Promise<void> {
  await deleteDoc(settingsDoc(db, me));
}
