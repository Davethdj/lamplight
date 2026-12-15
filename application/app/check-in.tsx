import { useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { act, confirm, messageFor } from '../src/act.ts';
import { LIMITS } from '../src/backend/types.ts';
import { addDays, type DayKey } from '../src/domain/dates.ts';
import { makePassage, type Passage } from '../src/domain/passages.ts';
import { PassageEditor, suggestedReading } from '../src/PassagePicker.tsx';
import { choosePhoto } from '../src/photo.ts';
import { dataUri } from '../src/phonePhotos.ts';
import { logQuietTime, PHOTO_NOTICE, photosToEdit, takeBackQuietTime, type EditPhoto } from '../src/quietTime.ts';
import { useReady } from '../src/session.tsx';
import { palette, space } from '../src/theme.ts';
import { Button, Card, Field, GlassFill, Icon, Photo, Screen, SectionTitle, Segmented, T, styles } from '../src/ui.tsx';

/** The remove button on a photo. */
const REMOVE = 24;

export default function CheckInScreen() {
  const { db, me, today, myCheckIns, groups } = useReady();
  const { plan: planGroup, readingBook, readingChapter } = useLocalSearchParams<{
    plan?: string;
    readingBook?: string;
    readingChapter?: string;
  }>();
  const yesterday = addDays(today, -1);
  const [day, setDay] = useState<DayKey>(today);
  const existing = myCheckIns.find((c) => c.day === day) ?? null;
  // Opened from the Bible reader with the chapter just read.
  const fromReader = readingBook && readingChapter && /^\d{1,3}$/.test(readingChapter)
    ? makePassage(readingBook, Number(readingChapter))
    : null;

  const suggestion = suggestedReading(groups, myCheckIns, day, planGroup);

  const [passages, setPassages] = useState<Passage[]>(() => {
    if (!fromReader) return existing?.passages ?? suggestion;
    const kept = existing?.passages ?? [];
    const already = kept.some((p) => p.book === fromReader.book && p.from <= fromReader.from && fromReader.from <= p.to);
    return already ? kept : [...kept, fromReader].slice(0, LIMITS.passages);
  });
  const [note, setNote] = useState(existing?.note ?? '');
  const [photos, setPhotos] = useState<EditPhoto[]>([]);
  // The day whose photos are loaded: until then, saving would drop them.
  const [photosOf, setPhotosOf] = useState<{ day: DayKey; error?: string } | null>(null);
  const [share, setShare] = useState<string[]>(groups.map((g) => g.id));
  const [busy, setBusy] = useState<string | null>(null);

  const switchDay = (next: DayKey) => {
    setDay(next);
    const found = myCheckIns.find((c) => c.day === next) ?? null;
    setPassages(found?.passages ?? (next === today ? suggestion : []));
    setNote(found?.note ?? '');
  };

  // A day's photos come from this phone, or the server while they're shared.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    photosToEdit(db, me, myCheckIns.find((c) => c.day === day) ?? null).then(
      (found) => {
        if (!live) return;
        setPhotos(found);
        setPhotosOf({ day });
      },
      (e) => {
        if (live) setPhotosOf({ day, error: messageFor(e) });
      },
    );
    return () => {
      live = false;
    };
    // Loaded once per day shown, so edits in progress aren't replaced.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, me, day, attempt]);
  const photosReady = photosOf?.day === day && !photosOf.error;

  const save = () =>
    act(async () => {
      await logQuietTime(db, me, { day, passages, note: note.trim() || null, photos }, share);
      router.back();
    }, (b) => setBusy(b ? 'save' : null));

  const addPhoto = (source: 'camera' | 'library') =>
    act(async () => {
      const p = await choosePhoto(source);
      if (p) setPhotos((list) => [...list, { uri: dataUri(p) }].slice(0, LIMITS.photos));
    }, (b) => setBusy(b ? 'photo' : null));

  const undo = () =>
    confirm(`Take back ${day === today ? 'today’s' : 'yesterday’s'} quiet time?`, 'It comes off your groups and your streak is counted again.', 'Take back', () =>
      act(async () => {
        await takeBackQuietTime(db, me, day, groups.map((g) => g.id));
        router.back();
      }, (b) => setBusy(b ? 'undo' : null)),
    );

  return (
    <Screen padTop={false}>
      <Segmented
        value={day}
        options={[
          { value: today, label: 'Today' },
          { value: yesterday, label: 'Yesterday' },
        ]}
        onChange={switchDay}
      />
      {day === yesterday && !existing ? (
        <T variant="caption" color="textSecondary" style={{ marginTop: space.sm }}>Forgot to check in yesterday? Add it here and your streak counts it.</T>
      ) : null}

      <PassageEditor passages={passages} onChange={setPassages} suggested={suggestion[0] ?? null} />

      <Field
        label="A thought to share (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="What stood out to you?"
        multiline
        maxLength={LIMITS.note}
        style={{ minHeight: 110, textAlignVertical: 'top' }}
      />

      <SectionTitle>{`Photos (optional, up to ${LIMITS.photos})`}</SectionTitle>
      <T variant="caption" color="textSecondary" style={{ marginBottom: space.sm }}>{PHOTO_NOTICE}</T>
      {photosOf?.error ? (
        <View style={[styles.row, { gap: space.sm }]}>
          <T color="textSecondary" style={{ flex: 1 }}>Couldn’t load this quiet time’s photos.</T>
          <Button
            label="Try again"
            kind="quiet"
            onPress={() => {
              setPhotosOf(null);
              setAttempt((n) => n + 1);
            }}
          />
        </View>
      ) : null}
      {photosReady && photos.length ? (
        <View style={[styles.row, { gap: space.xs, alignItems: 'flex-start' }]}>
          {photos.map((p, i) => (
            <View key={`${i}-${p.slot ?? 'new'}-${p.uri.length}`} style={{ flex: 1 }}>
              <Photo uri={p.uri} height={photos.length === 1 ? 220 : 150} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${i + 1}`}
                hitSlop={8}
                onPress={() => setPhotos((list) => list.filter((_, j) => j !== i))}
                style={{ position: 'absolute', top: space.xs, right: space.xs, borderRadius: REMOVE / 2, width: REMOVE, height: REMOVE, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
              >
                <GlassFill corner={REMOVE / 2} dark interactive tint={palette.scrim} fallback={palette.scrim} />
                <Icon name="xmark" size={12} color="surface" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {photosReady && photos.length < LIMITS.photos ? (
        <View style={[styles.row, { gap: space.sm, marginTop: photos.length ? space.sm : 0 }]}>
          <Button label="Camera" icon="camera" kind="secondary" busy={busy === 'photo'} onPress={() => addPhoto('camera')} style={{ flex: 1 }} />
          <Button label="Library" icon="photo" kind="secondary" busy={busy === 'photo'} onPress={() => addPhoto('library')} style={{ flex: 1 }} />
        </View>
      ) : null}

      {groups.length > 0 ? (
        <>
          <SectionTitle>Share with</SectionTitle>
          <Card>
            {groups.map((g) => (
              <View key={g.id} style={[styles.row, { justifyContent: 'space-between', paddingVertical: space.xs }]}>
                <T style={{ flex: 1 }} numberOfLines={1}>{g.name}</T>
                <Switch
                  value={share.includes(g.id)}
                  onValueChange={(on) => setShare((s) => (on ? [...s, g.id] : s.filter((x) => x !== g.id)))}
                  trackColor={{ true: palette.accent }}
                  accessibilityLabel={`Share with ${g.name}`}
                />
              </View>
            ))}
            <T variant="caption" color="iconInactive" style={{ marginTop: space.sm }}>Friends see every quiet time on your profile.</T>
          </Card>
        </>
      ) : null}

      <Button label={existing ? 'Save changes' : 'Log'} icon="checkmark" busy={busy === 'save'} disabled={!photosReady} onPress={save} style={{ marginTop: space.xl }} />
      {existing ? <Button label={`Take back ${day === today ? 'today’s' : 'yesterday’s'} quiet time`} kind="danger" busy={busy === 'undo'} onPress={undo} style={{ marginTop: space.sm }} /> : null}
    </Screen>
  );
}
