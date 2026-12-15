import type { DayKey } from './dates.ts';

export type MembershipPeriod = {
  uid: string | null;
  joined: DayKey | null;
  left: DayKey | null;
};

export type GroupDayCompletion = {
  readers: string[];
  memberIds: ReadonlySet<string>;
  total: number;
  share: number;
  mine: boolean;
};

function rosterInRange(periods: readonly MembershipPeriod[], from: DayKey, to: DayKey) {
  const known = new Set<string>();
  const members = new Set<string>();
  let anonymous = 0;
  for (const period of periods) {
    if (period.uid) known.add(period.uid);
    if ((period.joined && period.joined > to) || (period.left && period.left < from)) continue;
    if (period.uid) members.add(period.uid);
    else anonymous += 1;
  }
  return { known, members, anonymous };
}

/** Number of people who belonged to the group during the displayed week. */
export function groupWeekPopulation(
  periods: readonly MembershipPeriod[],
  from: DayKey,
  to: DayKey,
  readers: Iterable<string>,
): number {
  const { known, members, anonymous } = rosterInRange(periods, from, to);
  for (const uid of readers) if (!known.has(uid)) members.add(uid);
  return members.size + anonymous;
}

/** Member periods include the join and departure dates. On a rejoin date a person counts once. */
export function groupDayCompletion(
  periods: readonly MembershipPeriod[] | null,
  readers: readonly string[],
  day: DayKey,
  me: string,
  fallbackCount: number | null = null,
): GroupDayCompletion {
  const read = [...new Set(readers)];
  const { known, members: memberIds, anonymous } = rosterInRange(periods ?? [], day, day);
  // An old check-in can establish membership when no roster record survived from that period.
  const eligible = read.filter((uid) => memberIds.has(uid) || !known.has(uid));
  for (const uid of eligible) memberIds.add(uid);
  const total = periods ? memberIds.size + anonymous : Math.max(fallbackCount ?? 0, eligible.length);
  return {
    readers: eligible,
    memberIds,
    total,
    share: total ? eligible.length / total : 0,
    mine: eligible.includes(me),
  };
}

/** Match the contribution dot to a completed shape, using a flat color. */
export function partDotTone(mine: boolean, full: boolean): 'hollow' | 'green' | 'gold' {
  return !mine ? 'hollow' : full ? 'gold' : 'green';
}
