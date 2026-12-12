import { useState } from 'react';
import { View } from 'react-native';
import { act } from '../src/act.ts';
import { renameProfile, setProfilePhoto } from '../src/backend/profiles.ts';
import { LIMITS } from '../src/backend/types.ts';
import { pickAvatar } from '../src/photo.ts';
import { useReady } from '../src/session.tsx';
import { space } from '../src/theme.ts';
import { Avatar, Button, Field, Screen, SectionTitle, T } from '../src/ui.tsx';

/** Your name and profile photo. Friends and groups see both. */
export default function EditProfile() {
  const { db, me, profile, groups, photoOf } = useReady();
  const [name, setName] = useState(profile?.name ?? '');
  const [busy, setBusy] = useState<'name' | 'photo' | null>(null);
  const photo = photoOf(me);
  const busyFor = (key: 'name' | 'photo') => (b: boolean) => setBusy(b ? key : null);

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
      <T variant="caption" color="inkSoft" style={{ marginTop: space.lg }}>
        Friends see your name, photo, streak and last 7 check-ins on your profile.
      </T>
    </Screen>
  );
}
