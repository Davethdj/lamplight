import { collection, onSnapshot, query, where, type Firestore, type Timestamp } from 'firebase/firestore';
import { dayKey, parseDayKey, type DayKey } from '../domain/dates.ts';
import type { MembershipPeriod } from '../domain/completion.ts';

export const MEMBERSHIP_HISTORY = 'membershipHistory';

type RawPeriod = {
  uid: string | null;
  joinedAt: Timestamp | null;
  leftAt: Timestamp | null;
};

function memberPeriod(data: Record<string, unknown>, uid: string | null): RawPeriod {
  return {
    uid,
    joinedAt: (data.joinedAt as Timestamp | null) ?? null,
    leftAt: (data.leftAt as Timestamp | null) ?? null,
  };
}

const localPeriod = ({ uid, joinedAt, leftAt }: RawPeriod): MembershipPeriod => ({
  uid,
  joined: joinedAt ? dayKey(joinedAt.toDate()) : null,
  left: leftAt ? dayKey(leftAt.toDate()) : null,
});

/** Current members plus departures within the range requested by the calendar. */
export function watchMembershipPeriods(
  db: Firestore,
  groupId: string,
  from: DayKey,
  onChange: (periods: MembershipPeriod[] | null) => void,
): () => void {
  const members = collection(db, 'groups', groupId, 'members');
  const departures = query(collection(db, 'groups', groupId, MEMBERSHIP_HISTORY), where('leftAt', '>=', parseDayKey(from)));
  let current: RawPeriod[] | undefined;
  let ended: RawPeriod[] | undefined;
  const publish = () => {
    if (current && ended) onChange([...current, ...ended].map(localPeriod));
  };
  const stopMembers = onSnapshot(members, (snapshot) => {
    current = snapshot.docs.map((entry) => memberPeriod(entry.data(), entry.id));
    publish();
  }, () => onChange(null));
  const stopHistory = onSnapshot(departures, (snapshot) => {
    ended = snapshot.docs.map((entry) => {
      const data = entry.data();
      return memberPeriod(data, typeof data.uid === 'string' ? data.uid : null);
    });
    publish();
  }, () => {
    ended = [];
    publish();
  });
  return () => { stopMembers(); stopHistory(); };
}
