import { describe, expect, it } from 'vitest';
import {
  F1, F2, H1, H2, H3, H4, H5, R1, R10, R11, R12, R2, R3, R4, R5, R6, R7, R8, R9, loginPart,
} from '../../src/rules/rules';
import { APPROVAL_LIMIT_ROWS, UNKNOWN_TITLE_LIMIT, approvalLimitFor, startsWithTitle } from '../../src/rules/data/approvalLimits';
import { GENERIC_DEFAULT_ROLE } from '../../src/rules/data/roles';
import type { ApprovalItem, Ticket } from '../../src/rules/types';
import { AT, DIR, hrFor, hrWith, ticketFor } from './helpers';

const approval = (t: Ticket, kind: ApprovalItem['kind'], status: ApprovalItem['status']): Ticket => ({
  ...t,
  approvals: [{ id: 'APR-1', ticketId: t.id, kind, status, what: 'x', justification: 'y', createdAt: AT, reason: status === 'rejected' ? 'no' : undefined }],
});

describe('R1 request type', () => {
  it('passes when the type matches the records', () => {
    const t = ticketFor('new-access-pass');
    expect(R1(t, hrFor(t), DIR).result).toBe('pass');
  });
  it('flags new access when an inactive account exists and suggests reactivation', () => {
    const t = ticketFor('wrong-type');
    const r = R1(t, hrFor(t), DIR);
    expect(r.result).toBe('needs_action');
    expect(r.outputs?.suggestedType).toBe('reactivate_account');
  });
  it('flags reactivate when no account exists', () => {
    const t = ticketFor('new-access-pass', { selectedType: 'reactivate_account' });
    expect(R1(t, hrFor(t), DIR).outputs?.suggestedType).toBe('new_access');
  });
  it('suggests update next approver from the ticket text for active accounts', () => {
    const t = ticketFor('update-next-approver', { selectedType: 'new_access' });
    expect(R1(t, hrFor(t), DIR).outputs?.suggestedType).toBe('update_next_approver');
  });
  it('passes after the specialist corrects the type', () => {
    const t = ticketFor('wrong-type', { correctedType: 'reactivate_account' });
    const r = R1(t, hrFor(t), DIR);
    expect(r.result).toBe('pass');
    expect(r.reason).toMatch(/Corrected by specialist/);
  });
});

describe('R2 active HR record', () => {
  it('passes with an active record', () => {
    const t = ticketFor('new-access-pass');
    expect(R2(t, hrFor(t), DIR).result).toBe('pass');
  });
  it('fails with no record', () => {
    const t = ticketFor('not-in-hr');
    expect(R2(t, undefined, DIR).result).toBe('fail');
  });
  it('fails with an inactive record', () => {
    const t = ticketFor('new-access-pass');
    expect(R2(t, hrWith({ active: false }), DIR).reason).toMatch(/inactive/);
  });
});

describe('R3 manager match', () => {
  it('passes when names match', () => {
    const t = ticketFor('new-access-pass');
    expect(R3(t, hrFor(t), DIR).result).toBe('pass');
  });
  it('fails on mismatch', () => {
    const t = ticketFor('manager-mismatch');
    expect(R3(t, hrFor(t), DIR).result).toBe('fail');
  });
  it('is case and whitespace insensitive', () => {
    const t = ticketFor('new-access-pass', { managerName: '  rosa KETTERING ', managerEmail: 'other@example.com' });
    expect(R3(t, hrFor(t), DIR).result).toBe('pass');
  });
  it('is skipped with no HR record', () => {
    const t = ticketFor('not-in-hr');
    expect(R3(t, undefined, DIR).result).toBe('not_applicable');
  });
});

describe('R4 manager procurement account', () => {
  it('passes for an active manager account', () => {
    const t = ticketFor('new-access-pass');
    expect(R4(t, hrFor(t), DIR).result).toBe('pass');
  });
  it('fails when the manager has no account', () => {
    const t = ticketFor('manager-no-account');
    expect(R4(t, hrFor(t), DIR).result).toBe('fail');
  });
  it('fails when the manager account is inactive', () => {
    const t = ticketFor('new-access-pass');
    const dir = DIR.map((a) => (a.email === 'rosa.kettering@example.com' ? { ...a, active: false } : a));
    expect(R4(t, hrFor(t), dir).result).toBe('fail');
  });
});

