// Logging, editing and taking back your own quiet time: the check-in on the server, and its
// photos kept on your phone as well, since others see them for LIMITS.photoDays only.
import type { Firestore } from 'firebase/firestore';
import { checkIn, getCheckInPhotos, photosShared, undoCheckIn } from './backend/checkins.ts';
import type { CheckIn } from './backend/types.ts';
import type { DayKey } from './domain/dates.ts';
import type { Passage } from './domain/passages.ts';
import type { Streak } from './domain/streaks.ts';
import { base64Of, dataUri, keepOnPhone, phonePhotos, removeFromPhone } from './phonePhotos.ts';

/** Shown where photos are added. */
export const PHOTO_NOTICE =
  'Friends and groups see photos for 7 days. After that they’re only on this iPhone, for you: in its backups, not on your other devices, and lost if you delete the app without a backup.';

/** A photo on the Log screens: where it shows from, and its slot if the quiet time already has it. */
export type EditPhoto = { uri: string; slot?: number };

/** How many photos a quiet time has, in photo documents or, from older builds, inside it. */
export function photoTotal(c: CheckIn | null): number {
  return c ? c.photoCount || c.inlinePhotos.length : 0;
}

/**
 * Your quiet time's photos, to edit: from this phone, else from the server while others can
 * still see them, else those stored inside a check-in from an older build.
 */
export async function photosToEdit(db: Firestore, me: string, c: CheckIn | null): Promise<EditPhoto[]> {
  if (!c) return [];
  const onPhone = c.photoCount > 0 ? phonePhotos(me, c.day) : [];
  if (onPhone.length > 0 && (onPhone.length === c.photoCount || !photosShared(c))) {
    return onPhone.slice(0, c.photoCount).map((uri, slot) => ({ uri, slot }));
  }
  if (photosShared(c)) {
    const found = await getCheckInPhotos(db, c);
    return found.flatMap((base64, slot) => (base64 ? [{ uri: dataUri(base64), slot }] : []));
  }
  return c.inlinePhotos.map((base64) => ({ uri: dataUri(base64) }));
}

/** Logs or edits your quiet time for a day, shares it with `groupIds`, and keeps its photos on this phone. */
export async function logQuietTime(
  db: Firestore,
  me: string,
  entry: { day: DayKey; passages: Passage[]; note: string | null; photos: readonly EditPhoto[] },
  groupIds: readonly string[],
): Promise<Streak> {
  const photos = await Promise.all(
    entry.photos.map(async (p) => ({ base64: await base64Of(p.uri), ...(p.slot === undefined ? {} : { slot: p.slot }) })),
  );
  const streak = await checkIn(db, me, { ...entry, photos }, groupIds);
  // The quiet time is saved by now; a phone that can't store the files only misses your copy.
  await keepOnPhone(me, entry.day, photos.map((p) => p.base64)).catch(() => undefined);
  return streak;
}

/** Takes back your quiet time for a day everywhere, its photos on this phone too. */
export async function takeBackQuietTime(db: Firestore, me: string, day: DayKey, groupIds: readonly string[]): Promise<Streak> {
  const streak = await undoCheckIn(db, me, day, groupIds);
  removeFromPhone(me, day);
  return streak;
}
