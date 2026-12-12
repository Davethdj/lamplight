// Log QT, after the camera: the photos so far, then the passage and a note, then Log.
import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { act, confirm } from '../src/act.ts';
import { checkIn, getMyCheckIn, groupsWithCheckIn } from '../src/backend/checkins.ts';
import { LIMITS, type CheckIn } from '../src/backend/types.ts';
import { logDraft, takeAnotherPhoto, type LogDraft } from '../src/capture.ts';
import type { Passage } from '../src/domain/passages.ts';
import { PassageEditor, suggestedReading } from '../src/PassagePicker.tsx';
import { useReady } from '../src/session.tsx';
import { radius, space } from '../src/theme.ts';
import { Button, Field, Icon, Photo, Screen, styles } from '../src/ui.tsx';

const THUMB = 64;

/** The photos taken so far. Tapping one deletes it. */
function Thumbnails({ photos, onDelete }: { photos: readonly string[]; onDelete: (index: number) => void }) {
  return (
    <View style={[styles.row, { gap: space.sm, marginTop: space.md }]}>
      {photos.map((p, i) => (
        <Pressable key={`${i}-${p.length}`} accessibilityRole="button" accessibilityLabel={`Delete photo ${i + 1}`} onPress={() => onDelete(i)}>
          <Image source={{ uri: `data:image/jpeg;base64,${p}` }} style={{ width: THUMB, height: THUMB, borderRadius: radius.sm }} />
          <View style={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 10, padding: 4 }}>
            <Icon name="xmark" size={10} color="card" />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export default function LogQtScreen() {
  const [start] = useState(logDraft);
  useEffect(() => {
    // Nothing to log, for example after the app reloaded on this screen.
    if (!start) router.back();
  }, [start]);
  return start ? <LogQt start={start} /> : null;
}

function LogQt({ start }: { start: LogDraft }) {
  const { db, me, groups, myCheckIns } = useReady();
  const existing: CheckIn | null = start.existing;
  // Adding to today's entry leaves room only for the photos it doesn't have yet.
  const room = start.mode === 'add' && existing ? LIMITS.photos - existing.photos.length : LIMITS.photos;
  const [step, setStep] = useState<'photos' | 'details'>('photos');
  const [photos, setPhotos] = useState<string[]>([start.photo]);
  const [passages, setPassages] = useState<Passage[]>(existing?.passages ?? []);
  const [note, setNote] = useState(existing?.note ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const suggestion = suggestedReading(groups, myCheckIns, start.day)[0] ?? null;

  const takePhoto = async () => {
    const p = await takeAnotherPhoto();
    if (p) setPhotos((list) => [...list, p].slice(0, room));
  };

  const close = () => {
    if (photos.length === 0) return router.back();
    confirm('Discard this QT?', 'Nothing has been logged yet.', 'Discard', () => router.back());
  };

  const log = () =>
    act(async () => {
      const groupIds = groups.map((g) => g.id);
      // Read the entry fresh: it may have changed since the camera opened.
      const latest = await getMyCheckIn(db, me, start.day);
      const kept = start.mode === 'add' ? (latest?.photos ?? []) : [];
      const shareWith = latest ? await groupsWithCheckIn(db, me, start.day, groupIds) : groupIds;
      await checkIn(
        db,
        me,
        { day: start.day, passages, note: note.trim() || null, photos: [...kept, ...photos].slice(0, LIMITS.photos) },
        shareWith,
      );
      router.back();
    }, (b) => setBusy(b ? 'log' : null));

  const header = (
    <Stack.Screen
      options={{
        headerLeft: () =>
          step === 'photos' ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={close}>
              <Icon name="xmark" size={20} color="lampText" />
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel="Back to photos" hitSlop={10} onPress={() => setStep('photos')}>
              <Icon name="chevron.left" size={20} color="lampText" />
            </Pressable>
          ),
      }}
    />
  );

  if (step === 'details') {
    return (
      <Screen padTop={false}>
        {header}
        <PassageEditor passages={passages} onChange={setPassages} suggested={suggestion} />
        <Field
          value={note}
          onChangeText={setNote}
          placeholder="What stood out to you?"
          multiline
          maxLength={LIMITS.note}
          style={{ minHeight: 90, textAlignVertical: 'top', marginTop: space.md }}
        />
        <Button label="Log" icon="checkmark" busy={busy === 'log'} onPress={log} style={{ marginTop: space.xl }} />
      </Screen>
    );
  }

  return (
    <Screen padTop={false}>
      {header}
      {photos.length ? (
        <>
          <View style={{ marginTop: space.md }}>
            <Photo base64={photos[photos.length - 1]} height={360} />
          </View>
          <Thumbnails photos={photos} onDelete={(i) => setPhotos((list) => list.filter((_, j) => j !== i))} />
          <View style={[styles.row, { gap: space.sm, marginTop: space.xl }]}>
            {photos.length < room ? (
              <Button label="Take another" icon="camera" kind="secondary" onPress={takePhoto} style={{ flex: 1 }} />
            ) : null}
            <Button label="Next" onPress={() => setStep('details')} style={{ flex: 1 }} />
          </View>
        </>
      ) : (
        <Button label="Take a photo" icon="camera" onPress={takePhoto} style={{ marginTop: space.xl }} />
      )}
    </Screen>
  );
}
