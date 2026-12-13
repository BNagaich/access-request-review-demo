// Activity log view model: filter, group by ticket, paginate. Pure, so it can be unit-tested.
import type { LogEntry } from './types';

export type ResultKind = 'pass' | 'fail' | 'human' | 'other';
export type LogRange = '7d' | '30d' | 'all';

export const RESULT_KINDS: { id: Exclude<ResultKind, 'other'>; label: string }[] = [
  { id: 'pass', label: 'Pass' },
  { id: 'fail', label: 'Fail' },
  { id: 'human', label: 'Human action' },
];

export const LOG_RANGES: { id: LogRange; label: string; days?: number }[] = [
  { id: '7d', label: 'Last 7 days', days: 7 },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: 'all', label: 'All time' },
];

export const GROUPS_PER_PAGE = 50;

/** Pass and fail are rule results; anything a specialist or the client team did is a human action. */
export function resultKind(e: LogEntry): ResultKind {
  if (e.actor !== 'Rule engine') return 'human';
  if (/^Pass\b/.test(e.result)) return 'pass';
  if (/^(Fail|Blocked)\b/.test(e.result)) return 'fail';
  return 'other';
}

export interface LogFilter {
  ticket: string;
  actor: string;
  /** Request type name, e.g. "New access". */
  label: string;
  result: ResultKind | '';
  range: LogRange;
}

/** Matching entries, newest first. */
export function filterLog(log: LogEntry[], f: LogFilter, now: Date): LogEntry[] {
  const days = LOG_RANGES.find((r) => r.id === f.range)?.days;
  const since = days ? now.getTime() - days * 24 * 3600_000 : -Infinity;
  return [...log]
    .reverse()
    .filter(
      (l) =>
        new Date(l.at).getTime() >= since &&
        (!f.ticket || l.ticketId === f.ticket) &&
        (!f.actor || l.actor === f.actor) &&
        (!f.label || l.label === f.label) &&
        (!f.result || resultKind(l) === f.result),
    );
}

export interface LogGroup {
  /** Ticket id, or "app" for entries with no ticket (pause and resume). */
  key: string;
  ticketId: string | null;
  label: string;
  /** Newest first. */
  entries: LogEntry[];
  latest: string;
}

/** One group per ticket, the group with the newest activity first. Entries keep newest-first order. */
export function groupLog(entries: LogEntry[]): LogGroup[] {
  const map = new Map<string, LogGroup>();
  for (const e of entries) {
    const key = e.ticketId ?? 'app';
    let g = map.get(key);
    if (!g) {
      g = { key, ticketId: e.ticketId, label: e.label, entries: [], latest: e.at };
      map.set(key, g);
    }
    g.entries.push(e);
    if (e.at > g.latest) g.latest = e.at;
  }
  return [...map.values()].sort((a, b) => b.latest.localeCompare(a.latest) || b.entries[0].seq - a.entries[0].seq);
}

export interface Page<T> {
  page: number;
  pages: number;
  items: T[];
}

/** 1-based page of `size` items; out-of-range pages clamp. */
export function paginate<T>(items: T[], page: number, size = GROUPS_PER_PAGE): Page<T> {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { page: p, pages, items: items.slice((p - 1) * size, p * size) };
}
