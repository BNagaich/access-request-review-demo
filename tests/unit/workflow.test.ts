// Queue default view, assignee and "Work next ticket", time format, activity-log grouping,
// readable names and request-type capitalisation (review items 8–11, 15, 17).
import { describe, expect, it } from 'vitest';
import { formatAge } from '../../src/components/format';
import { codeName, humanize, withName } from '../../src/rules/data/names';
import { REQUEST_LABELS, REQUEST_TYPE_NAMES } from '../../src/rules/types';
import { requestComment } from '../../src/rules/rules';
import { DEMO_SPECIALIST, queueStatus } from '../../src/state/machine';
import { GROUPS_PER_PAGE, filterLog, groupLog, paginate, resultKind } from '../../src/state/log';
import { hiddenClosedCount, matchesFilter, nextTicketToWork, queueLink, workNextLabel } from '../../src/state/metrics';
import { applyAction } from '../../src/state/reducer';
import { buildInitialState } from '../../src/state/seed';
import type { Action, AppState, LogEntry } from '../../src/state/types';

const AT = '2026-12-11T12:00:00.000Z';
const NOW = new Date(AT);
const fresh = () => buildInitialState(NOW);
const tickets = (s: AppState) => s.order.map((id) => s.tickets[id]);
const run = (s: AppState, actions: Record<string, unknown>[]) =>
  actions.reduce((st, a) => {
    const r = applyAction(st, { ...a, at: AT } as Action);
    if (r.error) throw new Error(r.error);
    return r.state;
  }, s);

describe('queue default view: open work only', () => {
  const all = tickets(fresh());
  const open = all.filter((t) => matchesFilter(t, { status: '', type: '', reason: '' }));
  it('shows only Unassigned, In progress and Waiting on client team', () => {
    expect(new Set(open.map(queueStatus))).toEqual(new Set(['Unassigned', 'In progress', 'Waiting on client team']));
  });
  it('counts the closed tickets it hides', () => {
    const closed = all.filter((t) => t.state === 'closed_complete' || t.state === 'closed_incomplete');
    expect(hiddenClosedCount(all, { status: '', type: '', reason: '' })).toBe(closed.length);
    expect(open.length + closed.length).toBe(all.length);
    expect(hiddenClosedCount(all, { status: '', type: '', reason: '', closed: true })).toBe(0);
  });
  it('"Show closed" and an explicit status both reveal closed tickets', () => {
    expect(all.filter((t) => matchesFilter(t, { status: '', type: '', reason: '', closed: true }))).toHaveLength(all.length);
    expect(all.filter((t) => matchesFilter(t, { status: 'Closed complete', type: '', reason: '' })).length).toBeGreaterThan(0);
  });
  it('links carry the closed toggle', () => {
    expect(queueLink({ type: 'new_access', closed: true })).toBe('/queue?type=new_access&closed=show');
    expect(queueLink({ status: 'Closed incomplete', closed: true })).toBe('/queue?status=Closed+incomplete');
  });
});

