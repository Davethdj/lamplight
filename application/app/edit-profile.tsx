import { useState } from 'react';
import { View } from 'react-native';
import { act } from '../src/act.ts';
import { renameProfile, setProfilePhoto, setUsername } from '../src/backend/profiles.ts';
import { LIMITS } from '../src/backend/types.ts';
import { USERNAME_MAX, normalizeUsername, usernameProblem } from '../src/domain/usernames.ts';
import { pickAvatar } from '../src/photo.ts';
import { useReady } from '../src/session.tsx';
import { space } from '../src/theme.ts';
import { Avatar, Button, Field, Screen, SectionTitle, T } from '../src/ui.tsx';

type Part = 'name' | 'username' | 'photo';

/** Your name, username and profile photo. Friends and groups see them. */
export default function EditProfile() {
  const { db, me, profile, groups, photoOf } = useReady();
  const [name, setName] = useState(profile?.name ?? '');
  const [username, setUsernameText] = useState(profile?.username ?? '');
  const [busy, setBusy] = useState<Part | null>(null);
  const photo = photoOf(me);
  const busyFor = (key: Part) => (b: boolean) => setBusy(b ? key : null);
  const usernameIssue = username ? usernameProblem(username) : null;

  const changePhoto = () =>
    act(async () => {
      const picked = await pickAvatar();
      if (picked) await setProfilePhoto(db, me, picked);
    }, busyFor('photo'));

  return (
    <Screen padTop={false}>
      <View style={{ alignItems: 'center' }}>
        <Avatar uid={me} name={profile?.name ?? ''} size={96} photo={photo} />
      </View>
      <Button
        label={photo ? 'Change photo' : 'Add a photo'}
        icon="photo"
        kind="secondary"
        busy={busy === 'photo'}
        onPress={changePhoto}
        style={{ marginTop: space.lg }}
      />
      {photo ? <Button label="Remove photo" kind="quiet" onPress={() => act(() => setProfilePhoto(db, me, null), busyFor('photo'))} /> : null}

      <SectionTitle>Your name</SectionTitle>
      <Field value={name} onChangeText={setName} maxLength={LIMITS.name} returnKeyType="done" accessibilityLabel="Your name" />
      <Button
        label="Save name"
        kind="secondary"
        disabled={!name.trim() || name.trim() === profile?.name}
        busy={busy === 'name'}
        onPress={() => act(() => renameProfile(db, me, name, groups.map((g) => g.id)), busyFor('name'))}
        style={{ marginTop: space.md }}
      />

      <SectionTitle>Your username</SectionTitle>
      <Field
        value={username}
        onChangeText={(t) => setUsernameText(normalizeUsername(t))}
        placeholder="yourname"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={USERNAME_MAX}
        returnKeyType="done"
        accessibilityLabel="Your username"
      />
      <T variant="caption" color="inkSoft" style={{ marginTop: space.xs }}>
        {usernameIssue ?? 'Only you can have it. Friends can add you by your username instead of your friend code.'}
      </T>
      <Button
        label="Save username"
        kind="secondary"
        disabled={!username || usernameIssue !== null || username === profile?.username}
        busy={busy === 'username'}
        onPress={() => act(() => setUsername(db, me, username), busyFor('username'))}
        style={{ marginTop: space.md }}
      />
      <T variant="caption" color="inkSoft" style={{ marginTop: space.lg }}>
        Friends see your name, username, photo, streak and last 7 check-ins on your profile.
      </T>
    </Screen>
  );
}
