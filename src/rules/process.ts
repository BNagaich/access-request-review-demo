// The fixed review process: which decisions belong to each stage, what a stage needs
// before it can move on, and which human actions are available. Pure functions only.
import { getDefinition } from './definitions';
import {
  F1, F2, H1, H2, H3, H4, H5, R1, R10, R11, R12, R2, R3, R4, R5, R6, R7, R8, R9,
  effectiveType, findAccount, formatMoney, identityFailureComment, needsDashboardGroup, requestComment,
  type RuleFn,
} from './rules';
import { GENERIC_DEFAULT_ROLE } from './data/roles';
import { fillTemplate } from './data/commentTemplates';
import {
  REQUEST_LABELS,
  type ApprovalKind,
  type DecisionKind,
  type HrRecord,
  type ProcurementDirectory,
  type Region,
  type RequestType,
  type RuleResult,
  type StageId,
  type Ticket,
  type TicketState,
} from './types';

export interface DecisionRow {
  id: string;
  name: string;
  kind: DecisionKind;
  isHuman: boolean;
  result: RuleResult;
}

export type HumanAction =
  | { type: 'correct_type'; suggested: RequestType }
  | { type: 'close_incomplete'; comment: string; ruleId: string }
  | { type: 'record_necessity' }
  | { type: 'set_department' }
  | { type: 'request_approval'; kinds: ApprovalKind[] }
  | { type: 'notify_client_team'; problem: string }
  | { type: 'post_request_comment'; comment: string }
  | { type: 'request_group_add' }
  | { type: 'close_complete' };

export interface AvailableAction {
  action: HumanAction;
  enabled: boolean;
  disabledReason?: string;
}

export interface StageEvaluation {
  stage: StageId;
  rows: DecisionRow[];
  actions: AvailableAction[];
  /** True when every decision in the stage passed (or is not needed). */
  resolved: boolean;
  /** Why the stage cannot move on, phrased for a disabled button. */
  blockedReason?: string;
}

export const STAGES: { id: StageId; title: string; summary: string }[] = [
  { id: 'intake', title: 'Intake', summary: 'Confirm request type' },
  { id: 'identity', title: 'Identity checks', summary: 'HR record, manager match, manager account' },
  { id: 'setup', title: 'Account setup', summary: 'Login, approval limit, roles, licenses, access scope' },
  { id: 'approvals', title: 'Approvals', summary: 'Client team approval or escalation' },
  { id: 'finish', title: 'Finish', summary: 'Group add request, closing comment, close ticket' },
];

export const STATE_TO_STAGE: Record<Exclude<TicketState, 'closed_complete' | 'closed_incomplete'>, StageId> = {
  open: 'intake',
  identity_check: 'identity',
  account_setup: 'setup',
  awaiting_approval: 'approvals',
  finishing: 'finish',
};

export function currentStage(ticket: Ticket): StageId {
  if (ticket.state === 'closed_complete' || ticket.state === 'closed_incomplete') {
    return ticket.closedAtStage ?? 'finish';
  }
  return STATE_TO_STAGE[ticket.state];
}

export function isClosed(ticket: Ticket): boolean {
  return ticket.state === 'closed_complete' || ticket.state === 'closed_incomplete';
}

/** Every ticket shows all five stages. Approvals is marked "Not needed" when nothing needs the client team. */
export function visibleStages(_ticket?: Ticket) {
  return STAGES;
}

/** Does this ticket need the client team at all (now or later)? */
export function approvalsNeeded(ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): boolean {
  if (ticket.approvals.length > 0 || ticket.state === 'awaiting_approval') return true;
  return setupRows(ticket, hr, dir).some((r) => ['H1', 'H2', 'H4', 'H5'].includes(r.id));
}

/** The stage the "Next stage" button moves to. Approvals is entered by a request, not by Next. */
export const NEXT_STAGE: Partial<Record<StageId, StageId>> = { intake: 'identity', identity: 'setup', setup: 'finish', approvals: 'finish' };

function row(id: string, fn: RuleFn, ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): DecisionRow {
  const def = getDefinition(id);
  return { id, name: def.name, kind: def.kind, isHuman: def.kind === 'Human', result: fn(ticket, hr, dir) };
}

