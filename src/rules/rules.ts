// Every rule from the specification as a pure function:
//   (ticket, hrRecord, procurementDirectory) => { result, reason, inputs, outputs? }
// The UI never re-implements any of this logic.
import { approvalLimitFor } from './data/approvalLimits';
import { CLIENT_NAME, DEFAULT_LICENSE, entityByName } from './data/entities';
import { contentGroupFor, countryGroupFor, newGroupId } from './data/groups';
import { GENERIC_DEFAULT_ROLE, STANDARD_ROLES } from './data/roles';
import { fillTemplate } from './data/commentTemplates';


export function formatMoney(n: number, currency: string | null | undefined): string {
  return `${n.toLocaleString('en-US')}${currency ? ` ${currency}` : ''}`;
}
import {
  REQUEST_LABELS,
  REQUEST_TYPE_NAMES,
  type ApprovalKind,
  type HrRecord,
  type ProcurementAccount,
  type ProcurementDirectory,
  type RequestType,
  type RuleResult,
  type Ticket,
} from './types';

export type RuleFn = (
  ticket: Ticket,
  hr: HrRecord | undefined,
  directory: ProcurementDirectory,
) => RuleResult;

// ---------- helpers ----------

export function effectiveType(ticket: Ticket): RequestType {
  return ticket.correctedType ?? ticket.selectedType;
}

export function findAccount(directory: ProcurementDirectory, email: string | undefined): ProcurementAccount | undefined {
  if (!email) return undefined;
  const e = email.trim().toLowerCase();
  return directory.find((a) => a.email.toLowerCase() === e);
}

const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase();

/** Lowercase, strip accents, drop apostrophes and spaces, keep hyphens. */
export function loginPart(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’\s]+/g, '')
    .replace(/[^a-z0-9-]/g, '');
}

export function approvalFor(ticket: Ticket, kind: ApprovalKind) {
  // Latest item of that kind wins.
  const items = ticket.approvals.filter((a) => a.kind === kind);
  return items[items.length - 1];
}

function approvalRule(ticket: Ticket, kind: ApprovalKind, what: string): RuleResult {
  const item = approvalFor(ticket, kind);
  const inputs = { requested: what, 'approval item': item ? `${item.id} (${item.status})` : 'none' };
  if (!item) return { result: 'needs_action', reason: 'Client team approval required before this can be granted.', inputs };
  if (item.status === 'pending') return { result: 'waiting', reason: 'Waiting on the client team.', inputs };
  if (item.status === 'approved') return { result: 'pass', reason: 'Approved by the client team.', inputs };
  return { result: 'fail', reason: `Rejected by the client team: ${item.reason ?? ''}`.trim(), inputs };
}

/** Types the records say are possible for this requester. */
export function plausibleTypes(ticket: Ticket, directory: ProcurementDirectory): RequestType[] {
  const account = findAccount(directory, ticket.requester.email);
  if (!account) return ['new_access'];
  if (!account.active) return ['reactivate_account'];
  return ['update_access', 'update_next_approver'];
}

// ---------- Intake ----------

export const R1: RuleFn = (ticket, _hr, directory): RuleResult => {
  const account = findAccount(directory, ticket.requester.email);
  const selected = ticket.selectedType;
  const current = effectiveType(ticket);
  const accountState = account ? (account.active ? 'active' : 'inactive') : 'none';
  const inputs = {
    'Type selected on ticket': REQUEST_TYPE_NAMES[selected],
    'Procurement account': accountState,
    'Ticket text': ticket.description,
  };
  const options = plausibleTypes(ticket, directory);
  const mentionsApprover = /next approver/i.test(ticket.description) || !!ticket.newNextApprover;
  const suggested: RequestType =
    options.length > 1 ? (mentionsApprover ? 'update_next_approver' : 'update_access') : options[0];

  if (options.includes(current)) {
    const reason = ticket.correctedType
      ? `Corrected by specialist from “${REQUEST_TYPE_NAMES[selected]}” to “${REQUEST_TYPE_NAMES[current]}”.`
      : `“${REQUEST_TYPE_NAMES[current]}” is consistent with the records (account: ${accountState}).`;
    return { result: 'pass', reason, inputs, outputs: { type: REQUEST_TYPE_NAMES[current] } };
  }
  const why =
    accountState === 'none'
      ? 'there is no procurement account yet'
      : accountState === 'inactive'
        ? 'the procurement system already has an inactive account'
        : 'the user already has an active account';
  return {
    result: 'needs_action',
    reason: `Contradiction: “${REQUEST_TYPE_NAMES[current]}” was selected, but ${why}. Suggested type: “${REQUEST_TYPE_NAMES[suggested]}”.`,
    inputs,
    outputs: { suggestedType: suggested },
  };
};

