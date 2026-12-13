import { describe, expect, it } from 'vitest';
import { checkAccountPreview, checkApprovalLimit, checkCanCloseComplete, checkGroupAdd, checkRoleGrant } from '../../src/rules/guards';
import { buildAccountPreview } from '../../src/rules/process';
import { APPROVAL_LIMIT_ROWS } from '../../src/rules/data/approvalLimits';
import type { ApprovalItem, Ticket } from '../../src/rules/types';
import { AT, DIR, hrFor, ticketFor } from './helpers';

const withApproval = (t: Ticket, kind: ApprovalItem['kind'], status: ApprovalItem['status']): Ticket => ({
  ...t,
  approvals: [{ id: 'APR-9', ticketId: t.id, kind, status, what: '', justification: '', createdAt: AT }],
});

describe('role guard', () => {
  const t = ticketFor('extra-role');
  it('allows the standard role', () => {
    expect(checkRoleGrant(t, ['HM_REQUESTER'])).toBeNull();
  });
  it('blocks an extra role without approval', () => {
    expect(checkRoleGrant(t, ['HM_REQUESTER', 'HM_RECEIVING_CLERK'])).toMatch(/no approved H1/);
  });
  it('blocks an extra role while approval is pending', () => {
    expect(checkRoleGrant(withApproval(t, 'H1', 'pending'), ['HM_RECEIVING_CLERK'])).not.toBeNull();
  });
  it('allows the requested extra role once H1 is approved', () => {
    expect(checkRoleGrant(withApproval(t, 'H1', 'approved'), ['HM_REQUESTER', 'HM_RECEIVING_CLERK'])).toBeNull();
  });
  it('still blocks a role that was not part of the approved request', () => {
    expect(checkRoleGrant(withApproval(t, 'H1', 'approved'), ['HM_CATALOG_EDITOR'])).not.toBeNull();
  });
});

describe('group guard', () => {
  const t = ticketFor('billing-group');
  it('allows the R10 default', () => {
    expect(checkGroupAdd(t, ['BSG-HM3020-PH'], ['BSG-HM3020-PH'])).toBeNull();
  });
  it('blocks an extra group without H2', () => {
    expect(checkGroupAdd(t, ['BSG-HM3020-PH', 'BSG-HM3010-MY'], ['BSG-HM3020-PH'])).toMatch(/no approved H2/);
  });
  it('allows the extra group with approved H2', () => {
    expect(checkGroupAdd(withApproval(t, 'H2', 'approved'), ['BSG-HM3020-PH', 'BSG-HM3010-MY'], ['BSG-HM3020-PH'])).toBeNull();
  });
});

describe('approval limit guard', () => {
  it.each(APPROVAL_LIMIT_ROWS.map((r) => [r.region, r.title, r.limit] as const))('%s %s allows up to %d', (region, title, max) => {
    expect(checkApprovalLimit(region, title, max)).toBeNull();
    expect(checkApprovalLimit(region, title, max + 1)).toMatch(/exceeds/);
  });
  it('unknown title allows nothing above 0', () => {
    expect(checkApprovalLimit('EMEA', 'Chief Wizard', 1)).not.toBeNull();
  });
  it.each(['Analyst', 'Senior Analyst', 'Engineer', 'Coordinator', 'Project Manager'])('%s allows nothing above 0', (title) => {
    expect(checkApprovalLimit('EMEA', title, 0)).toBeNull();
    expect(checkApprovalLimit('EMEA', title, 5000)).toMatch(/exceeds the table value 0/);
  });
  it('a title starting with a leadership word uses that row', () => {
    expect(checkApprovalLimit('NA', 'Director, Finance', 100000)).toBeNull();
    expect(checkApprovalLimit('NA', 'Director, Finance', 100001)).toMatch(/exceeds/);
  });
  it('the limit is per region: an NA Director limit is too high for LATAM', () => {
    expect(checkApprovalLimit('LATAM', 'Director', 100000)).toMatch(/exceeds/);
  });
});

describe('account preview passes its own guards', () => {
  it.each(['new-access-pass', 'extra-role', 'billing-group', 'mirror-user', 'reactivation'])('%s', (id) => {
    const t = ticketFor(id);
    const p = buildAccountPreview(t, hrFor(t), DIR);
    expect(checkAccountPreview(t, p)).toBeNull();
  });
  it('preview excludes extras until approved', () => {
    const t = ticketFor('extra-role');
    expect(buildAccountPreview(t, hrFor(t), DIR)?.data.roles).toEqual(['HM_REQUESTER']);
    const ok = withApproval(t, 'H1', 'approved');
    expect(buildAccountPreview(ok, hrFor(ok), DIR)?.data.roles).toEqual(['HM_REQUESTER', 'HM_RECEIVING_CLERK']);
  });
  it('a tampered preview is rejected', () => {
    const t = ticketFor('new-access-pass');
    const p = buildAccountPreview(t, hrFor(t), DIR)!;
    expect(checkAccountPreview(t, { ...p, data: { ...p.data, approvalLimit: 999999 } })).toMatch(/exceeds/);
    expect(checkAccountPreview(t, { ...p, data: { ...p.data, roles: [...p.data.roles, 'HM_CATALOG_EDITOR'] } })).toMatch(/H1/);
    expect(checkAccountPreview(t, { ...p, data: { ...p.data, groups: [...p.data.groups, 'CG-HM2020-MARKETING'] } })).toMatch(/H2/);
  });
});

describe('close-complete guard', () => {
  const f1 = { id: 'C-1', at: AT, author: 'Specialist' as const, text: 'x', source: 'F1' };
  it('requires F1', () => {
    expect(checkCanCloseComplete(ticketFor('update-next-approver'))).toMatch(/F1/);
    expect(checkCanCloseComplete(ticketFor('update-next-approver', { comments: [f1] }))).toBeNull();
  });
  it('requires F2 for new and reactivated accounts', () => {
    expect(checkCanCloseComplete(ticketFor('new-access-pass', { comments: [f1] }))).toMatch(/F2/);
    expect(checkCanCloseComplete(ticketFor('new-access-pass', { comments: [f1], groupAddRequestedFrom: 'Supervisor' }))).toBeNull();
  });
});
