// Counts and percentages for the Queue's "Ticket distribution" panel. Pure.
import { effectiveType } from '../rules/rules';
import { REQUEST_TYPE_NAMES, REQUEST_TYPES, type RequestType, type Ticket } from '../rules/types';
import { QUEUE_STATUSES, queueStatus, type QueueStatus } from './machine';

export interface Bucket<K extends string> {
  key: K;
  label: string;
  count: number;
  /** Whole-number percent of all tickets (0 when there are none). */
  percent: number;
}

export interface Distribution {
  total: number;
  /** Always in workflow order. */
  byStatus: Bucket<QueueStatus>[];
  /** Largest first; ties keep the canonical type order. */
  byType: Bucket<RequestType>[];
}

const pct = (n: number, total: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

export function computeDistribution(tickets: Pick<Ticket, 'state' | 'correctedType' | 'selectedType' | 'assignee'>[]): Distribution {
  const total = tickets.length;
  const s = new Map<QueueStatus, number>(QUEUE_STATUSES.map((k) => [k, 0]));
  const t = new Map<RequestType, number>(REQUEST_TYPES.map((k) => [k, 0]));
  for (const ticket of tickets) {
    s.set(queueStatus(ticket), s.get(queueStatus(ticket))! + 1);
    const type = effectiveType(ticket as Ticket);
    t.set(type, t.get(type)! + 1);
  }
  const byStatus = QUEUE_STATUSES.map((key) => ({ key, label: key, count: s.get(key)!, percent: pct(s.get(key)!, total) }));
  const byType = REQUEST_TYPES.map((key, i) => ({ key, label: REQUEST_TYPE_NAMES[key], count: t.get(key)!, percent: pct(t.get(key)!, total), i }))
    .sort((a, b) => b.count - a.count || a.i - b.i)
    .map(({ i: _i, ...rest }) => rest);
  return { total, byStatus, byType };
}

/** Clean gridline steps from 0 to at least `max`. */
export function niceTicks(max: number, target = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const s = Math.max(1, step);
  const ticks: number[] = [];
  for (let v = 0; v < max + s; v += s) ticks.push(v);
  return ticks;
}