// ---------- Identity checks ----------

export const R2: RuleFn = (ticket, hr) => {
  const inputs = { 'Requester email': ticket.requester.email, 'HR record': hr ? (hr.active ? 'active' : 'inactive') : 'not found' };
  if (hr && hr.active) return { result: 'pass', reason: 'Active HR record found.', inputs };
  return { result: 'fail', reason: hr ? 'HR record exists but is inactive.' : 'No HR record found for the requester.', inputs };
};

export const R3: RuleFn = (ticket, hr) => {
  const inputs = { 'Manager on ticket': ticket.managerName, 'Manager in HR record': hr?.managerName ?? null };
  if (!hr) return { result: 'not_applicable', reason: 'Skipped: no HR record to compare against.', inputs };
  const match =
    norm(ticket.managerEmail) === norm(hr.managerEmail) || norm(ticket.managerName) === norm(hr.managerName);
  if (match) return { result: 'pass', reason: 'Manager on the ticket matches the HR record.', inputs };
  return { result: 'fail', reason: `Ticket names ${ticket.managerName}; HR record names ${hr.managerName}.`, inputs };
};

export const R4: RuleFn = (ticket, hr, directory) => {
  const managerEmail = hr?.managerEmail ?? ticket.managerEmail;
  const managerName = hr?.managerName ?? ticket.managerName;
  const account = findAccount(directory, managerEmail);
  const inputs = {
    Manager: managerName,
    'Manager procurement account': account ? (account.active ? 'active' : 'inactive') : 'not found',
  };
  if (!hr) return { result: 'not_applicable', reason: 'Skipped: no HR record.', inputs };
  if (account?.active) return { result: 'pass', reason: 'Manager has an active procurement account.', inputs };
  return { result: 'fail', reason: `${managerName} has no active procurement account.`, inputs };
};

/** The template comment R5 posts, chosen by the first failed identity rule. */
export function identityFailureComment(ticket: Ticket, hr: HrRecord | undefined, directory: ProcurementDirectory): string | undefined {
  const base = { requestNumber: ticket.id, label: REQUEST_LABELS[effectiveType(ticket)], managerOnTicket: ticket.managerName, managerInHr: hr?.managerName };
  if (R2(ticket, hr, directory).result === 'fail') return fillTemplate('no-hr-record', base);
  if (R3(ticket, hr, directory).result === 'fail') return fillTemplate('manager-mismatch', base);
  if (R4(ticket, hr, directory).result === 'fail') return fillTemplate('manager-no-account', base);
  return undefined;
}

export const R5: RuleFn = (ticket, hr, directory) => {
  const failed = [R2, R3, R4]
    .map((fn, i) => ({ id: `R${i + 2}`, r: fn(ticket, hr, directory) }))
    .filter((x) => x.r.result === 'fail')
    .map((x) => x.id);
  const inputs = { 'Failed identity checks': failed.length ? failed : 'none' };
  if (!failed.length) return { result: 'not_applicable', reason: 'All identity checks passed; nothing to close.', inputs };
  const comment = identityFailureComment(ticket, hr, directory) ?? '';
  const template = failed[0] === 'R2' ? 'no-hr-record' : failed[0] === 'R3' ? 'manager-mismatch' : 'manager-no-account';
  return {
    result: 'needs_action',
    reason: `${failed.join(', ')} failed. The ticket must close as incomplete with the template comment. Specialist confirms.`,
    inputs,
    outputs: { comment },
    refs: [{ table: 'comment-templates', rowId: template, label: 'Comment templates: closed incomplete' }],
  };
};

// ---------- Account setup ----------

export const R6: RuleFn = (_ticket, hr) => {
  const inputs = { 'Legal first name': hr?.legalFirstName ?? null, 'Last name': hr?.lastName ?? null };
  if (!hr) return { result: 'blocked', reason: 'Blocked: no HR record.', inputs };
  const login = `${loginPart(hr.legalFirstName)}.${loginPart(hr.lastName)}`;
  return { result: 'pass', reason: `Login name is ${login}.`, inputs, outputs: { loginName: login } };
};