function setupRows(ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): DecisionRow[] {
  const type = effectiveType(ticket);
  const r = (id: string, fn: RuleFn) => row(id, fn, ticket, hr, dir);
  const optional = [r('H5', H5), r('H1', H1), r('H2', H2), r('H4', H4)].filter((x) => x.result.result !== 'not_applicable');
  switch (type) {
    case 'new_access':
    case 'reactivate_account':
      return [r('R6', R6), r('R7', R7), r('R8', R8), r('R9', R9), r('R10', R10), ...optional];
    case 'update_access': {
      const rows: DecisionRow[] = [];
      const h3 = r('H3', H3);
      if (h3.result.result !== 'not_applicable') rows.push(h3);
      if (ticket.requestedDepartment !== undefined) rows.push(r('R12', R12));
      rows.push(r('R10', R10), ...optional);
      return rows;
    }
    case 'update_next_approver':
      return [r('R11', R11)];
  }
}

/** Template comment for a close in Account setup (R11 / R12 failure). */
export function setupFailureComment(ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): { comment: string; ruleId: string } | undefined {
  const base = { requestNumber: ticket.id, label: REQUEST_LABELS[effectiveType(ticket)], managerInHr: hr?.managerName };
  const type = effectiveType(ticket);
  if (type === 'update_next_approver' && R11(ticket, hr, dir).result === 'fail') {
    return {
      ruleId: 'R11',
      comment: fillTemplate('next-approver-mismatch', { ...base, requestedApprover: ticket.newNextApprover ?? 'none given' }),
    };
  }
  if (type === 'update_access' && ticket.requestedDepartment !== undefined && R12(ticket, hr, dir).result === 'fail') {
    return {
      ruleId: 'R12',
      comment: fillTemplate('department-mismatch', { ...base, requestedDepartment: ticket.requestedDepartment, departmentInHr: hr?.department }),
    };
  }
  return undefined;
}

function firstBlocker(rows: DecisionRow[]): string | undefined {
  const r = rows.find((x) => x.result.result !== 'pass' && x.result.result !== 'not_applicable');
  if (!r) return undefined;
  switch (r.result.result) {
    case 'needs_action':
      return `Needs action: ${r.id} ${r.name}`;
    case 'waiting':
      return `Waiting on client team: ${r.id} ${r.name}`;
    case 'fail':
      return `Blocked: ${r.id} failed. ${r.result.reason}`;
    default:
      return `Blocked: ${r.result.reason}`;
  }
}

/** On a closed ticket nothing can still need action: R5 reads "fired" and anything left undone reads "not done". */
function settleClosed(ev: StageEvaluation, ticket: Ticket): StageEvaluation {
  if (!isClosed(ticket)) return ev;
  const rows = ev.rows.map((row) => {
    const res = row.result.result;
    if (row.id === 'R5' && res === 'needs_action' && ticket.state === 'closed_incomplete') {
      return { ...row, result: { ...row.result, result: 'fired' as const, reason: 'Fired: the ticket closed incomplete and the template comment told the user what to fix.' } };
    }
    if (res === 'needs_action' || res === 'waiting') {
      return { ...row, result: { ...row.result, result: 'not_done' as const, reason: `Not done before the ticket closed. ${row.result.reason}` } };
    }
    return row;
  });
  return { ...ev, rows, actions: [], blockedReason: undefined };
}

export function evaluateStage(stage: StageId, ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): StageEvaluation {
  return settleClosed(evaluateOpenStage(stage, ticket, hr, dir), ticket);
}

