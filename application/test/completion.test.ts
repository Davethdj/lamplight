import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupDayCompletion, groupWeekPopulation, partDotTone, type MembershipPeriod } from '../src/domain/completion.ts';

const members: MembershipPeriod[] = [
  { uid: 'me', joined: '2026-12-06', left: null },
  { uid: 'other', joined: '2026-12-01', left: '2026-12-09' },
];

test('the group denominator follows dates, not the current member count', () => {
  const later = [...members, { uid: 'new', joined: '2026-12-10', left: null }];
  assert.equal(groupDayCompletion(later, ['other'], '2026-12-05', 'me').share, 1);
  assert.equal(groupDayCompletion(later, ['other'], '2026-12-09', 'me').share, 0.5);
  assert.equal(groupDayCompletion(later, ['me', 'new'], '2026-12-10', 'me').share, 1);
});

test('logging yesterday after joining today counts you on both days', () => {
  const founder = [{ uid: 'me', joined: '2026-12-15', left: null }];
  const yesterday = groupDayCompletion(founder, ['me'], '2026-12-14', 'me');
  assert.deepEqual([yesterday.total, yesterday.share, yesterday.mine], [1, 1, true]);
  const joiner = [{ uid: 'owner', joined: '2026-12-01', left: null }, ...founder];
  assert.equal(groupDayCompletion(joiner, ['me'], '2026-12-14', 'me').share, 0.5);
  assert.equal(groupDayCompletion(joiner, [], '2026-12-14', 'me').total, 1);
});

test('a week counts its members and anyone who read, each once', () => {
  const periods = [...members, { uid: null, joined: '2026-12-01', left: '2026-12-07' }, { uid: 'new', joined: '2026-12-13', left: null }];
  assert.equal(groupWeekPopulation(periods, '2026-12-06', '2026-12-12', []), 3);
  assert.equal(groupWeekPopulation(periods, '2026-12-06', '2026-12-12', ['me', 'new']), 4);
});

test('rejoining on a departure date counts the person once', () => {
  const rejoined = [...members, { uid: 'other', joined: '2026-12-09', left: null }];
  assert.equal(groupDayCompletion(rejoined, [], '2026-12-09', 'me').total, 2);
});

test('legacy reader marks are evidence and anonymous history preserves headcount', () => {
  const periods = [...members, { uid: null, joined: '2026-12-06', left: '2026-12-08' }];
  assert.equal(groupDayCompletion(periods, ['legacy'], '2026-12-08', 'me').total, 4);
});

test('0%, 50% and 100% use a hollow dot when unlogged; only a full completed shape gets a gold dot', () => {
  for (const share of [0, 0.5, 1]) {
    assert.equal(partDotTone(false, share === 1), 'hollow');
    assert.equal(partDotTone(true, share === 1), share === 1 ? 'gold' : 'green');
  }
  for (const [readers, share, mine] of [
    [[], 0, false],
    [['other'], 0.5, false],
    [['me'], 0.5, true],
    [['me', 'other'], 1, true],
  ] as const) {
    const progress = groupDayCompletion(members, readers, '2026-12-08', 'me');
    assert.equal(progress.share, share);
    assert.equal(progress.mine, mine);
  }
  const beforeJoining = groupDayCompletion(members, ['other'], '2026-12-05', 'me');
  assert.equal(partDotTone(beforeJoining.mine, beforeJoining.share === 1), 'hollow');
});
