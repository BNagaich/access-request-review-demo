import { describe, expect, it } from 'vitest';
import type { Ticket } from '../../src/rules/types';
import {
  closeReasonBuckets, computeKpis, doorLine, greeting, isSameLocalDay, oldestPending, queueSummary, reachedStages, ruleChecks,
} from '../../src/state/metrics';
import { buildInitialState } from '../../src/state/seed';
import { ruleContext } from '../../src/state/context';
import { R5 } from '../../src/rules/rules';

const NOW = new Date(2026, 11, 11, 15, 0, 0); // 11 Dec 2026, 15:00 local
const seeded = () => Object.values(buildInitialState(NOW).tickets);

describe('greeting and door line', () => {
  it.each([
    [new Date(2026, 0, 1, 0, 5), 'Good morning'],
    [new Date(2026, 0, 1, 11, 59), 'Good morning'],
    [new Date(2026, 0, 1, 12, 0), 'Good afternoon'],
    [new Date(2026, 0, 1, 17, 59), 'Good afternoon'],
    [new Date(2026, 0, 1, 18, 0), 'Good evening'],
  ])('%s → %s', (d, g) => expect(greeting(d)).toBe(g));
  it('door line handles 0, 1 and many', () => {
    expect(doorLine(0)).toBe('Nobody is waiting at the door right now.');
    expect(doorLine(1)).toBe('1 ticket is waiting at the door.');
    expect(doorLine(6)).toBe('6 tickets are waiting at the door.');
  });
  it('same local day', () => {
    expect(isSameLocalDay(new Date(2026, 11, 11, 0, 1).toISOString(), NOW)).toBe(true);
    expect(isSameLocalDay(new Date(2026, 11, 10, 23, 59).toISOString(), NOW)).toBe(false);
    expect(isSameLocalDay(undefined, NOW)).toBe(false);
  });
});

describe('KPIs from the seeded store', () => {
  it('counts current and today-only figures', () => {
    expect(computeKpis(seeded(), NOW)).toEqual({
      unassigned: 12,
      waiting: 2,
      closedCompleteToday: 2,
      closedIncompleteToday: 1,
      closedCompleteTotal: 5,
      closedIncompleteTotal: 5,
    });
  });
  it('empty store', () => {
    expect(computeKpis([], NOW)).toEqual({ unassigned: 0, waiting: 0, closedCompleteToday: 0, closedIncompleteToday: 0, closedCompleteTotal: 0, closedIncompleteTotal: 0 });
    expect(queueSummary([])).toBe('0 tickets · 0 unassigned · 0 waiting on client team');
  });
  it('queue summary line', () => {
    expect(queueSummary(seeded())).toBe('25 tickets · 12 unassigned · 2 waiting on client team');
  });
});

describe('close reasons', () => {
  it('one of each seeded reason, largest first, percent of closed-incomplete', () => {
    const b = closeReasonBuckets(seeded());
    expect(b.filter((x) => x.count > 0).map((x) => [x.key, x.count, x.percent])).toEqual([
      ['no_hr_record', 1, 20],
      ['manager_mismatch', 1, 20],
      ['manager_no_account', 1, 20],
      ['department_mismatch', 1, 20],
      ['rejected_by_client_team', 1, 20],
    ]);
    expect(b.find((x) => x.key === 'next_approver_mismatch')?.count).toBe(0);
  });
  it('empty', () => {
    expect(closeReasonBuckets([]).every((x) => x.count === 0 && x.percent === 0)).toBe(true);
  });
});

describe('oldest pending items', () => {
  it('lists pending approvals oldest first with age', () => {
    const p = oldestPending(seeded(), NOW);
    expect(p.map((x) => x.ticket.id)).toEqual(['REQ-1036', 'REQ-1037']);
    expect(p[0].ageHours).toBeCloseTo(3.9 * 24, 0);
  });
  it('respects the limit', () => {
    expect(oldestPending(seeded(), NOW, 1)).toHaveLength(1);
  });
});

describe('rule checks', () => {
  it('counts pass and fail per rule across tickets, sorted by failures', () => {
    const rows = ruleChecks(seeded());
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(byId.R3.failed).toBe(1);
    expect(byId.R4.failed).toBe(1);
    expect(byId.R2.failed).toBe(1);
    expect(byId.R12.failed).toBe(1);
    expect([byId.R1.passed, byId.R1.pending]).toEqual([24, 1]); // REQ-1050 still needs its type corrected
    expect(rows.every((r, i) => i === 0 || rows[i - 1].failed >= r.failed)).toBe(true);
    expect(rows.find((r) => r.id === 'H1')).toBeUndefined();
  });
  it('reconciles with the ticket counts', () => {
    const tickets = seeded();
    const rows = Object.fromEntries(ruleChecks(tickets).map((r) => [r.id, r]));
    // Every row adds up.
    for (const r of Object.values(rows)) expect(r.passed + r.failed + r.pending + r.fired, r.id).toBe(r.checked);
    // R1 runs on every ticket.
    expect(rows.R1.checked).toBe(tickets.length);
    // Identity rules run on every ticket that reached identity checks; R3 and R4 skip tickets with no HR record.
    const reachedIdentity = tickets.filter((t) => reachedStages(t).includes('identity'));
    expect(rows.R2.checked).toBe(reachedIdentity.length);
    // R5 fired exactly once per ticket it closed, and is pending on open tickets with a failed identity check.
    const r5Reasons = ['no_hr_record', 'manager_mismatch', 'manager_no_account'];
    const closedByR5 = tickets.filter((t) => t.state === 'closed_incomplete' && r5Reasons.includes(t.closeReason!));
    expect(rows.R5.fired).toBe(closedByR5.length);
    const failingAtIdentity = tickets.filter((t) => {
      const { hr, dir } = ruleContext(t);
      return t.state === 'identity_check' && R5(t, hr, dir).result === 'needs_action';
    });
    expect(rows.R5.pending).toBe(failingAtIdentity.length);
    expect(rows.R5.checked).toBe(closedByR5.length + failingAtIdentity.length);
    // Every closed-incomplete ticket is explained: by R5 firing, by R11/R12 failing, or by a client-team rejection.
    const closedIncomplete = tickets.filter((t) => t.state === 'closed_incomplete');
    const byReason = (k: string) => closedIncomplete.filter((t) => t.closeReason === k).length;
    expect(rows.R5.fired + byReason('department_mismatch') + byReason('next_approver_mismatch') + byReason('rejected_by_client_team')).toBe(closedIncomplete.length);
    expect(rows.R12.failed).toBeGreaterThanOrEqual(byReason('department_mismatch'));
    // Nothing on a closed ticket counts as pending.
    const openOnly = ruleChecks(tickets.filter((t) => t.state !== 'closed_complete' && t.state !== 'closed_incomplete'));
    const all = ruleChecks(tickets);
    expect(all.reduce((n, r) => n + r.pending, 0)).toBe(openOnly.reduce((n, r) => n + r.pending, 0));
  });
  it('only counts stages a ticket has reached', () => {
    const t = { state: 'open' } as Ticket;
    expect(reachedStages(t)).toEqual(['intake']);
    expect(reachedStages({ state: 'awaiting_approval' } as Ticket)).toEqual(['intake', 'identity', 'setup']);
    expect(reachedStages({ state: 'closed_incomplete', closedAtStage: 'identity' } as Ticket)).toEqual(['intake', 'identity']);
  });
});