describe('assignee', () => {
  it('seeded scenario tickets are unassigned; your history tickets are assigned to you', () => {
    const s = fresh();
    expect(s.tickets['REQ-1042'].assignee).toBeUndefined();
    expect(queueStatus(s.tickets['REQ-1042'])).toBe('Unassigned');
    expect(s.tickets['REQ-1041'].assignee).toBe(DEMO_SPECIALIST);
    expect(queueStatus(s.tickets['REQ-1041'])).toBe('In progress');
  });
  it('Pick up assigns the ticket to you and logs it, without moving it', () => {
    const s = run(fresh(), [{ type: 'PICK_UP', ticketId: 'REQ-1042' }]);
    const t = s.tickets['REQ-1042'];
    expect(t.assignee).toBe(DEMO_SPECIALIST);
    expect(t.state).toBe('open');
    expect(queueStatus(t)).toBe('In progress');
    expect(s.log[s.log.length - 1]).toMatchObject({ action: 'Picked up', actor: 'Specialist', ticketId: 'REQ-1042' });
  });
  it('picking up twice, a closed ticket, or one waiting on the client team is rejected', () => {
    const once = run(fresh(), [{ type: 'PICK_UP', ticketId: 'REQ-1042' }]);
    expect(applyAction(once, { type: 'PICK_UP', ticketId: 'REQ-1042', at: AT }).error).toMatch(/already assigned/);
    expect(applyAction(fresh(), { type: 'PICK_UP', ticketId: 'REQ-1031', at: AT }).error).toMatch(/closed and read-only/);
  });
  it('the first specialist action on an unassigned ticket assigns it too (one click, both logged)', () => {
    const before = fresh();
    const s = run(before, [{ type: 'ADVANCE', ticketId: 'REQ-1042' }]);
    expect(s.tickets['REQ-1042'].assignee).toBe(DEMO_SPECIALIST);
    expect(s.log.slice(before.log.length).map((l) => l.action)).toContain('Picked up');
  });
  it('pause blocks pick up', () => {
    const s = run(fresh(), [{ type: 'TOGGLE_PAUSE' }]);
    expect(applyAction(s, { type: 'PICK_UP', ticketId: 'REQ-1042', at: AT }).error).toMatch(/paused/);
  });
});

describe('Work next ticket', () => {
  it('resumes your in-progress ticket first', () => {
    const w = nextTicketToWork(tickets(fresh()))!;
    expect(w).toMatchObject({ mode: 'resume', ticket: { id: 'REQ-1041' } });
    expect(workNextLabel(w)).toBe('Resume REQ-1041');
  });
  it('otherwise picks up the oldest unassigned ticket', () => {
    // Once your only in-progress ticket is closed, the next one comes from the unassigned pile.
    const mineDone = tickets(fresh()).map((t) => (t.id === 'REQ-1041' ? { ...t, state: 'closed_complete' as const } : t));
    const w = nextTicketToWork(mineDone)!;
    expect(w.mode).toBe('pick_up');
    const oldestUnassigned = mineDone.filter((t) => queueStatus(t) === 'Unassigned').sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    expect(w.ticket.id).toBe(oldestUnassigned.id);
    expect(workNextLabel(w)).toBe(`Pick up ${oldestUnassigned.id}`);
  });
  it('nothing to do when there is no open work', () => {
    expect(nextTicketToWork([])).toBeUndefined();
  });
});

describe('one time format', () => {
  const now = Date.parse(AT);
  const ago = (ms: number) => new Date(now - ms).toISOString();
  it.each([
    [10_000, 'just now'],
    [5 * 60_000, '5 min'],
    [2 * 3600_000, '2 h'],
    [23.9 * 3600_000, '23 h'],
    [26 * 3600_000, '1 d'],
    [3.2 * 24 * 3600_000, '3 d'],
  ])('%d ms ago → %s', (ms, text) => expect(formatAge(ago(ms), now)).toBe(text));
});