export const R7: RuleFn = (_ticket, hr) => {
  const inputs = { Region: hr?.region ?? null, 'HR title': hr?.title ?? null };
  if (!hr) return { result: 'blocked', reason: 'Blocked: no HR record.', inputs };
  const { limit, currency, row } = approvalLimitFor(hr.region, hr.title);
  if (!row) {
    return {
      result: 'pass',
      reason: `“${hr.title}” does not start with a leadership title, so the approval limit is ${formatMoney(limit, currency)}.`,
      inputs,
      outputs: { approvalLimit: limit, currency },
      refs: [{ table: 'approval-limits', label: 'Approval limits (title gets 0)' }],
    };
  }
  const same = hr.title.trim().toLowerCase() === row.title.toLowerCase();
  return {
    result: 'pass',
    reason: same
      ? `${row.title} in ${hr.region} → approval limit ${formatMoney(row.limit, row.currency)}.`
      : `“${hr.title}” starts with ${row.title}, so in ${hr.region} the approval limit is ${formatMoney(row.limit, row.currency)}.`,
    inputs,
    outputs: { approvalLimit: row.limit, currency: row.currency },
    refs: [{ table: 'approval-limits', rowId: row.id, label: `Approval limits: ${hr.region} ${row.title}` }],
  };
};

export const R8: RuleFn = (ticket, hr) => {
  const company = hr?.company ?? ticket.company;
  const entity = entityByName(company);
  const inputs = { Entity: company };
  if (!entity) return { result: 'blocked', reason: `Blocked: ${company} is not a ${CLIENT_NAME} entity.`, inputs };
  return {
    result: 'pass',
    reason: `Grant ${STANDARD_ROLES.join(', ')}; remove ${GENERIC_DEFAULT_ROLE}.`,
    inputs,
    outputs: { grant: [...STANDARD_ROLES], remove: [GENERIC_DEFAULT_ROLE] },
    refs: [
      ...STANDARD_ROLES.map((id) => ({ table: 'roles' as const, rowId: id, label: `Roles: ${id}` })),
      { table: 'roles', rowId: GENERIC_DEFAULT_ROLE, label: `Roles: ${GENERIC_DEFAULT_ROLE}` },
    ],
  };
};

export const R9: RuleFn = (_ticket, hr) => {
  const inputs = { Entity: hr?.company ?? null, 'Chart of accounts': hr?.chartOfAccounts ?? null };
  if (!hr) return { result: 'blocked', reason: 'Blocked: no HR record.', inputs };
  const entity = entityByName(hr.company);
  return {
    result: 'pass',
    reason: `${DEFAULT_LICENSE} license only; access restricted to ${hr.chartOfAccounts}.`,
    inputs,
    outputs: { license: DEFAULT_LICENSE, accessRestriction: hr.chartOfAccounts },
    refs: entity ? [{ table: 'companies', rowId: entity.code, label: `Companies: ${entity.name}` }] : undefined,
  };
};

/** The department-or-group problem R10 can surface (feeds H5). */
export function departmentProblem(ticket: Ticket, hr: HrRecord | undefined): string | undefined {
  if (!hr) return undefined;
  const entity = entityByName(hr.company);
  if (!entity) return `${hr.company} is not a ${CLIENT_NAME} entity.`;
  if (entity.scopeMethod === 'content_group_by_department' && !contentGroupFor(entity.code, hr.department)) {
    return `Department "${hr.department}" has no content group in ${entity.name}.`;
  }
  if (entity.scopeMethod === 'country_group' && !countryGroupFor(entity.code, hr.country)) {
    return `${hr.country} has no billing security group in ${entity.name}.`;
  }
  void ticket;
  return undefined;
}