describe('R5 close on failed identity check', () => {
  it('is not needed when everything passes', () => {
    const t = ticketFor('new-access-pass');
    expect(R5(t, hrFor(t), DIR).result).toBe('not_applicable');
  });
  it.each([
    ['not-in-hr', /add you to the HR system/],
    ['manager-mismatch', /correct the manager/],
    ['manager-no-account', /request a procurement account/],
  ])('%s posts the right template comment', (id, text) => {
    const t = ticketFor(id);
    const r = R5(t, hrFor(t), DIR);
    expect(r.result).toBe('needs_action');
    expect(String(r.outputs?.comment)).toMatch(text);
    expect(String(r.outputs?.comment)).toContain(`${t.id} — new access`);
  });
});

describe('R6 login name', () => {
  const t = ticketFor('new-access-pass');
  it.each([
    [{ legalFirstName: 'Jordan', lastName: 'Ellery' }, 'jordan.ellery'],
    [{ legalFirstName: 'Lena', lastName: 'Marchetti-Holm' }, 'lena.marchetti-holm'],
    [{ legalFirstName: 'Grace', lastName: 'van der Berg' }, 'grace.vanderberg'],
    [{ legalFirstName: 'Mei Ling', lastName: 'Okafor' }, 'meiling.okafor'],
    [{ legalFirstName: 'Anne-Sophie', lastName: "O'Rourke" }, 'anne-sophie.orourke'],
    [{ legalFirstName: 'Zoë', lastName: 'Lindqvíst' }, 'zoe.lindqvist'],
  ])('%o → %s', (names, expected) => {
    expect(R6(t, hrWith(names), DIR).outputs?.loginName).toBe(expected);
  });
  it('uses the legal name, not the preferred name', () => {
    expect(R6(t, hrWith({ legalFirstName: 'Robert', preferredName: 'Bob', lastName: 'Ng' }), DIR).outputs?.loginName).toBe('robert.ng');
  });
  it('is blocked without an HR record', () => {
    expect(R6(t, undefined, DIR).result).toBe('blocked');
  });
  it('loginPart strips punctuation', () => {
    expect(loginPart(' Ève ')).toBe('eve');
  });
});

describe('R7 approval limit', () => {
  const t = ticketFor('new-access-pass');
  it.each(APPROVAL_LIMIT_ROWS.map((r) => [r.region, r.title, r.limit, r.currency] as const))('%s %s → %d %s', (region, title, limit, currency) => {
    const r = R7(t, hrWith({ region, title }), DIR);
    expect(r.result).toBe('pass');
    expect(r.outputs).toEqual({ approvalLimit: limit, currency });
    expect(r.refs?.[0]).toMatchObject({ table: 'approval-limits', rowId: `${region}-${title.replace(/ /g, '-')}` });
  });
  it.each(['Coordinator', 'Analyst', 'Senior Analyst', 'Engineer', 'Project Manager', 'Assistant Manager', 'Managerial Analyst', 'Chief Wizard', 'Admin Assistant II'])(
    'individual-contributor or non-leadership title %j gets 0 in the region currency',
    (title) => {
      const r = R7(t, hrWith({ region: 'EMEA', title }), DIR);
      expect(r.outputs).toEqual({ approvalLimit: 0, currency: 'EUR' });
      expect(r.reason).toMatch(/does not start with a leadership title/);
      expect(r.refs?.[0]).toEqual({ table: 'approval-limits', label: 'Approval limits (title gets 0)' });
    },
  );
  it('"Project Manager" gets 0 because it does not start with the leadership word', () => {
    expect(approvalLimitFor('NA', 'Project Manager')).toEqual({ limit: 0, currency: 'USD' });
    expect(R7(t, hrWith({ region: 'NA', title: 'Project Manager' }), DIR).outputs?.approvalLimit).toBe(0);
  });
  it.each([
    ['Director, Finance', 'EMEA-Director', 90000],
    ['Manager - Operations', 'EMEA-Manager', 20000],
    ['senior director of supply', 'EMEA-Senior-Director', 135000],
    ['VP Procurement', 'EMEA-VP', 225000],
    ['  Senior Manager  ', 'EMEA-Senior-Manager', 45000],
  ])('%j starts with a leadership word → %s', (title, rowId, limit) => {
    const r = R7(t, hrWith({ region: 'EMEA', title }), DIR);
    expect(r.outputs?.approvalLimit).toBe(limit);
    expect(r.refs?.[0]).toMatchObject({ rowId });
  });
  it('Admin Assistant is the named exception with a small limit in every region', () => {
    for (const region of ['NA', 'EMEA', 'APAC', 'LATAM'] as const) {
      const { limit, row } = approvalLimitFor(region, 'Admin Assistant');
      expect(row?.match).toBe('exact');
      expect(limit).toBeGreaterThan(0);
      expect(limit).toBeLessThanOrEqual(500);
    }
  });
  it('only leadership titles and Admin Assistant have rows', () => {
    expect(new Set(APPROVAL_LIMIT_ROWS.map((r) => r.title))).toEqual(new Set(['Admin Assistant', 'Manager', 'Senior Manager', 'Director', 'Senior Director', 'VP']));
  });
  it('startsWithTitle needs a whole word', () => {
    expect(startsWithTitle('Managerial', 'Manager')).toBe(false);
    expect(startsWithTitle('Manager', 'Manager')).toBe(true);
    expect(startsWithTitle('VPN Engineer', 'VP')).toBe(false);
  });
  it('is blocked without an HR record', () => {
    expect(R7(t, undefined, DIR).result).toBe('blocked');
  });
  it('a title not in the table gets UNKNOWN_TITLE_LIMIT', () => {
    expect(R7(t, hrWith({ title: 'Chief Wizard' }), DIR).outputs?.approvalLimit).toBe(UNKNOWN_TITLE_LIMIT);
  });
});

