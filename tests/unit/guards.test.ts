import { describe, expect, it } from 'vitest';
import { checkAccountPreview, checkApprovalLimit, checkCanCloseComplete, checkGroupAdd, checkRoleGrant } from '../../src/rules/guards';
import { buildAccountPreview } from '../../src/rules/process';
import { APPROVAL_LIMITS } from '../../src/rules/tables';
import type { ApprovalItem, Ticket } from '../../src/rules/types';
import { AT, DIR, hrFor, ticketFor } from './helpers';

const withApproval = (t: Ticket, kind: ApprovalItem['kind'], status: ApprovalItem['status']): Ticket => ({
  ...t,
  approvals: [{ id: 'APR-9', ticketId: t.id, kind, status, what: '', justification: '', createdAt: AT }],
});

describe('role guard', () => {
  const t = ticketFor('extra-role');
  it('allows the standard role', () => {
    expect(checkRoleGrant(t, 'Rivermoor Co.', ['RIV_REQUESTER'])).toBeNull();
  });
  it('blocks an extra role without approval', () => {
    expect(checkRoleGrant(t, 'Rivermoor Co.', ['RIV_REQUESTER', 'RIV_RECEIVING_CLERK'])).toMatch(/no approved H1/);
  });
  it('blocks an extra role while approval is pending', () => {
    expect(checkRoleGrant(withApproval(t, 'H1', 'pending'), 'Rivermoor Co.', ['RIV_RECEIVING_CLERK'])).not.toBeNull();
  });
  it('allows the requested extra role once H1 is approved', () => {
    expect(checkRoleGrant(withApproval(t, 'H1', 'approved'), 'Rivermoor Co.', ['RIV_REQUESTER', 'RIV_RECEIVING_CLERK'])).toBeNull();
  });
  it('still blocks a role that was not part of the approved request', () => {
    expect(checkRoleGrant(withApproval(t, 'H1', 'approved'), 'Rivermoor Co.', ['RIV_CATALOG_EDITOR'])).not.toBeNull();
  });
});

describe('group guard', () => {
  const t = ticketFor('billing-group');
  it('allows the R10 default', () => {
    expect(checkGroupAdd(t, ['BSG-SAB-SG'], ['BSG-SAB-SG'])).toBeNull();
  });
  it('blocks an extra group without H2', () => {
    expect(checkGroupAdd(t, ['BSG-SAB-SG', 'BSG-RIV-SG'], ['BSG-SAB-SG'])).toMatch(/no approved H2/);
  });
  it('allows the extra group with approved H2', () => {
    expect(checkGroupAdd(withApproval(t, 'H2', 'approved'), ['BSG-SAB-SG', 'BSG-RIV-SG'], ['BSG-SAB-SG'])).toBeNull();
  });
});

describe('approval limit guard', () => {
  it.each(Object.entries(APPROVAL_LIMITS))('%s allows up to %d', (title, max) => {
    expect(checkApprovalLimit(title, max)).toBeNull();
    expect(checkApprovalLimit(title, max + 1)).toMatch(/exceeds/);
  });
  it('unknown title allows nothing above 0', () => {
    expect(checkApprovalLimit('Chief Wizard', 1)).not.toBeNull();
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
    expect(buildAccountPreview(t, hrFor(t), DIR)?.data.roles).toEqual(['RIV_REQUESTER']);
    const ok = withApproval(t, 'H1', 'approved');
    expect(buildAccountPreview(ok, hrFor(ok), DIR)?.data.roles).toEqual(['RIV_REQUESTER', 'RIV_RECEIVING_CLERK']);
  });
  it('a tampered preview is rejected', () => {
    const t = ticketFor('new-access-pass');
    const p = buildAccountPreview(t, hrFor(t), DIR)!;
    expect(checkAccountPreview(t, { ...p, data: { ...p.data, approvalLimit: 999999 } })).toMatch(/exceeds/);
    expect(checkAccountPreview(t, { ...p, data: { ...p.data, roles: [...p.data.roles, 'OAK_CATALOG_EDITOR'] } })).toMatch(/H1/);
    expect(checkAccountPreview(t, { ...p, data: { ...p.data, groups: [...p.data.groups, 'CG-OAK-MARKETING'] } })).toMatch(/H2/);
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