function evaluateOpenStage(stage: StageId, ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): StageEvaluation {
  const r = (id: string, fn: RuleFn) => row(id, fn, ticket, hr, dir);
  switch (stage) {
    case 'intake': {
      const rows = [r('R1', R1)];
      const res = rows[0].result;
      const actions: AvailableAction[] = [];
      if (res.result === 'needs_action') {
        actions.push({ action: { type: 'correct_type', suggested: res.outputs?.suggestedType as RequestType }, enabled: true });
      }
      const resolved = res.result === 'pass';
      return { stage, rows, actions, resolved, blockedReason: resolved ? undefined : 'Blocked: correct the request type first (R1).' };
    }
    case 'identity': {
      const rows = [r('R2', R2), r('R3', R3), r('R4', R4)];
      const r5 = r('R5', R5);
      const failed = r5.result.result === 'needs_action';
      if (failed) rows.push(r5);
      const actions: AvailableAction[] = [];
      if (failed) {
        actions.push({
          action: { type: 'close_incomplete', ruleId: 'R5', comment: identityFailureComment(ticket, hr, dir) ?? '' },
          enabled: true,
        });
      }
      return {
        stage,
        rows,
        actions,
        resolved: !failed,
        blockedReason: failed ? 'Blocked: an identity check failed. Close the ticket as incomplete (R5).' : undefined,
      };
    }
    case 'setup': {
      const rows = setupRows(ticket, hr, dir);
      const byId = (id: string) => rows.find((x) => x.id === id)?.result.result;
      const actions: AvailableAction[] = [];
      if (byId('H3') === 'needs_action' || (byId('H3') === 'pass' && ticket.state === 'account_setup' && !anyApproval(ticket))) {
        actions.push({ action: { type: 'record_necessity' }, enabled: true });
      }
      if (rows.some((x) => x.id === 'R12')) actions.push({ action: { type: 'set_department' }, enabled: true });
      const h5 = rows.find((x) => x.id === 'H5');
      if (h5?.result.result === 'needs_action') {
        actions.push({ action: { type: 'notify_client_team', problem: h5.result.inputs.requested as string }, enabled: true });
      }
      const kinds = (['H1', 'H2', 'H4'] as ApprovalKind[]).filter((k) => byId(k) === 'needs_action');
      if (kinds.length) {
        const h3Missing = byId('H3') === 'needs_action';
        actions.push({
          action: { type: 'request_approval', kinds },
          enabled: !h3Missing,
          disabledReason: h3Missing ? 'Blocked: record the project and reason first (H3).' : undefined,
        });
      }
      const failure = setupFailureComment(ticket, hr, dir);
      if (failure) actions.push({ action: { type: 'close_incomplete', ...failure }, enabled: true });
      const blocker = firstBlocker(rows);
      return { stage, rows, actions, resolved: !blocker, blockedReason: blocker };
    }
    case 'approvals': {
      const rows: DecisionRow[] = ticket.approvals.map((a) => {
        const def = getDefinition(a.kind);
        const result: RuleResult = {
          result: a.status === 'approved' ? 'pass' : a.status === 'rejected' ? 'fail' : 'waiting',
          reason:
            a.status === 'approved'
              ? 'Approved by the client team.'
              : a.status === 'rejected'
                ? `Rejected by the client team: ${a.reason ?? ''}`
                : 'Waiting on the client team. Open Approvals to act as the client team.',
          inputs: { 'Approval item': a.id, Requested: a.what, Justification: a.justification },
        };
        return { id: a.kind, name: def.name, kind: def.kind, isHuman: true, result };
      });
      const pending = ticket.approvals.some((a) => a.status === 'pending');
      return {
        stage,
        rows,
        actions: [],
        resolved: !pending,
        blockedReason: pending ? 'Waiting on client team: decide the item in Approvals. Approving returns the ticket to Account setup to confirm the account.' : undefined,
      };
    }
    case 'finish': {
      const rows = [r('F1', F1)];
      const f2 = r('F2', F2);
      if (f2.result.result !== 'not_applicable') rows.push(f2);
      const actions: AvailableAction[] = [];
      if (rows[0].result.result === 'needs_action') {
        actions.push({ action: { type: 'post_request_comment', comment: requestComment(ticket) }, enabled: true });
      }
      if (f2.result.result === 'needs_action') actions.push({ action: { type: 'request_group_add' }, enabled: true });
      const blocker = firstBlocker(rows);
      actions.push({ action: { type: 'close_complete' }, enabled: !blocker, disabledReason: blocker ? `${blocker} first.` : undefined });
      return { stage, rows, actions, resolved: !blocker, blockedReason: blocker };
    }
  }
}

function anyApproval(ticket: Ticket): boolean {
  return ticket.approvals.length > 0;
}

// ---------- Account preview ----------

export interface PreviewField {
  label: string;
  value: string;
  setBy: string;
}

export interface AccountPreview {
  mode: 'create' | 'reactivate' | 'update';
  fields: PreviewField[];
  data: { roles: string[]; groups: string[]; defaultGroups: string[]; approvalLimit?: number; title?: string; company: string; region: Region };
}