export const R10: RuleFn = (ticket, hr) => {
  const inputs = {
    Region: hr?.region ?? null,
    Entity: hr?.company ?? null,
    Department: hr?.department ?? null,
    Country: hr?.country ?? null,
  };
  if (!hr) return { result: 'blocked', reason: 'Blocked: no HR record.', inputs };
  const entity = entityByName(hr.company);
  const entityRef = entity ? [{ table: 'companies' as const, rowId: entity.code, label: `Companies: ${entity.name}` }] : [];
  const problem = departmentProblem(ticket, hr);
  if (problem || !entity) {
    const h5 = approvalFor(ticket, 'H5');
    if (h5?.status === 'approved' && entity) {
      const kind = entity.scopeMethod === 'country_group' ? 'billing' : 'content';
      const group = newGroupId(kind, entity.code, kind === 'billing' ? hr.country : hr.department);
      return { result: 'pass', reason: `Client team set it up: ${group}.`, inputs, outputs: { groups: [group], scope: group }, refs: entityRef };
    }
    if (h5?.status === 'pending') return { result: 'waiting', reason: `${problem} Waiting on the client team.`, inputs, refs: entityRef };
    return { result: 'needs_action', reason: `${problem} The client team must fix this (H5).`, inputs, refs: entityRef };
  }
  if (entity.scopeMethod === 'content_group_by_department') {
    const g = contentGroupFor(entity.code, hr.department)!;
    return {
      result: 'pass',
      reason: `${entity.region}: content group ${g.id} for ${hr.department}.`,
      inputs,
      outputs: { groups: [g.id], scope: g.id },
      refs: [...entityRef, { table: 'groups', rowId: g.id, label: `Groups: ${g.id}` }],
    };
  }
  if (entity.scopeMethod === 'country_group') {
    const g = countryGroupFor(entity.code, hr.country)!;
    return {
      result: 'pass',
      reason: `${entity.region}: one security group for ${hr.country}: ${g.id}.`,
      inputs,
      outputs: { groups: [g.id], scope: g.id },
      refs: [...entityRef, { table: 'groups', rowId: g.id, label: `Groups: ${g.id}` }],
    };
  }
  return {
    result: 'pass',
    reason: `${entity.region}: billing scope restricted by chart of accounts ${hr.chartOfAccounts}.`,
    inputs,
    outputs: { groups: [], scope: `Chart of accounts ${hr.chartOfAccounts}` },
    refs: entityRef,
  };
};

export const R11: RuleFn = (ticket, hr) => {
  const inputs = { 'Requested next approver': ticket.newNextApprover ?? null, 'Manager in HR record': hr?.managerName ?? null };
  if (!hr) return { result: 'blocked', reason: 'Blocked: no HR record.', inputs };
  if (!ticket.newNextApprover) return { result: 'fail', reason: 'No next approver given on the ticket.', inputs };
  if (norm(ticket.newNextApprover) === norm(hr.managerName)) {
    return { result: 'pass', reason: 'Matches the HR manager. Update with no further approval.', inputs, outputs: { nextApprover: hr.managerName } };
  }
  return { result: 'fail', reason: `${ticket.newNextApprover} is not the manager in the HR record (${hr.managerName}).`, inputs, refs: [{ table: 'comment-templates', rowId: 'next-approver-mismatch', label: 'Comment templates: next approver mismatch' }] };
};

export const R12: RuleFn = (ticket, hr) => {
  const inputs = { 'Requested department': ticket.requestedDepartment ?? null, 'Department in HR record': hr?.department ?? null };
  if (!hr) return { result: 'blocked', reason: 'Blocked: no HR record.', inputs };
  if (!ticket.requestedDepartment?.trim()) return { result: 'needs_action', reason: 'Enter the department the user asked for.', inputs };
  if (norm(ticket.requestedDepartment) === norm(hr.department)) {
    return { result: 'pass', reason: 'Matches the HR record. Update with no further approval.', inputs, outputs: { department: hr.department } };
  }
  return {
    result: 'fail',
    reason: `"${ticket.requestedDepartment}" does not match the HR record ("${hr.department}"). The user must get their department updated in the HR system first.`,
    inputs,
    refs: [{ table: 'comment-templates', rowId: 'department-mismatch', label: 'Comment templates: department mismatch' }],
  };
};

// ---------- Human steps (rule functions report their state) ----------

export const H1: RuleFn = (ticket) => {
  if (!ticket.requestedExtraRoles.length) return { result: 'not_applicable', reason: 'No extra roles requested.', inputs: { requested: [] } };
  return {
    ...approvalRule(ticket, 'H1', ticket.requestedExtraRoles.join(', ')),
    refs: ticket.requestedExtraRoles.map((id) => ({ table: 'roles' as const, rowId: id, label: `Roles: ${id}` })),
  };
};

