import { useEffect, useState } from 'react';
import { watchMembershipPeriods } from './backend/membership.ts';
import type { MembershipPeriod } from './domain/completion.ts';
import type { DayKey } from './domain/dates.ts';
import { useReady } from './session.tsx';

export function useMembershipPeriods(groupId: string, from: DayKey): MembershipPeriod[] | null {
  const { db } = useReady();
  const key = `${groupId}:${from}`;
  const [result, setResult] = useState<{ key: string; periods: MembershipPeriod[] | null }>();
  useEffect(() => watchMembershipPeriods(db, groupId, from, (periods) => setResult({ key, periods })), [db, groupId, from, key]);
  return result?.key === key ? result.periods : null;
}