export function buildAccountPreview(ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): AccountPreview | undefined {
  if (!hr) return undefined;
  const type = effectiveType(ticket);
  const existing = findAccount(dir, ticket.requester.email);
  const h1 = H1(ticket, hr, dir).result;
  const h2 = H2(ticket, hr, dir).result;
  const h4 = H4(ticket, hr, dir).result;
  const r10 = R10(ticket, hr, dir);
  const defaultGroups = (r10.outputs?.groups as string[] | undefined) ?? [];
  const extraRoles = h1 === 'pass' ? ticket.requestedExtraRoles : [];
  const extraGroups = h2 === 'pass' ? ticket.requestedExtraGroups : [];
  const pending = (res: string) => (res === 'waiting' ? 'Pending client team approval' : res === 'fail' ? 'Rejected — not added' : 'Needs client team approval');

  if (type === 'update_next_approver') {
    const r11 = R11(ticket, hr, dir);
    return {
      mode: 'update',
      fields: [
        { label: 'Login name', value: existing?.loginName ?? '—', setBy: 'Procurement system' },
        { label: 'Current next approver', value: existing?.nextApprover ?? '—', setBy: 'Procurement system' },
        { label: 'New next approver', value: r11.result === 'pass' ? String(r11.outputs?.nextApprover) : 'Not set (check failed)', setBy: 'R11' },
      ],
      data: { roles: existing?.roles ?? [], groups: existing?.groups ?? [], defaultGroups: existing?.groups ?? [], company: hr.company, region: hr.region },
    };
  }

  if (type === 'update_access') {
    const fields: PreviewField[] = [{ label: 'Login name', value: existing?.loginName ?? '—', setBy: 'Procurement system' }];
    if (ticket.requestedDepartment !== undefined) {
      const r12 = R12(ticket, hr, dir);
      fields.push({ label: 'Department', value: r12.result === 'pass' ? String(r12.outputs?.department) : `${existing?.department ?? '—'} (unchanged)`, setBy: 'R12' });
    }
    fields.push({ label: 'Content group / billing scope', value: String(r10.outputs?.scope ?? r10.reason), setBy: 'R10' });
    if (ticket.requestedExtraGroups.length) {
      fields.push({ label: 'Groups added', value: h2 === 'pass' ? extraGroups.join(', ') : `${ticket.requestedExtraGroups.join(', ')} — ${pending(h2)}`, setBy: 'H2' });
    }
    if (ticket.requestedExtraRoles.length) {
      fields.push({ label: 'Roles added', value: h1 === 'pass' ? extraRoles.join(', ') : `${ticket.requestedExtraRoles.join(', ')} — ${pending(h1)}`, setBy: 'H1' });
    }
    const baseRoles = existing?.roles ?? [];
    return {
      mode: 'update',
      fields,
      data: {
        roles: [...baseRoles, ...extraRoles],
        groups: [...(existing?.groups ?? []), ...extraGroups],
        defaultGroups: [...(existing?.groups ?? []), ...defaultGroups],
        company: hr.company,
        region: hr.region,
      },
    };
  }

  // new_access / reactivate_account
  const r6 = R6(ticket, hr, dir);
  const r7 = R7(ticket, hr, dir);
  const r8 = R8(ticket, hr, dir);
  const r9 = R9(ticket, hr, dir);
  const standard = (r8.outputs?.grant as string[]) ?? [];
  const fields: PreviewField[] = [
    { label: 'Login name', value: String(r6.outputs?.loginName ?? '—'), setBy: 'R6' },
    { label: 'Status', value: type === 'reactivate_account' ? 'Active (reactivated)' : 'Active (new)', setBy: 'R1' },
    { label: 'Approval limit', value: formatMoney(Number(r7.outputs?.approvalLimit ?? 0), r7.outputs?.currency as string | null), setBy: 'R7' },
    { label: 'Roles granted', value: standard.join(', '), setBy: 'R8' },
    { label: 'Role removed', value: GENERIC_DEFAULT_ROLE, setBy: 'R8' },
    { label: 'License', value: String(r9.outputs?.license ?? '—'), setBy: 'R9' },
    { label: 'Access restriction', value: String(r9.outputs?.accessRestriction ?? '—'), setBy: 'R9' },
    { label: 'Content group / billing scope', value: String(r10.outputs?.scope ?? r10.reason), setBy: r10.result === 'pass' && approvalStatus(ticket, 'H5') === 'approved' ? 'R10 + H5' : 'R10' },
  ];
  if (ticket.requestedExtraRoles.length) {
    fields.push({ label: 'Extra roles', value: h1 === 'pass' ? extraRoles.join(', ') : `${ticket.requestedExtraRoles.join(', ')} — ${pending(h1)}`, setBy: 'H1' });
  }
  if (ticket.requestedExtraGroups.length) {
    fields.push({ label: 'Extra groups', value: h2 === 'pass' ? extraGroups.join(', ') : `${ticket.requestedExtraGroups.join(', ')} — ${pending(h2)}`, setBy: 'H2' });
  }
  if (ticket.mirrorUserEmail) {
    fields.push({ label: 'Mirrored from', value: h4 === 'pass' ? ticket.mirrorUserEmail : `${ticket.mirrorUserEmail} — ${pending(h4)}`, setBy: 'H4' });
  }
  if (needsDashboardGroup(ticket)) {
    fields.push({ label: 'SSO dashboard group', value: ticket.groupAddRequestedFrom ? `Requested from ${ticket.groupAddRequestedFrom.toLowerCase()}` : 'To request at Finish', setBy: 'F2' });
  }
  return {
    mode: type === 'reactivate_account' ? 'reactivate' : 'create',
    fields,
    data: {
      roles: [...standard, ...extraRoles],
      groups: [...defaultGroups, ...extraGroups],
      defaultGroups,
      approvalLimit: r7.outputs?.approvalLimit as number | undefined,
      title: hr.title,
      company: hr.company,
      region: hr.region,
    },
  };
}

