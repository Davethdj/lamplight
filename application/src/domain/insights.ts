// The Insights section on Today: what you read in a month, from your check-ins.
import type { DayKey, MonthKey } from './dates.ts';
import { BOOKS, type Passage } from './passages.ts';

export type MonthInsights = {
  /** Days in the month with a check-in. */
  days: number;
  /** Books in the passages you checked in, in Bible order, with the number of days each came up. */
  books: { book: string; days: number }[];
};

export function monthInsights(checkIns: readonly { day: DayKey; passages: readonly Passage[] }[], month: MonthKey): MonthInsights {
  const inMonth = checkIns.filter((c) => c.day.startsWith(`${month}-`));
  const days = new Set(inMonth.map((c) => c.day)).size;
  const perBook = new Map<string, Set<DayKey>>();
  for (const c of inMonth) {
    for (const p of c.passages) perBook.set(p.book, (perBook.get(p.book) ?? new Set()).add(c.day));
  }
  const order = (book: string) => {
    const i = BOOKS.findIndex((b) => b.name === book);
    return i === -1 ? BOOKS.length : i;
  };
  const books = [...perBook].map(([book, d]) => ({ book, days: d.size })).sort((a, b) => order(a.book) - order(b.book));
  return { days, books };
}