describe('R8 standard roles', () => {
  it('grants the company role and removes the generic default', () => {
    const t = ticketFor('new-access-pass');
    const r = R8(t, hrFor(t), DIR);
    expect(r.outputs?.grant).toEqual(['HM_REQUESTER']);
    expect(r.outputs?.remove).toEqual([GENERIC_DEFAULT_ROLE]);
  });
  it('is blocked for an unknown company', () => {
    const t = ticketFor('new-access-pass');
    expect(R8(t, hrWith({ company: 'Not A Real Entity' }), DIR).result).toBe('blocked');
  });
});

describe('R9 license and access restriction', () => {
  it('purchasing license restricted to the chart of accounts', () => {
    const t = ticketFor('new-access-pass');
    const r = R9(t, hrFor(t), DIR);
    expect(r.outputs).toEqual({ license: 'Purchasing', accessRestriction: 'COA-HM2020-4100' });
  });
});

describe('R10 content group and billing scope', () => {
  it('NA and LATAM entities use the chart of accounts; Canada too', () => {
    const t = ticketFor('department-change');
    expect(R10(t, hrFor(t), DIR).outputs?.scope).toBe('Chart of accounts COA-HM1020-2100');
  });
  it('EMEA: content group by department', () => {
    const t = ticketFor('new-access-pass');
    expect(R10(t, hrFor(t), DIR).outputs?.groups).toEqual(['CG-HM2020-FINANCE']);
  });
  it('NA: chart of accounts', () => {
    const t = ticketFor('extra-role');
    const r = R10(t, hrFor(t), DIR);
    expect(r.outputs?.groups).toEqual([]);
    expect(r.outputs?.scope).toBe('Chart of accounts COA-HM1010-2200');
  });
  it('APAC: one country group', () => {
    const t = ticketFor('billing-group');
    expect(R10(t, hrFor(t), DIR).outputs?.groups).toEqual(['BSG-HM3020-PH']);
  });
  it('EMEA department with no content group needs the client team', () => {
    const t = ticketFor('department-problem');
    expect(R10(t, hrFor(t), DIR).result).toBe('needs_action');
    expect(R10(approval(t, 'H5', 'pending'), hrFor(t), DIR).result).toBe('waiting');
    const done = R10(approval(t, 'H5', 'approved'), hrFor(t), DIR);
    expect(done.result).toBe('pass');
    expect(done.outputs?.groups).toEqual(['CG-HM2010-SUSTAINABILITY']);
  });
  it('APAC country with no group needs the client team', () => {
    const t = ticketFor('billing-group');
    expect(R10(t, hrWith({ region: 'APAC', company: 'Halvorsen Medical Sdn. Bhd.', country: 'Vietnam' }), DIR).result).toBe('needs_action');
  });
});

describe('R11 next approver', () => {
  it('passes when it matches the HR manager', () => {
    const t = ticketFor('update-next-approver');
    expect(R11(t, hrFor(t), DIR).result).toBe('pass');
  });
  it('fails on a different person', () => {
    const t = ticketFor('update-next-approver', { newNextApprover: 'Paula Ines' });
    expect(R11(t, hrFor(t), DIR).result).toBe('fail');
  });
  it('fails when no approver is given', () => {
    const t = ticketFor('update-next-approver', { newNextApprover: undefined });
    expect(R11(t, hrFor(t), DIR).result).toBe('fail');
  });
});

