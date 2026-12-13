// Dashboard numbers, computed from the ticket store. Pure functions; `now` and the rule
// context are parameters so tests can pin them.
import { CLOSE_REASONS, type CloseReason } from '../rules/closeReasons';
import { RULE_DEFINITIONS } from '../rules/definitions';
import { currentStage, evaluateStage, isClosed } from '../rules/process';
import { effectiveType } from '../rules/rules';
import type { ApprovalItem, HrRecord, ProcurementDirectory, StageId, Ticket } from '../rules/types';
import { ruleContext } from './context';
import type { Bucket } from './distribution';
import { DEMO_SPECIALIST, OPEN_STATUSES, queueStatus } from './machine';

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
/** Close reasons with at least one ticket, largest first. */
export function closeReasonBuckets(tickets: Ticket[]): Bucket<CloseReason>[] {
  const closed = tickets.filter((t) => t.state === 'closed_incomplete');
  const total = closed.length;
  return CLOSE_REASONS.map((r, i) => {
    const count = closed.filter((t) => t.closeReason === r.key).length;
    return { key: r.key, label: r.label, count, percent: total ? Math.round((count / total) * 100) : 0, i };
  })
    .filter((b) => b.count > 0)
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
  /** Tickets this rule ran on: every ticket that reached the rule's stage and where it applies. */
  checked: number;
  /** The check passed. */
  passed: number;
  /** The check failed, or a required step was missed before the ticket closed. */
  failed: number;
  /** Open tickets where the rule is waiting on a person or the client team. */
  pending: number;
  /** An action rule (R5) acted: it closed the ticket incomplete. */
  fired: number;
}

/** One line per column, shown under the Rule checks table. */
export const RULE_CHECK_COLUMNS = {
  checked: 'tickets that reached the rule’s stage',
  passed: 'the check passed',
  failed: 'the check failed, or a step was missed before closing',
  pending: 'an open ticket is waiting on a person or the client team',
  fired: 'R5 closed the ticket incomplete',
} as const;

type Ctx = (t: Ticket) => { hr: HrRecord | undefined; dir: ProcurementDirectory };

/** Stages a ticket has actually been through (Approvals holds human items only, so it is skipped). */
export function reachedStages(ticket: Ticket): StageId[] {
  const order: StageId[] = ['intake', 'identity', 'setup', 'finish'];
  const cur = currentStage(ticket);
  const upTo = cur === 'approvals' ? 'setup' : cur;
  return order.slice(0, order.indexOf(upTo) + 1);
}

/** For each rule: across every ticket that reached its stage, how often it passed, failed, is
 * pending, or fired. passed + failed + pending + fired = checked for every row. */
export function ruleChecks(tickets: Ticket[], ctx: Ctx = ruleContext): RuleCheckRow[] {
  const rows = new Map<string, RuleCheckRow>();
  for (const def of RULE_DEFINITIONS) {
    if (def.kind !== 'Human') rows.set(def.id, { id: def.id, name: def.name, checked: 0, passed: 0, failed: 0, pending: 0, fired: 0 });
  }
  for (const t of tickets) {
    const { hr, dir } = ctx(t);
    for (const stage of reachedStages(t)) {
      for (const r of evaluateStage(stage, t, hr, dir).rows) {
        const row = rows.get(r.id);
        const res = r.result.result;
        if (!row || res === 'not_applicable') continue;
        row.checked++;
        if (res === 'pass') row.passed++;
        else if (res === 'fired') row.fired++;
        else if (res === 'fail' || res === 'blocked' || res === 'not_done') row.failed++;
        else row.pending++;
      }
    }
  }
  const order = RULE_DEFINITIONS.map((d) => d.id);
  return [...rows.values()].sort((a, b) => b.failed - a.failed || order.indexOf(a.id) - order.indexOf(b.id));
}


// ---------- Queue filters (shared by the Queue, the Dashboard links and the summary) ----------

export interface QueueFilter {
  /** '' = open work only (the default view). */
  status: import('./machine').QueueStatus | '';
  type: import('../rules/types').RequestType | '';
  reason: CloseReason | '';
  /** With no status chosen, also show closed tickets. */
  closed?: boolean;
}

export function matchesFilter(t: Ticket, f: QueueFilter): boolean {
  const s = queueStatus(t);
  const statusOk = f.status ? s === f.status : f.closed || OPEN_STATUSES.includes(s);
  return statusOk && (!f.type || effectiveType(t) === f.type) && (!f.reason || t.closeReason === f.reason);
}

/** Closed tickets the default view hides, given the other filters. */
export function hiddenClosedCount(tickets: Ticket[], f: QueueFilter): number {
  if (f.status || f.closed) return 0;
  return tickets.filter((t) => isClosed(t) && matchesFilter(t, { ...f, closed: true })).length;
}

/** Link to the Queue with a filter applied, e.g. "/queue?status=Unassigned". */
export function queueLink(f: Partial<QueueFilter>): string {
  const p = new URLSearchParams();
  if (f.status) p.set('status', f.status);
  if (f.type) p.set('type', f.type);
  if (f.reason) p.set('reason', f.reason);
  if (f.closed && !f.status) p.set('closed', 'show');
  const q = p.toString();
  return q ? `/queue?${q}` : '/queue';
}

/** Oldest first; the order the queue uses by default. */
export function oldestFirst(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export interface WorkNext {
  ticket: Ticket;
  /** resume: your own ticket in progress; pick_up: the oldest unassigned ticket. */
  mode: 'resume' | 'pick_up';
}

/** "Work next ticket": resume your oldest in-progress ticket, or else pick up the oldest unassigned one. */
export function nextTicketToWork(tickets: Ticket[]): WorkNext | undefined {
  const oldest = (xs: Ticket[]) => [...xs].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  const mine = oldest(tickets.filter((t) => queueStatus(t) === 'In progress' && t.assignee === DEMO_SPECIALIST));
  if (mine) return { ticket: mine, mode: 'resume' };
  const free = oldest(tickets.filter((t) => queueStatus(t) === 'Unassigned'));
  return free ? { ticket: free, mode: 'pick_up' } : undefined;
}

/** "Resume REQ-1041" or "Pick up REQ-1042". */
export function workNextLabel(w: WorkNext): string {
  return `${w.mode === 'resume' ? 'Resume' : 'Pick up'} ${w.ticket.id}`;
}
