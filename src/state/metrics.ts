// Dashboard numbers, computed from the ticket store. Pure functions; `now` and the rule
// context are parameters so tests can pin them.
import { CLOSE_REASONS, type CloseReason } from '../rules/closeReasons';
import { RULE_DEFINITIONS } from '../rules/definitions';
import { currentStage, evaluateStage, isClosed } from '../rules/process';
import { effectiveType } from '../rules/rules';
import type { ApprovalItem, HrRecord, ProcurementDirectory, StageId, Ticket } from '../rules/types';
import { ruleContext } from './context';
import type { Bucket } from './distribution';
import { queueStatus } from './machine';

export function greeting(now: Date): 'Good morning' | 'Good afternoon' | 'Good evening' {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function doorLine(unassigned: number): string {
  if (unassigned === 0) return 'Nobody is waiting at the door right now.';
  return unassigned === 1 ? '1 ticket is waiting at the door.' : `${unassigned} tickets are waiting at the door.`;
}

export function isSameLocalDay(iso: string | undefined, now: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

export interface Kpis {
  unassigned: number;
  waiting: number;
  closedCompleteToday: number;
  closedIncompleteToday: number;
  closedCompleteTotal: number;
  closedIncompleteTotal: number;
}

export function computeKpis(tickets: Ticket[], now: Date): Kpis {
  const k: Kpis = { unassigned: 0, waiting: 0, closedCompleteToday: 0, closedIncompleteToday: 0, closedCompleteTotal: 0, closedIncompleteTotal: 0 };
  for (const t of tickets) {
    const s = queueStatus(t);
    if (s === 'Unassigned') k.unassigned++;
    if (s === 'Waiting on client team') k.waiting++;
    if (s === 'Closed complete') {
      k.closedCompleteTotal++;
      if (isSameLocalDay(t.closedAt, now)) k.closedCompleteToday++;
    }
    if (s === 'Closed incomplete') {
      k.closedIncompleteTotal++;
      if (isSameLocalDay(t.closedAt, now)) k.closedIncompleteToday++;
    }
  }
  return k;
}

/** One-line queue summary: "24 tickets · 12 unassigned · 2 waiting on client team". */
export function queueSummary(tickets: Ticket[]): string {
  const k = computeKpis(tickets, new Date(0));
  return `${tickets.length} ticket${tickets.length === 1 ? '' : 's'} · ${k.unassigned} unassigned · ${k.waiting} waiting on client team`;
}

/** Closed-incomplete reasons, largest first; percent of all closed-incomplete tickets. */
export function closeReasonBuckets(tickets: Ticket[]): Bucket<CloseReason>[] {
  const closed = tickets.filter((t) => t.state === 'closed_incomplete');
  const total = closed.length;
  return CLOSE_REASONS.map((r, i) => {
    const count = closed.filter((t) => t.closeReason === r.key).length;
    return { key: r.key, label: r.label, count, percent: total ? Math.round((count / total) * 100) : 0, i };
  })
    .sort((a, b) => b.count - a.count || a.i - b.i)
    .map(({ i: _i, ...b }) => b);
}

export interface PendingItem {
  item: ApprovalItem;
  ticket: Ticket;
  ageHours: number;
}

export function oldestPending(tickets: Ticket[], now: Date, limit = 5): PendingItem[] {
  return tickets
    .flatMap((ticket) => ticket.approvals.filter((a) => a.status === 'pending').map((item) => ({ item, ticket })))
    .sort((a, b) => a.item.createdAt.localeCompare(b.item.createdAt))
    .slice(0, limit)
    .map((x) => ({ ...x, ageHours: Math.max(0, (now.getTime() - new Date(x.item.createdAt).getTime()) / 3600_000) }));
}

export interface RuleCheckRow {
  id: string;
  name: string;
  passed: number;
  failed: number;
  needsAction: number;
}

type Ctx = (t: Ticket) => { hr: HrRecord | undefined; dir: ProcurementDirectory };

/** Stages a ticket has actually been through (Approvals holds human items only, so it is skipped). */
export function reachedStages(ticket: Ticket): StageId[] {
  const order: StageId[] = ['intake', 'identity', 'setup', 'finish'];
  const cur = currentStage(ticket);
  const upTo = cur === 'approvals' ? 'setup' : cur;
  return order.slice(0, order.indexOf(upTo) + 1);
}

/** For each rule: how often it passed, failed or still needs action across every ticket. */
export function ruleChecks(tickets: Ticket[], ctx: Ctx = ruleContext): RuleCheckRow[] {
  const rows = new Map<string, RuleCheckRow>();
  for (const def of RULE_DEFINITIONS) {
    if (def.kind !== 'Human') rows.set(def.id, { id: def.id, name: def.name, passed: 0, failed: 0, needsAction: 0 });
  }
  for (const t of tickets) {
    const { hr, dir } = ctx(t);
    for (const stage of reachedStages(t)) {
      for (const r of evaluateStage(stage, t, hr, dir).rows) {
        const row = rows.get(r.id);
        if (!row || r.result.result === 'not_applicable') continue;
        if (r.result.result === 'pass') row.passed++;
        else if (r.result.result === 'fail') row.failed++;
        else row.needsAction++;
      }
    }
  }
  const order = RULE_DEFINITIONS.map((d) => d.id);
  return [...rows.values()].sort((a, b) => b.failed - a.failed || order.indexOf(a.id) - order.indexOf(b.id));
}


// ---------- Queue filters (shared by the Queue, the Dashboard links and the summary) ----------

export interface QueueFilter {
  status: import('./machine').QueueStatus | '';
  type: import('../rules/types').RequestType | '';
  reason: CloseReason | '';
}

export function matchesFilter(t: Ticket, f: QueueFilter): boolean {
  return (!f.status || queueStatus(t) === f.status) && (!f.type || effectiveType(t) === f.type) && (!f.reason || t.closeReason === f.reason);
}

/** Link to the Queue with a filter applied, e.g. "/queue?status=Unassigned". */
export function queueLink(f: Partial<QueueFilter>): string {
  const p = new URLSearchParams();
  if (f.status) p.set('status', f.status);
  if (f.type) p.set('type', f.type);
  if (f.reason) p.set('reason', f.reason);
  const q = p.toString();
  return q ? `/queue?${q}` : '/queue';
}

/** The oldest ticket a specialist can act on now (not closed, not waiting on the client team). */
export function nextTicketToWork(tickets: Ticket[]): Ticket | undefined {
  return [...tickets].filter((t) => !isClosed(t) && t.state !== 'awaiting_approval').sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
}
