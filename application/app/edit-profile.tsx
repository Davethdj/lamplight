// Edit profile: your photo, name, username, profile color and favorite verse. Done saves them.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { act } from '../src/act.ts';
import { renameProfile, setProfileDetails, setProfilePhoto, setUsername } from '../src/backend/profiles.ts';
import { LIMITS } from '../src/backend/types.ts';
import { USERNAME_MAX, normalizeUsername, usernameProblem } from '../src/domain/usernames.ts';
import { pickAvatar } from '../src/photo.ts';
import { useReady } from '../src/session.tsx';
import { palette, profileColors, radius, sizes, space } from '../src/theme.ts';
import { Avatar, Button, Field, Icon, Screen, T, TextButton, defaultProfileColor, styles } from '../src/ui.tsx';

const SWATCH = 36;

/** Five colors for your initials when you have no photo. */
function Swatches({ value, onChange }: { value: number | null; onChange: (index: number) => void }) {
  return (
    <View style={[styles.row, { gap: space.md, marginTop: space.sm }]} accessibilityRole="radiogroup">
      {profileColors.map((color, i) => (
        <Pressable
          key={color}
          accessibilityRole="radio"
          accessibilityLabel={`Color ${i + 1}`}
          accessibilityState={{ selected: value === i }}
          onPress={() => onChange(i)}
          style={{ width: sizes.touch, height: sizes.touch, alignItems: 'center', justifyContent: 'center' }}
        >
          <View
            style={{
              width: SWATCH + 6,
              height: SWATCH + 6,
              borderRadius: radius.round,
              borderWidth: 2,
              borderColor: value === i ? palette.textPrimary : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View style={{ width: SWATCH, height: SWATCH, borderRadius: radius.round, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
              {value === i ? <Icon name="checkmark" size={16} color="onAccent" /> : null}
            </View>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export default function EditProfile() {
  const { db, me, profile, groups, photoOf } = useReady();
  const [name, setName] = useState(profile?.name ?? '');
  const [username, setUsernameText] = useState(profile?.username ?? '');
  const [color, setColor] = useState<number | null>(profile?.color ?? null);
  const [verse, setVerse] = useState(profile?.verse ?? '');
  const [busy, setBusy] = useState<'save' | 'photo' | null>(null);
  const photo = photoOf(me);
  const usernameIssue = username ? usernameProblem(username) : null;
  const canSave = Boolean(name.trim()) && usernameIssue === null;

  const changePhoto = () =>
    act(async () => {
      const picked = await pickAvatar();
      if (picked) await setProfilePhoto(db, me, picked);
    }, (b) => setBusy(b ? 'photo' : null));

  // Only what changed is written; the username goes last since it's the one that can be taken.
  const save = () =>
    act(async () => {
      if (name.trim() !== profile?.name) await renameProfile(db, me, name, groups.map((g) => g.id));
      if (color !== (profile?.color ?? null) || verse.trim() !== (profile?.verse ?? '')) {
        await setProfileDetails(db, me, { color, verse: verse.trim() || null });
      }
      if (username && username !== profile?.username) await setUsername(db, me, username);
      router.back();
    }, (b) => setBusy(b ? 'save' : null));

  return (
    <Screen padTop={false}>
      <Stack.Screen options={{ headerRight: () => <TextButton label="Done" busy={busy === 'save'} disabled={!canSave} onPress={save} style={{ paddingHorizontal: space.sm }} /> }} />
      <View style={{ alignItems: 'center' }}>
        <Avatar uid={me} name={name || (profile?.name ?? '')} size={96} photo={photo} color={color} />
        <View style={styles.row}>
          <TextButton label={photo ? 'Change photo' : 'Add a photo'} busy={busy === 'photo'} onPress={changePhoto} />
          {photo ? <Button label="Remove" kind="danger" onPress={() => act(() => setProfilePhoto(db, me, null))} /> : null}
        </View>
      </View>

      <Field label="Name" value={name} onChangeText={setName} maxLength={LIMITS.name} returnKeyType="done" />
      <Field
        label="Username"
        value={username}
        onChangeText={(t) => setUsernameText(normalizeUsername(t))}
        placeholder="yourname"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={USERNAME_MAX}
        returnKeyType="done"
      />
      <T variant="caption" color={usernameIssue ? 'danger' : 'textSecondary'} style={{ marginTop: space.xs }}>
        {usernameIssue ?? 'Friends can add you by your username.'}
      </T>

      <T variant="label" style={{ marginTop: space.xl }}>Profile color</T>
      <Swatches value={color ?? defaultProfileColor(me)} onChange={setColor} />

      <Field
        label="Favorite verse"
        value={verse}
        onChangeText={setVerse}
        placeholder="John 15:5"
        maxLength={LIMITS.verse}
        returnKeyType="done"
      />
      <Button label="Done" busy={busy === 'save'} disabled={!canSave} onPress={save} style={{ marginTop: space.xl }} />
    </Screen>
  );
}