function approvalStatus(ticket: Ticket, kind: ApprovalKind) {
  const items = ticket.approvals.filter((a) => a.kind === kind);
  return items[items.length - 1]?.status;
}

// ---------- Stage status for the stepper ----------

export type StageStatus =
  | 'not_started'
  | 'ready'
  | 'needs_action'
  | 'waiting'
  | 'blocked'
  | 'passed'
  | 'stopped'
  | 'not_reached'
  | 'not_needed';

export const STAGE_STATUS_TEXT: Record<StageStatus, string> = {
  not_started: 'Not started',
  ready: 'Ready to continue',
  needs_action: 'Needs action',
  waiting: 'Waiting on client team',
  blocked: 'Check failed',
  passed: 'Passed',
  stopped: 'Stopped here',
  not_reached: 'Not reached',
  not_needed: 'Not needed',
};

/** Status text for one stage: Finish says "Ready to close" rather than "continue". */
export function stageStatusText(stage: StageId, status: StageStatus): string {
  return stage === 'finish' && status === 'ready' ? 'Ready to close' : STAGE_STATUS_TEXT[status];
}

/** Statuses a person can open in the stepper (the stage was reached). */
export function isReachedStatus(status: StageStatus): boolean {
  return !['not_started', 'not_reached', 'not_needed'].includes(status);
}

const ORDER: StageId[] = STAGES.map((s) => s.id);

export function stageStatuses(ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): Record<StageId, StageStatus> {
  const closed = isClosed(ticket);
  const cur = currentStage(ticket);
  const curIdx = ORDER.indexOf(cur);
  const needed = approvalsNeeded(ticket, hr, dir);
  const out = {} as Record<StageId, StageStatus>;
  for (const id of ORDER) {
    if (id === 'approvals' && id !== cur) {
      // Approvals is entered from setup and returns to it, so it is judged by its items, not its position.
      if (!needed) out[id] = 'not_needed';
      else if (ticket.approvals.length && ticket.approvals.every((a) => a.status === 'approved')) out[id] = 'passed';
      else out[id] = closed ? 'not_reached' : 'not_started';
      continue;
    }
    const idx = ORDER.indexOf(id);
    if (idx < curIdx) out[id] = 'passed';
    else if (idx > curIdx) out[id] = closed ? 'not_reached' : 'not_started';
    else if (ticket.state === 'closed_incomplete') out[id] = 'stopped';
    else {
      const ev = evaluateStage(id, ticket, hr, dir);
      const res = ev.rows.map((r) => r.result.result);
      if (ticket.state === 'closed_complete') out[id] = res.includes('not_done') ? 'blocked' : 'passed';
      else if (res.includes('fail') || res.includes('blocked')) out[id] = 'blocked';
      else if (id === 'approvals' || res.includes('waiting')) out[id] = ev.resolved ? 'ready' : 'waiting';
      else out[id] = ev.resolved ? 'ready' : 'needs_action';
    }
  }
  return out;
}
