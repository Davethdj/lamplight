import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type TextInputInstance } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import { act, confirm } from '../../../../src/act.ts';
import { addComment, deleteComment, toCheckIn, watchComments } from '../../../../src/backend/checkins.ts';
import { AppError, LIMITS, type CheckIn, type Comment } from '../../../../src/backend/types.ts';
import { CheckInCard } from '../../../../src/components.tsx';
import { canManage } from '../../../../src/domain/groups.ts';
import { useReady } from '../../../../src/session.tsx';
import { margin, space } from '../../../../src/theme.ts';
import { Avatar, Button, Loading, T, styles, useTheme } from '../../../../src/ui.tsx';
import { Composer } from '../../../../src/Composer.tsx';

export default function CheckInDetail() {
  const { id, cid } = useLocalSearchParams<{ id: string; cid: string }>();
  const { db, me, today, groups, nameOf, photoOf, loadProfiles } = useReady();
  const { palette } = useTheme();
  const group = groups.find((g) => g.id === id);
  const [checkIn, setCheckIn] = useState<CheckIn | null | undefined>(undefined);
  const [comments, setComments] = useState<Comment[]>([]);
  const [replyTo, setReplyTo] = useState<string>();
  const input = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (!id || !cid) return;
    const a = onSnapshot(
      doc(db, 'groups', id, 'checkins', cid),
      (snap) => setCheckIn(snap.exists() ? toCheckIn(snap.id, snap.data()) : null),
      () => setCheckIn(null),
    );
    const b = watchComments(db, id, cid, setComments);
    return () => {
      a();
      b();
    };
  }, [db, id, cid]);

  // Groups have no size limit, so the poster's and commenters' names load here.
  const people = [...new Set([...(checkIn ? [checkIn.uid] : []), ...comments.map((c) => c.uid)])].join(',');
  useEffect(() => {
    if (people) loadProfiles(people.split(','));
  }, [people, loadProfiles]);

  if (checkIn === undefined) return <Loading />;
  if (checkIn === null) {
    return (
      <View style={{ flex: 1, padding: margin, backgroundColor: palette.paper }}>
        <T color="inkSoft">This check-in was taken back by the person who posted it.</T>
      </View>
    );
  }

  // The rules let the writer, the check-in's owner or an admin delete a comment.
  const admin = group ? canManage({ me, ownerId: group.ownerId, role: group.myRole }) : false;
  const canDelete = (c: Comment) => c.uid === me || checkIn.uid === me || admin;

  const threads = new Map<string, Comment[]>();
  for (const comment of comments) {
    const key = comment.replyTo ?? comment.id;
    const thread = threads.get(key) ?? [];
    thread.push(comment);
    threads.set(key, thread);
  }
  const replying = comments.find((comment) => comment.id === replyTo);
  const renderComment = (c: Comment) => (
    <Pressable
      key={c.id}
      onLongPress={() =>
        canDelete(c) && confirm('Delete comment?', 'It disappears for everyone in the group.', 'Delete', () => act(() => deleteComment(db, id, cid, c.id)))
      }
      accessibilityActions={canDelete(c) ? [{ name: 'delete', label: 'Delete' }] : undefined}
      onAccessibilityAction={() => confirm('Delete comment?', 'It disappears for everyone in the group.', 'Delete', () => act(() => deleteComment(db, id, cid, c.id)))}
      style={[styles.row, { alignItems: 'flex-start', gap: space.sm, marginLeft: c.replyTo ? space.lg : 0 }]}
    >
      <Avatar uid={c.uid} name={nameOf(c.uid)} size={30} photo={photoOf(c.uid)} />
      <View style={{ flex: 1 }}>
        <T variant="caption" color="inkSoft">{c.uid === me ? 'You' : nameOf(c.uid)}</T>
        <T>{c.text}</T>
        {!c.replyTo ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reply to ${c.uid === me ? 'your comment' : nameOf(c.uid)}`}
            hitSlop={8}
            onPress={() => {
              setReplyTo(c.id);
              input.current?.focus();
            }}
          >
            <T variant="caption" color="lampText">Reply</T>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: palette.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
      <ScrollView contentContainerStyle={{ padding: margin, paddingTop: 0 }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
        <CheckInCard db={db} checkIn={checkIn} groupId={id} me={me} today={today} nameOf={nameOf} photoOf={photoOf} showComments={false} />
        <View style={{ marginTop: space.lg, gap: space.md }}>
          {[...threads].map(([idOfThread, entries]) => {
            const root = entries.find((entry) => entry.id === idOfThread);
            return (
              <View key={idOfThread} style={{ gap: space.sm }}>
                {root ? renderComment(root) : <T variant="caption" color="inkSoft">Original comment deleted</T>}
                {entries.filter((entry) => entry.replyTo).map(renderComment)}
              </View>
            );
          })}
        </View>
      </ScrollView>
      {replyTo ? (
        <View style={[styles.row, { paddingHorizontal: margin, justifyContent: 'space-between' }]}>
          <T color="inkSoft" style={{ flex: 1 }}>{replying ? `Replying to ${replying.uid === me ? 'your comment' : nameOf(replying.uid)}` : 'Original comment deleted'}</T>
          <Button label="Cancel reply" kind="quiet" onPress={() => setReplyTo(undefined)} />
        </View>
      ) : null}
      <Composer
        inputRef={input}
        placeholder={replyTo ? 'Write a reply' : 'Add a comment'}
        maxLength={LIMITS.comment}
        onSend={async (text) => {
          if (replyTo && !replying) throw new AppError('Cancel the reply to post a new comment.');
          await addComment(db, me, id, cid, text, replyTo);
          setReplyTo((current) => (current === replyTo ? undefined : current));
        }}
      />
    </KeyboardAvoidingView>
  );
}
