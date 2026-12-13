import { useEffect, useState } from 'react';
import type { Firestore } from 'firebase/firestore';
import { act } from '../src/act.ts';
import { signOut } from '../src/auth.ts';
import { createProfile, lookupUsername } from '../src/backend/profiles.ts';
import { USERNAME_MAX, normalizeUsername, suggestUsername, usernameProblem } from '../src/domain/usernames.ts';
import { useSession } from '../src/session.tsx';
import { space } from '../src/theme.ts';
import { Button, Field, Screen, T } from '../src/ui.tsx';
import { LIMITS } from '../src/backend/types.ts';

/** Whether someone already has `username`, checked a moment after it stops changing; null until known. */
function useTaken(db: Firestore | null, username: string, valid: boolean): boolean | null {
  const [found, setFound] = useState<{ username: string; taken: boolean } | null>(null);
  useEffect(() => {
    if (!db || !valid) return;
    let live = true;
    const timer = setTimeout(() => {
      lookupUsername(db, username)
        .then((uid) => live && setFound({ username, taken: uid !== null }))
        .catch(() => undefined);
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [db, username, valid]);
  return found?.username === username ? found.taken : null;
}

export default function Welcome() {
  const { db, user, suggestedName } = useSession();
  const [name, setName] = useState(suggestedName ?? '');
  // Follows the name until you type a username of your own.
  const [ownUsername, setOwnUsername] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const username = ownUsername ?? suggestUsername(name);
  const issue = username ? usernameProblem(username) : null;
  const taken = useTaken(db, username, Boolean(username) && issue === null);
  const ready = Boolean(name.trim() && username) && issue === null && taken !== true;

  const save = () =>
    act(async () => {
      if (!db || !user) return;
      await createProfile(db, user.uid, name, Math.random, username);
    }, setBusy);

  return (
    <Screen>
      <T variant="title">What should friends call you?</T>
      <T color="textSecondary" style={{ marginTop: space.sm }}>
        Your groups see this name next to your check-ins. You can change it later in Settings.
      </T>
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="First name"
        autoFocus
        maxLength={LIMITS.name}
        textContentType="givenName"
        returnKeyType="done"
        onSubmitEditing={() => ready && save()}
      />
      <Field
        label="Username"
        value={username}
        onChangeText={(t) => setOwnUsername(normalizeUsername(t))}
        placeholder="yourname"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={USERNAME_MAX}
        returnKeyType="done"
        onSubmitEditing={() => ready && save()}
      />
      <T variant="caption" color="textSecondary" style={{ marginTop: space.xs }}>
        {issue ?? (taken ? 'That username is taken. Try another.' : 'Only you can have it. Friends can add you by it. You can change it later in Edit profile.')}
      </T>
      <Button label="Continue" onPress={save} busy={busy} disabled={!ready} style={{ marginTop: space.xl }} />
      <Button label="Use a different Apple ID" kind="quiet" onPress={() => act(signOut)} style={{ marginTop: space.sm }} />
    </Screen>
  );
}
