// What the Today page shows as your streak grows. Edit the tree stages and the weekly messages here.

export type TreeStage = {
  /** The stage shows from this many days in a row until the next stage starts. */
  minDays: number;
  name: string;
  /** Placeholder art: an emoji, drawn larger as the tree grows. */
  art: string;
  size: number;
  /** Shown around the tree, for the last stage's blossoms and fruit. */
  decor?: string;
};

/** Smallest first. When a streak breaks it is 0 again, so the tree goes back to the seed. */
export const TREE_STAGES: readonly TreeStage[] = [
  { minDays: 0, name: 'Seed', art: '🌰', size: 44 },
  { minDays: 1, name: 'Sprout', art: '🌱', size: 56 },
  { minDays: 3, name: 'Sapling', art: '🌿', size: 68 },
  { minDays: 7, name: 'Small tree', art: '🌲', size: 80 },
  { minDays: 14, name: 'Full tree', art: '🌳', size: 96 },
  { minDays: 30, name: 'Tree in blossom', art: '🌳', size: 104, decor: '🌸 🍎 🌸' },
];

/**
 * One line under the week, picked by how many days you read this week (Sunday to Saturday).
 * The highest `minDays` you have reached wins; `{n}` becomes the number of days.
 */
export const WEEK_MESSAGES: readonly { minDays: number; text: string }[] = [
  { minDays: 0, text: 'A new week. One chapter today starts it.' },
  { minDays: 1, text: '1 day this week. A good start.' },
  { minDays: 2, text: '{n} days this week, keep going!' },
  { minDays: 5, text: '{n} days this week. Nearly a full week.' },
  { minDays: 7, text: 'Every day this week. Well done.' },
];

export function treeStage(streak: number): { stage: TreeStage; next: TreeStage | null; daysToNext: number } {
  const index = TREE_STAGES.reduce((found, stage, i) => (streak >= stage.minDays ? i : found), 0);
  const next = TREE_STAGES[index + 1] ?? null;
  return { stage: TREE_STAGES[index], next, daysToNext: next ? next.minDays - streak : 0 };
}

export function weekMessage(daysThisWeek: number): string {
  const found = WEEK_MESSAGES.reduce((best, m) => (daysThisWeek >= m.minDays ? m : best), WEEK_MESSAGES[0]);
  return found.text.replace('{n}', String(daysThisWeek));
}
