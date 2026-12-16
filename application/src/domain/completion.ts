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
  const members = new Set<string>();
  let anonymous = 0;
  for (const period of periods) {
    if ((period.joined && period.joined > to) || (period.left && period.left < from)) continue;
    if (period.uid) members.add(period.uid);
    else anonymous += 1;
  }
  return { members, anonymous };
}

/** Number of people who belonged to the group during the displayed week, or read in it. */
export function groupWeekPopulation(
  periods: readonly MembershipPeriod[],
  from: DayKey,
  to: DayKey,
  readers: Iterable<string>,
): number {
  const { members, anonymous } = rosterInRange(periods, from, to);
  for (const uid of readers) members.add(uid);
  return members.size + anonymous;
}

/**
 * Member periods include the join and departure dates. On a rejoin date a person counts once.
 * Everyone with a reader mark counts too: only members can make one, so a mark outside the
 * recorded dates is someone who joined and then logged yesterday, or whose dates weren't kept.
 */
export function groupDayCompletion(
  periods: readonly MembershipPeriod[] | null,
  marks: readonly string[],
  day: DayKey,
  me: string,
  fallbackCount: number | null = null,
): GroupDayCompletion {
  const readers = [...new Set(marks)];
  const { members: memberIds, anonymous } = rosterInRange(periods ?? [], day, day);
  for (const uid of readers) memberIds.add(uid);
  const total = periods ? memberIds.size + anonymous : Math.max(fallbackCount ?? 0, readers.length);
  return {
    readers,
    memberIds,
    total,
    share: total ? readers.length / total : 0,
    mine: readers.includes(me),
  };
}

/** Match the contribution dot to a completed shape, using a flat color. */
export function partDotTone(mine: boolean, full: boolean): 'hollow' | 'green' | 'gold' {
  return !mine ? 'hollow' : full ? 'gold' : 'green';
}