describe('R12 department change', () => {
  it('passes when it matches HR (case-insensitive)', () => {
    const t = ticketFor('department-change', { requestedDepartment: ' finance ' });
    expect(R12(t, hrFor(t), DIR).result).toBe('pass');
  });
  it('fails on mismatch and asks for an HR update', () => {
    const t = ticketFor('department-change', { requestedDepartment: 'Marketing' });
    const r = R12(t, hrFor(t), DIR);
    expect(r.result).toBe('fail');
    expect(r.reason).toMatch(/updated in the HR system/);
  });
  it('needs input when empty', () => {
    const t = ticketFor('department-change', { requestedDepartment: '' });
    expect(R12(t, hrFor(t), DIR).result).toBe('needs_action');
  });
});

describe('Human steps H1–H5 report their state', () => {
  it('H1 follows its approval item', () => {
    const t = ticketFor('extra-role');
    expect(H1(t, hrFor(t), DIR).result).toBe('needs_action');
    expect(H1(approval(t, 'H1', 'pending'), hrFor(t), DIR).result).toBe('waiting');
    expect(H1(approval(t, 'H1', 'approved'), hrFor(t), DIR).result).toBe('pass');
    expect(H1(approval(t, 'H1', 'rejected'), hrFor(t), DIR).result).toBe('fail');
    const plain = ticketFor('new-access-pass');
    expect(H1(plain, hrFor(plain), DIR).result).toBe('not_applicable');
  });
  it('H2 applies only with extra groups', () => {
    const t = ticketFor('billing-group');
    expect(H2(t, hrFor(t), DIR).result).toBe('needs_action');
    const plain = ticketFor('new-access-pass');
    expect(H2(plain, hrFor(plain), DIR).result).toBe('not_applicable');
  });
  it('H3 applies to update requests that add access', () => {
    const t = ticketFor('billing-group');
    expect(H3(t, hrFor(t), DIR).result).toBe('needs_action');
    expect(H3({ ...t, necessity: { project: 'p', reason: 'r' } }, hrFor(t), DIR).result).toBe('pass');
    const dept = ticketFor('department-change');
    expect(H3(dept, hrFor(dept), DIR).result).toBe('not_applicable');
  });
  it('H4 applies to mirror requests', () => {
    const t = ticketFor('mirror-user');
    const r = H4(t, hrFor(t), DIR);
    expect(r.result).toBe('needs_action');
    expect(r.inputs['Mirror user account']).toBe('owen.thackeray');
  });
  it('H5 applies when R10 finds a department problem', () => {
    const t = ticketFor('department-problem');
    expect(H5(t, hrFor(t), DIR).result).toBe('needs_action');
    expect(H5(approval(t, 'H5', 'approved'), hrFor(t), DIR).result).toBe('pass');
    const plain = ticketFor('new-access-pass');
    expect(H5(plain, hrFor(plain), DIR).result).toBe('not_applicable');
  });
});

describe('F1 request comment', () => {
  it.each([
    ['new-access-pass', 'new access'],
    ['billing-group', 'update access'],
    ['reactivation', 'reactivate account'],
    ['update-next-approver', 'update next approver'],
  ])('%s uses label "%s"', (id, label) => {
    const t = ticketFor(id);
    const r = F1(t, hrFor(t), DIR);
    expect(r.result).toBe('needs_action');
    expect(r.outputs?.comment).toBe(`${t.id} — ${label}`);
  });
  it('uses the corrected type label', () => {
    const t = ticketFor('wrong-type', { correctedType: 'reactivate_account' });
    expect(F1(t, hrFor(t), DIR).outputs?.comment).toBe(`${t.id} — reactivate account`);
  });
  it('passes once posted', () => {
    const t = ticketFor('new-access-pass');
    const posted = { ...t, comments: [{ id: 'C-1', at: AT, author: 'Specialist' as const, text: 'x', source: 'F1' }] };
    expect(F1(posted, hrFor(t), DIR).result).toBe('pass');
  });
});

describe('F2 dashboard group add', () => {
  it('required for new and reactivated accounts', () => {
    for (const id of ['new-access-pass', 'reactivation']) {
      const t = ticketFor(id);
      expect(F2(t, hrFor(t), DIR).result).toBe('needs_action');
      expect(F2({ ...t, groupAddRequestedFrom: 'Supervisor' }, hrFor(t), DIR).result).toBe('pass');
    }
  });
  it('not needed for updates', () => {
    const t = ticketFor('update-next-approver');
    expect(F2(t, hrFor(t), DIR).result).toBe('not_applicable');
  });
  it('required after correcting a type to reactivation', () => {
    const t = ticketFor('wrong-type', { correctedType: 'reactivate_account' });
    expect(F2(t, hrFor(t), DIR).result).toBe('needs_action');
  });
});
