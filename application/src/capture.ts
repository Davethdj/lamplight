// The Log QT button in the tab bar: opens the in-app camera, then the Log QT screen with the photo.
import { Alert } from 'react-native';
import { router } from 'expo-router';
import type { Firestore } from 'firebase/firestore';
import { getMyCheckIn } from './backend/checkins.ts';
import { LIMITS, type CheckIn } from './backend/types.ts';
import type { DayKey } from './domain/dates.ts';

type Choice = 'add' | 'replace' | 'cancel';

/** What the Log QT screen starts from. */
export type LogDraft = {
  day: DayKey;
  /** new: no QT that day yet. add: the new photos join that day's. replace: they take the place of that day's. */
  mode: 'new' | 'add' | 'replace';
  /** That day's QT when the camera opened, for its passages, note and photos. */
  existing: CheckIn | null;
  /** The photo just taken. */
  photo: string;
};

// Photos are too large for route params, so the draft waits here for the screen to read it.
let draft: LogDraft | null = null;

/** The draft the Log QT screen opens with, or null when it was opened some other way. */
export function logDraft(): LogDraft | null {
  return draft;
}

function askAddOrReplace(photoCount: number): Promise<Choice> {
  const full = photoCount >= LIMITS.photos;
  return new Promise((resolve) => {
    Alert.alert(
      'You already logged a QT today',
      full
        ? `Today’s entry has ${LIMITS.photos} photos, the most it holds. You can replace them with this one.`
        : 'Add this photo to today’s entry, or replace its photos with this one.',
      [
        ...(full ? [] : [{ text: 'Add to today’s entry', onPress: () => resolve('add') }]),
        { text: 'Replace today’s entry', style: 'destructive' as const, onPress: () => resolve('replace') },
        { text: 'Cancel', style: 'cancel' as const, onPress: () => resolve('cancel') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancel') },
    );
  });
}

function confirmReplace(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      'Replace today’s photos?',
      'When you log, today’s photos are replaced with the new ones. Your passages and note stay. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Replace', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** The Log QT button: opens the in-app camera straight away. */
export function useLogQt(): () => void {
  return () => router.push('/camera');
}

/**
 * After the camera's first photo: with a QT already saved that day, asks whether to add the photo,
 * replace its photos, or drop it. Returns the draft for Log QT, or null when the photo was dropped.
 */
export async function draftFor(db: Firestore, me: string, day: DayKey, photo: string): Promise<LogDraft | null> {
  // Read the day's entry fresh: it may have changed while the camera was open.
  const existing = await getMyCheckIn(db, me, day);
  let mode: LogDraft['mode'] = 'new';
  if (existing) {
    const choice = await askAddOrReplace(existing.photos.length);
    if (choice === 'cancel') return null;
    if (choice === 'replace' && !(await confirmReplace())) return null;
    mode = choice;
  }
  draft = { day, mode, existing, photo };
  return draft;
}

// "Take another" on Log QT waits here for the camera's next photo.
let pending: ((photo: string | null) => void) | null = null;

/** Opens the camera for one more photo. Resolves with it, or null when the camera closes without one. */
export function takeAnotherPhoto(): Promise<string | null> {
  pending?.(null);
  return new Promise((resolve) => {
    pending = resolve;
    router.push('/camera?more=1');
  });
}

/** Hands the camera's photo (or null) to the Log QT screen that asked for it. */
export function deliverPhoto(photo: string | null) {
  const resolve = pending;
  pending = null;
  resolve?.(photo);
}