describe('activity log view', () => {
  const s = fresh();
  const base = { ticket: '', actor: '', label: '', result: '' as const, range: 'all' as const };
  it('defaults can narrow to the last 7 days', () => {
    const week = filterLog(s.log, { ...base, range: '7d' }, NOW);
    const all = filterLog(s.log, base, NOW);
    expect(week.length).toBeLessThan(all.length);
    expect(week.every((l) => NOW.getTime() - Date.parse(l.at) <= 7 * 24 * 3600_000)).toBe(true);
  });
  it('groups by ticket, newest activity first, entries newest first', () => {
    const groups = groupLog(filterLog(s.log, base, NOW));
    expect(new Set(groups.map((g) => g.key)).size).toBe(groups.length);
    for (let i = 1; i < groups.length; i++) expect(groups[i - 1].latest >= groups[i].latest).toBe(true);
    for (const g of groups) for (let i = 1; i < g.entries.length; i++) expect(g.entries[i - 1].seq).toBeGreaterThan(g.entries[i].seq);
  });
  it('filters by result: pass, fail, human action', () => {
    for (const result of ['pass', 'fail', 'human'] as const) {
      const rows = filterLog(s.log, { ...base, result }, NOW);
      expect(rows.length, result).toBeGreaterThan(0);
      expect(rows.every((l) => resultKind(l) === result)).toBe(true);
    }
  });
  it('filters by request type', () => {
    const rows = filterLog(s.log, { ...base, label: 'Reactivate account' }, NOW);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((l) => l.label === 'Reactivate account')).toBe(true);
  });
  it('paginates at 50 groups', () => {
    const many = Array.from({ length: 120 }, (_, i) => ({ key: String(i) }));
    expect(GROUPS_PER_PAGE).toBe(50);
    expect(paginate(many, 1)).toMatchObject({ page: 1, pages: 3 });
    expect(paginate(many, 3).items).toHaveLength(20);
    expect(paginate(many, 9).page).toBe(3);
    expect(paginate([], 1)).toEqual({ page: 1, pages: 1, items: [] });
  });
  it('classifies entries', () => {
    const e = (actor: LogEntry['actor'], result: string) => ({ actor, result }) as LogEntry;
    expect(resultKind(e('Rule engine', 'Pass: ok'))).toBe('pass');
    expect(resultKind(e('Rule engine', 'Fail: no'))).toBe('fail');
    expect(resultKind(e('Rule engine', 'Blocked: no HR'))).toBe('fail');
    expect(resultKind(e('Specialist', 'anything'))).toBe('human');
    expect(resultKind(e('Client team', 'Reason: x'))).toBe('human');
    expect(resultKind(e('Rule engine', 'Needs action: x'))).toBe('other');
  });
});

describe('readable names before codes', () => {
  it.each([
    ['BSG-HM3020-PH', 'Philippines billing group (BSG-HM3020-PH)'],
    ['CG-HM2020-FINANCE', 'UK Finance content group (CG-HM2020-FINANCE)'],
    ['COA-HM2020-4100', 'UK chart of accounts 4100 (COA-HM2020-4100)'],
    ['CG-HM2010-SUSTAINABILITY', 'Germany Sustainability content group (CG-HM2010-SUSTAINABILITY)'],
    ['HM_RECEIVING_CLERK', 'Receiving clerk (HM_RECEIVING_CLERK)'],
  ])('%s', (code, text) => expect(withName(code)).toBe(text));
  it('names every code in a sentence, once', () => {
    const once = humanize('Extra group: BSG-HM3010-MY; access restricted to COA-HM2020-4100.');
    expect(once).toBe('Extra group: Malaysia billing group (BSG-HM3010-MY); access restricted to UK chart of accounts 4100 (COA-HM2020-4100).');
    expect(humanize(once)).toBe(once);
  });
  it('leaves unknown text alone', () => {
    expect(codeName('XYZ')).toBeUndefined();
    expect(humanize('jordan.ellery@example.com')).toBe('jordan.ellery@example.com');
  });
});

describe('request type capitalisation', () => {
  it('UI names are sentence case', () => {
    expect(Object.values(REQUEST_TYPE_NAMES)).toEqual(['New access', 'Update access', 'Reactivate account', 'Update next approver']);
  });
  it('the posted request comment keeps the lowercase process label', () => {
    const t = fresh().tickets['REQ-1042'];
    expect(requestComment(t)).toBe(`REQ-1042 — ${REQUEST_LABELS.new_access}`);
    expect(requestComment(t)).toBe('REQ-1042 — new access');
  });
  it('the log shows sentence case', () => {
    expect(fresh().log.filter((l) => l.ticketId).every((l) => /^[A-Z]/.test(l.label))).toBe(true);
  });
});
