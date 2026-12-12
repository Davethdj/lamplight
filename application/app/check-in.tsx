import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { act, confirm } from '../src/act.ts';
import { checkIn, undoCheckIn } from '../src/backend/checkins.ts';
import { LIMITS } from '../src/backend/types.ts';
import { addDays, type DayKey } from '../src/domain/dates.ts';
import { addPassage, formatPassage, makePassage, nextPassage, type Passage } from '../src/domain/passages.ts';
import { PassagePicker } from '../src/PassagePicker.tsx';
import { planStatus } from '../src/domain/plans.ts';
import { choosePhoto } from '../src/photo.ts';
import { useReady } from '../src/session.tsx';
import { space } from '../src/theme.ts';
import { Button, Card, Field, Icon, Photo, Screen, SectionTitle, Segmented, T, styles, useTheme } from '../src/ui.tsx';

export default function CheckInScreen() {
  const { db, me, today, myCheckIns, groups } = useReady();
  const { plan: planGroup, readingBook, readingChapter } = useLocalSearchParams<{
    plan?: string;
    readingBook?: string;
    readingChapter?: string;
  }>();
  const { palette } = useTheme();
  const yesterday = addDays(today, -1);
  const [day, setDay] = useState<DayKey>(today);
  const existing = myCheckIns.find((c) => c.day === day) ?? null;
  // Opened from the Bible reader with the chapter just read.
  const fromReader = readingBook && readingChapter && /^\d{1,3}$/.test(readingChapter)
    ? makePassage(readingBook, Number(readingChapter))
    : null;

  const planned = groups.find((g) => g.id === planGroup)?.plan ?? groups.find((g) => g.plan)?.plan ?? null;
  const planReading = planned ? planStatus(planned, day) : null;
  const lastPassages = myCheckIns.find((c) => c.day < day && c.passages.length)?.passages ?? [];
  const suggestion: Passage[] =
    planReading?.kind === 'active'
      ? planReading.reading
      : lastPassages.length
        ? [nextPassage(lastPassages[lastPassages.length - 1])]
        : [{ book: 'John', from: 1, to: 1 }];

  const [passages, setPassages] = useState<Passage[]>(() => {
    if (!fromReader) return existing?.passages ?? suggestion;
    const kept = existing?.passages ?? [];
    const already = kept.some((p) => p.book === fromReader.book && p.from <= fromReader.from && fromReader.from <= p.to);
    return already ? kept : [...kept, fromReader].slice(0, LIMITS.passages);
  });
  const [picking, setPicking] = useState(false);
  const [note, setNote] = useState(existing?.note ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.photos ?? []);
  const [share, setShare] = useState<string[]>(groups.map((g) => g.id));
  const [busy, setBusy] = useState<string | null>(null);

  const switchDay = (next: DayKey) => {
    setDay(next);
    const found = myCheckIns.find((c) => c.day === next) ?? null;
    setPassages(found?.passages ?? (next === today ? suggestion : []));
    setNote(found?.note ?? '');
    setPhotos(found?.photos ?? []);
  };

  // The picker outlines the chapter after your last one, or today's suggestion.
  const last = passages[passages.length - 1];
  const nextUp = last ? nextPassage(last) : (suggestion[0] ?? null);
  const addPicked = (p: Passage) => {
    setPassages((list) => addPassage(list, p, LIMITS.passages));
    setPicking(false);
  };

  const save = () =>
    act(async () => {
      await checkIn(db, me, { day, passages, note: note.trim() || null, photos }, share);
      router.back();
    }, (b) => setBusy(b ? 'save' : null));

  const addPhoto = (source: 'camera' | 'library') =>
    act(async () => {
      const p = await choosePhoto(source);
      if (p) setPhotos((list) => [...list, p].slice(0, LIMITS.photos));
    }, (b) => setBusy(b ? 'photo' : null));

  const undo = () =>
    confirm(`Take back ${day === today ? 'today’s' : 'yesterday’s'} check-in?`, 'It comes off your groups and your streak is counted again.', 'Take back', () =>
      act(async () => {
        await undoCheckIn(db, me, day, groups.map((g) => g.id));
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
        <T variant="caption" color="inkSoft" style={{ marginTop: space.sm }}>Forgot to check in yesterday? Add it here and your streak counts it.</T>
      ) : null}

      <Card>
        <T variant="bodyStrong">What did you read?</T>
        {passages.map((p, i) => (
          <View key={`${p.book}${p.from}${i}`} style={[styles.row, { justifyContent: 'space-between', paddingVertical: space.sm }]}>
            <T variant="heading" color="lampText">{formatPassage(p)}</T>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${formatPassage(p)}`} hitSlop={10} onPress={() => setPassages((list) => list.filter((_, j) => j !== i))}>
              <Icon name="xmark.circle.fill" size={22} color="inkFaint" />
            </Pressable>
          </View>
        ))}
        {passages.length === 0 ? (
          <T color="inkSoft" style={{ marginTop: space.sm }}>Your check-in counts with or without a passage.</T>
        ) : null}
        {passages.length < LIMITS.passages ? (
          <Button
            label={passages.length ? 'Add another passage' : 'Add a passage'}
            icon="plus"
            kind="quiet"
            onPress={() => setPicking(true)}
            style={{ marginTop: space.sm, alignSelf: 'flex-start', paddingHorizontal: 0 }}
          />
        ) : null}
      </Card>
      <PassagePicker visible={picking} suggested={nextUp} onPick={addPicked} onClose={() => setPicking(false)} />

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
      {photos.length ? (
        <View style={[styles.row, { gap: space.xs, alignItems: 'flex-start' }]}>
          {photos.map((p, i) => (
            <View key={`${i}-${p.length}`} style={{ flex: 1 }}>
              <Photo base64={p} height={photos.length === 1 ? 220 : 150} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${i + 1}`}
                hitSlop={8}
                onPress={() => setPhotos((list) => list.filter((_, j) => j !== i))}
                style={{ position: 'absolute', top: space.xs, right: space.xs, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 14, padding: 6 }}
              >
                <Icon name="xmark" size={12} color="card" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {photos.length < LIMITS.photos ? (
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
                  trackColor={{ true: palette.lamp }}
                  accessibilityLabel={`Share with ${g.name}`}
                />
              </View>
            ))}
            <T variant="caption" color="inkFaint" style={{ marginTop: space.sm }}>Friends see every check-in on your profile.</T>
          </Card>
        </>
      ) : null}

      <Button label={existing ? 'Save changes' : 'Check in'} icon="checkmark" busy={busy === 'save'} onPress={save} style={{ marginTop: space.xl }} />
      {existing ? <Button label={`Take back ${day === today ? 'today’s' : 'yesterday’s'} check-in`} kind="danger" busy={busy === 'undo'} onPress={undo} style={{ marginTop: space.sm }} /> : null}
    </Screen>
  );
}