export const H2: RuleFn = (ticket) => {
  if (!ticket.requestedExtraGroups.length) return { result: 'not_applicable', reason: 'No extra groups requested.', inputs: { requested: [] } };
  return {
    ...approvalRule(ticket, 'H2', ticket.requestedExtraGroups.join(', ')),
    refs: ticket.requestedExtraGroups.map((id) => ({ table: 'groups' as const, rowId: id, label: `Groups: ${id}` })),
  };
};

/** H3 applies to update-access requests that add roles or groups. */
export function needsNecessity(ticket: Ticket): boolean {
  return effectiveType(ticket) === 'update_access' && (ticket.requestedExtraGroups.length > 0 || ticket.requestedExtraRoles.length > 0);
}

export const H3: RuleFn = (ticket) => {
  const inputs = { Project: ticket.necessity?.project ?? null, Reason: ticket.necessity?.reason ?? null };
  if (!needsNecessity(ticket)) return { result: 'not_applicable', reason: 'Only for update requests that add access.', inputs };
  if (ticket.necessity) return { result: 'pass', reason: 'Project and reason recorded on the ticket.', inputs };
  return { result: 'needs_action', reason: 'Ask which project the access is for and why the user needs those companies.', inputs };
};

export const H4: RuleFn = (ticket, _hr, directory): RuleResult => {
  if (!ticket.mirrorUserEmail) return { result: 'not_applicable', reason: 'No mirror user requested.', inputs: { 'Mirror user': null } };
  const src = findAccount(directory, ticket.mirrorUserEmail);
  const r = approvalRule(ticket, 'H4', `Mirror ${ticket.mirrorUserEmail}`);
  return { ...r, inputs: { ...r.inputs, 'Mirror user account': src ? src.loginName : 'not found' } };
};

export const H5: RuleFn = (ticket, hr) => {
  const problem = departmentProblem(ticket, hr);
  if (!problem) return { result: 'not_applicable', reason: 'No department or group problem.', inputs: { Problem: null } };
  const r = approvalRule(ticket, 'H5', problem);
  if (r.result === 'needs_action') return { ...r, reason: `${problem} Notify the client team.` };
  if (r.result === 'pass') return { ...r, reason: 'Client team fixed the setup.' };
  return r;
};

// ---------- Finish ----------

export function requestComment(ticket: Ticket): string {
  return fillTemplate('request-comment', { requestNumber: ticket.id, label: REQUEST_LABELS[effectiveType(ticket)] });
}

export const F1: RuleFn = (ticket) => {
  const expected = requestComment(ticket);
  const posted = ticket.comments.some((c) => c.source === 'F1');
  const inputs = { 'Request number': ticket.id, Label: REQUEST_LABELS[effectiveType(ticket)] };
  const refs = [{ table: 'comment-templates' as const, rowId: 'request-comment', label: 'Comment templates: request label comment' }];
  if (posted) return { result: 'pass', reason: `Posted: "${expected}".`, inputs, refs };
  return { result: 'needs_action', reason: `Post the request comment "${expected}".`, inputs, outputs: { comment: expected }, refs };
};

export function needsDashboardGroup(ticket: Ticket): boolean {
  const t = effectiveType(ticket);
  return t === 'new_access' || t === 'reactivate_account';
}

const F2_REFS = [{ table: 'comment-templates' as const, rowId: 'group-add-request', label: 'Comment templates: dashboard group add request' }];

export const F2: RuleFn = (ticket) => {
  const inputs = { 'Request type': REQUEST_TYPE_NAMES[effectiveType(ticket)] };
  if (!needsDashboardGroup(ticket)) return { result: 'not_applicable', reason: 'Only new and reactivated accounts need the SSO dashboard group.', inputs };
  if (ticket.groupAddRequestedFrom) {
    return { result: 'pass', reason: `Requested from the ${ticket.groupAddRequestedFrom.toLowerCase()}.`, inputs, refs: F2_REFS };
  }
  return { result: 'needs_action', reason: 'Ask your supervisor or the client team to add the user to the SSO dashboard group.', inputs, refs: F2_REFS };
};

export const RULE_FNS: Record<string, RuleFn> = { R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, H1, H2, H3, H4, H5, F1, F2 };
