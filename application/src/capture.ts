// The Log QT button in the tab bar: take a photo and save it to today's QT.
import { useRef } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { act } from './act.ts';
import { checkIn, getMyCheckIn, groupsWithCheckIn } from './backend/checkins.ts';
import { LIMITS } from './backend/types.ts';
import { choosePhoto } from './photo.ts';
import { useReady } from './session.tsx';

type Choice = 'add' | 'replace' | 'cancel';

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
      'Today’s photos are replaced with this one. Your passages and note stay. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Replace', style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/**
 * Opens the camera. With no QT today, saves a new one holding the photo (shared with all your
 * groups, so it counts for your streak and theirs) and opens it to add what you read. With a QT
 * already saved, asks whether to add the photo, replace its photos, or drop the new photo.
 */
export function useLogQt(): () => void {
  const { db, me, today, groups } = useReady();
  const busy = useRef(false);
  return () => {
    if (busy.current) return;
    busy.current = true;
    void act(async () => {
      const photo = await choosePhoto('camera');
      if (!photo) return;
      // Read today's entry fresh: it may have changed while the camera was open.
      const existing = await getMyCheckIn(db, me, today);
      const groupIds = groups.map((g) => g.id);
      if (!existing) {
        await checkIn(db, me, { day: today, passages: [], note: null, photos: [photo] }, groupIds);
        router.push('/check-in');
        return;
      }
      const choice = await askAddOrReplace(existing.photos.length);
      if (choice === 'cancel') return;
      if (choice === 'replace' && !(await confirmReplace())) return;
      const photos = choice === 'add' ? [...existing.photos, photo] : [photo];
      const sharedWith = await groupsWithCheckIn(db, me, today, groupIds);
      await checkIn(db, me, { day: today, passages: existing.passages, note: existing.note, photos }, sharedWith);
    }).finally(() => {
      busy.current = false;
    });
  };
}
