import { useState } from 'react';
import { router } from 'expo-router';
import { act } from './act.ts';
import { cancelRequest, joinGroupByCode, type JoinResult } from './backend/groups.ts';
import { CODE_LENGTH, normalizeCode, parseInvite } from './domain/codes.ts';
import { useReady } from './session.tsx';
import { space } from './theme.ts';
import { Button, Card, Field, Screen, T } from './ui.tsx';

export function JoinForm({ initialCode = '' }: { initialCode?: string }) {
  const { db, me, meNamed, groups } = useReady();
  const [code, setCode] = useState(normalizeCode(initialCode));
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState<JoinResult | null>(null);
  const join = () =>
    act(async () => {
      const result = await joinGroupByCode(db, meNamed, code);
      if (result.outcome === 'requested') {
        setRequested(result);
        return;
      }
      router.dismiss();
      router.push(`/group/${result.groupId}`);
    }, setBusy);
  const onChange = (text: string) => {
    const link = parseInvite(text);
    setCode(link?.code ?? normalizeCode(text).slice(0, CODE_LENGTH));
  };
  const ready = code.length === CODE_LENGTH;

  if (requested) {
    return (
      <Screen padTop={false}>
        <Card>
          <T variant="heading">Request sent to {requested.name}</T>
          <T color="inkSoft" style={{ marginTop: space.sm }}>
            An admin lets you in. The group shows in People once they do.
          </T>
        </Card>
        <Button label="Done" onPress={() => router.dismiss()} style={{ marginTop: space.lg }} />
        <Button
          label="Cancel request"
          kind="quiet"
          busy={busy}
          onPress={() => act(async () => {
            await cancelRequest(db, me, requested.groupId);
            setRequested(null);
          }, setBusy)}
        />
      </Screen>
    );
  }

  return (
    <Screen padTop={false}>
      <T color="inkSoft">Enter the 6-character code from a group member, or paste their invite link.</T>
      <Field
        label="Group code"
        value={code}
        onChangeText={onChange}
        placeholder="ABC234"
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={!initialCode}
        style={{ fontSize: 24, letterSpacing: 4, fontWeight: '700' }}
        returnKeyType="join"
        onSubmitEditing={() => ready && join()}
      />
      <Button label="Join group" onPress={join} busy={busy} disabled={!ready} style={{ marginTop: space.xl }} />
      {groups.length > 0 ? (
        <T variant="caption" color="inkFaint" align="center" style={{ marginTop: space.md }}>
          You’re in {groups.length} {groups.length === 1 ? 'group' : 'groups'}. Joining adds one more.
        </T>
      ) : null}
    </Screen>
  );
}
