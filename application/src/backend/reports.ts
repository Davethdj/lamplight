// Reports of posts and profiles that break the rules. Anyone signed in can send one; nobody can
// read, change or delete them from the app. They're reviewed in the Firebase console.
import { addDoc, collection, serverTimestamp, type Firestore } from 'firebase/firestore';
import { LIMITS, type ReportKind, type ReportReason } from './types.ts';

export type ReportTarget = {
  kind: ReportKind;
  /** Whose post or profile it is. */
  about: string;
  /** The document's path, such as groups/{gid}/messages/{mid}, so a reviewer can find it. */
  path: string;
  /** The post's words, kept with the report in case the post is deleted. */
  text?: string | null;
};

export async function sendReport(db: Firestore, me: string, target: ReportTarget, reason: ReportReason): Promise<void> {
  await addDoc(collection(db, 'reports'), {
    reporter: me,
    kind: target.kind,
    about: target.about,
    path: target.path,
    reason,
    text: (target.text ?? '').slice(0, LIMITS.reportText),
    createdAt: serverTimestamp(),
  });
}
