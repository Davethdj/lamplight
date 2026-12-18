// Small square thumbnails of your quiet-time photos, for the centers of your done days' rings.
// Each is made once, from the day's first photo, and kept in the cache folder. They're made one
// at a time, off the drawing, so rings and calendars never wait for them.
import { useEffect, useState } from 'react';
import { PixelRatio } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { Firestore } from 'firebase/firestore';
import { getCheckInPhotos } from './backend/checkins.ts';
import { LIMITS, type CheckIn } from './backend/types.ts';
import { phonePhotos } from './phonePhotos.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

function folder(uid: string): Directory {
  return new Directory(Paths.cache, 'ring-photos', uid);
}

/** Where a day's first photo comes from, and a name that changes when the photo does. */
async function sourceOf(db: Firestore, c: CheckIn): Promise<{ uri: string; name: string } | null> {
  const onPhone = c.photoCount > 0 ? phonePhotos(c.uid, c.day)[0] : undefined;
  if (onPhone) return { uri: onPhone, name: onPhone.slice(onPhone.lastIndexOf('/') + 1).replace(/\.jpg$/, '') };
  const posted = c.photosPostedAt?.toMillis();
  if (c.photoCount > 0 && posted && Date.now() - posted < LIMITS.photoDays * DAY_MS) {
    const [first] = await getCheckInPhotos(db, c);
    if (first) return writeTemp(c, `server-${posted}`, first);
  }
  if (c.inlinePhotos[0]) return writeTemp(c, 'inline', c.inlinePhotos[0]);
  return null;
}

function writeTemp(c: CheckIn, name: string, base64: string): { uri: string; name: string } {
  const dir = folder(c.uid);
  dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, `${c.day}-${name}-source.jpg`);
  file.create({ overwrite: true });
  file.write(base64, { encoding: 'base64' });
  return { uri: file.uri, name };
}

/** Makes a centered square JPEG, `px` on a side, from the photo at `uri`. */
async function makeThumbnail(uri: string, px: number, out: File): Promise<void> {
  const full = await ImageManipulator.manipulate(uri, { maxWidth: px * 4, maxHeight: px * 4 }).renderAsync();
  const scale = px / Math.min(full.width, full.height);
  const width = Math.max(px, Math.round(full.width * scale));
  const height = Math.max(px, Math.round(full.height * scale));
  const square = await ImageManipulator.manipulate(full)
    .resize({ width, height })
    .crop({ originX: Math.floor((width - px) / 2), originY: Math.floor((height - px) / 2), width: px, height: px })
    .renderAsync();
  const saved = await square.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  new File(saved.uri).move(out);
}

const made = new Map<string, Promise<string | null>>();
let queue: Promise<unknown> = Promise.resolve();

function thumbnail(db: Firestore, c: CheckIn, px: number): Promise<string | null> {
  const key = `${c.uid}/${c.day}/${c.photoCount}/${c.photosPostedAt?.toMillis() ?? ''}/${px}`;
  const known = made.get(key);
  if (known) return known;
  const job = queue.then(async () => {
    const source = await sourceOf(db, c);
    if (!source) return null;
    const out = new File(folder(c.uid), `${c.day}-${source.name}-${px}.jpg`);
    if (!out.exists) {
      folder(c.uid).create({ intermediates: true, idempotent: true });
      await makeThumbnail(source.uri, px, out);
    }
    return out.uri;
  }).catch(() => {
    made.delete(key);
    return null;
  });
  queue = job;
  made.set(key, job);
  return job;
}

/**
 * The thumbnail for a done day's ring, `diameter` points across, made at the screen's density.
 * Null while it's being made, and for days without a photo.
 */
export function useRingPhoto(db: Firestore | null, checkIn: CheckIn | null | undefined, diameter: number): string | null {
  const [uri, setUri] = useState<{ key: string; uri: string | null } | null>(null);
  const px = Math.ceil(diameter * Math.max(2, PixelRatio.get()));
  const wanted = db && checkIn && (checkIn.photoCount > 0 || checkIn.inlinePhotos.length > 0) ? checkIn : null;
  const key = wanted ? `${wanted.uid}/${wanted.day}/${wanted.photoCount}/${wanted.photosPostedAt?.toMillis() ?? ''}/${px}` : '';
  useEffect(() => {
    if (!wanted || !db) return;
    let live = true;
    void thumbnail(db, wanted, px).then((found) => {
      if (live) setUri({ key, uri: found });
    });
    return () => {
      live = false;
    };
    // `key` names everything about `wanted` that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key, px]);
  return uri?.key === key ? uri.uri : null;
}
