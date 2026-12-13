// The only place ticket state changes. Every transition goes through `move`, which checks
// the state machine and writes one log entry. Rule logic comes from src/rules.
import { PROCUREMENT_DIRECTORY } from '../fixtures/people';
import { getScenario } from '../fixtures/scenarios';
import { checkAccountPreview, checkCanCloseComplete } from '../rules/guards';
import { currentStage, isClosed, type HumanAction } from '../rules/process';
import { effectiveType, findAccount, requestComment } from '../rules/rules';
import {
  REQUEST_LABELS, REQUEST_TYPE_NAMES, type Actor, type ApprovalItem, type ApprovalKind, type Comment, type Ticket, type TicketState,
} from '../rules/types';
import { DEMO_SPECIALIST, canTransition } from './machine';
import { closeReasonFor } from '../rules/closeReasons';
import { fillTemplate } from '../rules/data/commentTemplates';
import { evaluate, previewFor, ruleContext } from './context';
import { buildInitialState, ticketFromScenario } from './seed';
import type { Action, AppState, LogEntry } from './types';

class Rejection extends Error {}
const reject = (msg: string): never => {
  throw new Rejection(msg);
};

const STATUS_WORD: Record<string, string> = {
  pass: 'Pass',
  fail: 'Fail',
  needs_action: 'Needs action',
  waiting: 'Waiting',
  blocked: 'Blocked',
  not_applicable: 'Not needed',
};

/** Mutable working copy used while applying one action. */
class Draft {
  state: AppState;
  constructor(s: AppState, public at: string) {
    this.state = { ...s, tickets: { ...s.tickets }, log: [...s.log], order: [...s.order] };
  }
  ticket(id: string): Ticket {
    const t = this.state.tickets[id];
    if (!t) reject(`Ticket ${id} does not exist.`);
    return t;
  }
  open(id: string): Ticket {
    const t = this.ticket(id);
    if (isClosed(t)) reject(`${id} is closed and read-only. Closed tickets cannot be reopened; start a new scenario instead.`);
    return t;
  }
  /** A specialist action on an unassigned ticket assigns it to the specialist first (logged). */
  mine(id: string): Ticket {
    const t = this.open(id);
    if (t.assignee) return t;
    const next = { ...t, assignee: DEMO_SPECIALIST };
    this.put(next);
    this.log(this.at, next, 'Specialist', 'Picked up', `Assigned to ${DEMO_SPECIALIST}`);
    return this.state.tickets[id];
  }
  put(t: Ticket) {
    this.state.tickets[t.id] = { ...t, updatedAt: this.at };
  }
  log(at: string, ticket: Ticket | null, actor: Actor, action: string, result: string, ruleId?: string, transition?: LogEntry['transition']) {
    const seq = this.state.nextLogSeq++;
    const entry: LogEntry = {
      id: `LOG-${seq}`,
      seq,
      at,
      ticketId: ticket?.id ?? null,
      label: ticket ? REQUEST_TYPE_NAMES[effectiveType(ticket)] : '—',
      action,
      actor,
      result,
      ruleId,
      transition,
    };
    this.state.log.push(entry);
  }
  comment(t: Ticket, at: string, text: string, source: string, author: Comment['author'] = 'Specialist'): Ticket {
    const c: Comment = { id: `C-${this.state.nextCommentNumber++}`, at, author, text, source };
    return { ...t, comments: [...t.comments, c] };
  }
  /** One state transition = one log entry. */
  move(t: Ticket, to: TicketState, at: string, actor: Actor, action: string, ruleId?: string): Ticket {
    if (!canTransition(t.state, to)) reject(`Transition ${t.state} → ${to} is not allowed.`);
    const closing = to === 'closed_complete' || to === 'closed_incomplete';
    let next: Ticket = { ...t, state: to, closedAtStage: closing ? currentStage(t) : t.closedAtStage, closedAt: closing ? at : t.closedAt, updatedAt: at };
    if (to === 'closed_incomplete' && ruleId) {
      const { hr, dir } = ruleContext(t);
      next = { ...next, closeReason: closeReasonFor(ruleId, t, hr, dir) };
    }
    this.put(next);
    this.log(at, next, actor, action, `${t.state} → ${to}`, ruleId, { from: t.state, to });
    return next;
  }
  /** Log every rule evaluated on entering (or re-evaluating) a stage. */
  logRules(t: Ticket, at: string, only?: string[]) {
    const ev = evaluate(t);
    for (const r of ev.rows) {
      if (r.isHuman || r.result.result === 'not_applicable') continue;
      if (only && !only.includes(r.id)) continue;
      this.log(at, t, 'Rule engine', `${r.id} ${r.name}`, `${STATUS_WORD[r.result.result]}: ${r.result.reason}`, r.id);
    }
  }
  ensureF1(t: Ticket, at: string): Ticket {
    if (t.comments.some((c) => c.source === 'F1')) return t;
    const next = this.comment(t, at, requestComment(t), 'F1');
    this.put(next);
    this.log(at, next, 'Rule engine', 'F1 Request comment', `Posted: "${requestComment(t)}"`, 'F1');
    return next;
  }
}

function hasAction(t: Ticket, type: HumanAction['type']) {
  const ev = evaluate(t);
  const a = ev.actions.find((x) => x.action.type === type);
  if (!a) return undefined;
  if (!a.enabled) reject(a.disabledReason ?? 'This action is not available.');
  return a.action;
}

function approvalText(t: Ticket, kind: ApprovalKind, problem?: string): Pick<ApprovalItem, 'what' | 'justification'> {
  const just = t.necessity ? `Project: ${t.necessity.project}. Reason: ${t.necessity.reason}` : `From the ticket: "${t.description}"`;
  switch (kind) {
    case 'H1':
      return { what: `Extra role: ${t.requestedExtraRoles.join(', ')}`, justification: just };
    case 'H2':
      return { what: `Extra billing/content group: ${t.requestedExtraGroups.join(', ')}`, justification: just };
    case 'H4':
      return { what: `Mirror the access of ${t.mirrorUserEmail}`, justification: just };
    case 'H5':
      return { what: `Department setup: ${problem ?? ''}`.trim(), justification: `Found by R10 during account setup. ${just}` };
  }
}

function apply(d: Draft, action: Exclude<Action, { type: 'CLEAR_ERROR' }>): void {
  const { at } = action;
  switch (action.type) {
    case 'RESET':
      return;
    case 'TOGGLE_PAUSE': {
      d.state.paused = !d.state.paused;
      d.log(at, null, 'Specialist', d.state.paused ? 'Processing paused' : 'Processing resumed', d.state.paused ? 'All actions disabled' : 'Actions enabled');
      return;
    }
    case 'CREATE_TICKET': {
      const sc = getScenario(action.scenarioId) ?? reject(`Unknown scenario ${action.scenarioId}.`);
      const id = `REQ-${d.state.nextTicketNumber++}`;
      const t = { ...ticketFromScenario(sc, id, at), assignee: DEMO_SPECIALIST };
      d.put(t);
      d.state.order.push(id);
      d.log(at, t, 'Rule engine', 'Ticket received from Ticket system', `Created in state open (guided demo: ${sc.title})`);
      d.logRules(t, at);
      return;
    }
    case 'IMPORT_TICKET': {
      if (d.state.tickets[action.ticket.id]) reject(`${action.ticket.id} already exists.`);
      const t = action.ticket;
      d.state.tickets[t.id] = t.imported ? t : { ...t, updatedAt: at };
      d.state.order.push(t.id);
      d.log(at, t, 'Rule engine', 'Ticket received from Ticket system', action.note);
      if (!isClosed(t)) d.logRules(t, at);
      return;
    }
    case 'PICK_UP': {
      const t = d.open(action.ticketId);
      if (t.assignee) reject(`${t.id} is already assigned to ${t.assignee}.`);
      if (t.state === 'awaiting_approval') reject(`${t.id} is waiting on the client team.`);
      d.mine(t.id);
      return;
    }
    case 'CORRECT_TYPE': {
      const t = d.mine(action.ticketId);
      if (t.state !== 'open') reject('The request type can only be corrected at Intake.');
      hasAction(t, 'correct_type') ?? reject('R1 found no contradiction, so there is nothing to correct.');
      const from = REQUEST_TYPE_NAMES[effectiveType(t)];
      const next: Ticket = { ...t, correctedType: action.requestType };
      d.put(next);
      d.log(at, next, 'Specialist', 'R1 Request type corrected', `"${from}" → "${REQUEST_TYPE_NAMES[action.requestType]}"`, 'R1');
      d.logRules(next, at);
      return;
    }
    case 'ADVANCE': {
      const t = d.mine(action.ticketId);
      const ev = evaluate(t);
      if (t.state === 'awaiting_approval') reject('Waiting on client team: decide the item in Approvals.');
      if (t.state === 'finishing') reject('This is the last stage. Use "Close ticket as complete".');
      if (!ev.resolved) reject(ev.blockedReason ?? 'This stage is not resolved yet.');
      if (t.state === 'open') {
        const next = d.move({ ...t, typeConfirmed: true }, 'identity_check', at, 'Specialist', `Request type confirmed: "${REQUEST_TYPE_NAMES[effectiveType(t)]}"`);
        d.logRules(next, at);
      } else if (t.state === 'identity_check') {
        const next = d.move(t, 'account_setup', at, 'Specialist', 'Identity checks passed; moved to Account setup');
        d.logRules(next, at);
      } else if (t.state === 'account_setup') {
        const existing = findAccount(PROCUREMENT_DIRECTORY, t.requester.email)?.roles ?? [];
        const guard = checkAccountPreview(t, previewFor(t), existing);
        if (guard) reject(guard);
        const next = d.move(t, 'finishing', at, 'Specialist', 'Account setup confirmed; moved to Finish');
        d.logRules(next, at);
      }
      return;
    }
    case 'CLOSE_INCOMPLETE': {
      const t = d.mine(action.ticketId);
      const a = hasAction(t, 'close_incomplete') ?? reject('Nothing has failed, so the ticket cannot be closed as incomplete.');
      if (a.type !== 'close_incomplete') return;
      let next = d.ensureF1(t, at);
      next = d.comment(next, at, a.comment, a.ruleId);
      d.put(next);
      d.move(next, 'closed_incomplete', at, 'Specialist', `Closed as incomplete (${a.ruleId} confirmed by specialist)`, a.ruleId);
      return;
    }
    case 'RECORD_NECESSITY': {
      const t = d.mine(action.ticketId);
      if (t.state !== 'account_setup') reject('Project and reason are recorded during Account setup.');
      hasAction(t, 'record_necessity') ?? reject('H3 does not apply to this ticket.');
      const project = action.project.trim();
      const reason = action.reason.trim();
      if (!project || !reason) reject('Enter both the project and the reason.');
      const next = d.comment({ ...t, necessity: { project, reason } }, at, fillTemplate('access-necessity', { project, reason }), 'H3');
      d.put(next);
      d.log(at, next, 'Specialist', 'H3 Access necessity recorded', `Project: ${project}`, 'H3');
      return;
    }
    case 'SET_REQUESTED_DEPARTMENT': {
      const t = d.mine(action.ticketId);
      if (t.state !== 'account_setup') reject('The department is checked during Account setup.');
      hasAction(t, 'set_department') ?? reject('R12 does not apply to this ticket.');
      const dept = action.department.trim();
      if (!dept) reject('Enter the department the user asked for.');
      const next = { ...t, requestedDepartment: dept };
      d.put(next);
      d.log(at, next, 'Specialist', 'Requested department checked', `"${dept}"`, 'R12');
      d.logRules(next, at, ['R12']);
      return;
    }
    case 'REQUEST_APPROVAL':
    case 'NOTIFY_CLIENT_TEAM': {
      const t = d.mine(action.ticketId);
      if (t.state !== 'account_setup') reject('Client team requests are made during Account setup.');
      const a = hasAction(t, action.type === 'REQUEST_APPROVAL' ? 'request_approval' : 'notify_client_team') ?? reject('Nothing needs the client team.');
      const kinds: ApprovalKind[] = a.type === 'request_approval' ? a.kinds : ['H5'];
      const items: ApprovalItem[] = kinds.map((kind) => ({
        id: `APR-${d.state.nextApprovalNumber++}`,
        ticketId: t.id,
        kind,
        status: 'pending',
        createdAt: at,
        ...approvalText(t, kind, a.type === 'notify_client_team' ? a.problem : undefined),
      }));
      const next = { ...t, approvals: [...t.approvals, ...items] };
      const verb = action.type === 'REQUEST_APPROVAL' ? 'Sent for client team approval' : 'Client team notified';
      d.move(next, 'awaiting_approval', at, 'Specialist', `${verb} (${kinds.join(', ')}: ${items.map((i) => i.id).join(', ')})`, kinds[0]);
      return;
    }
    case 'DECIDE_APPROVAL': {
      const owner = Object.values(d.state.tickets).find((x) => x.approvals.some((a) => a.id === action.approvalId));
      if (!owner) reject(`Approval item ${action.approvalId} does not exist.`);
      const t = d.open(owner!.id);
      const item = t.approvals.find((a) => a.id === action.approvalId)!;
      if (item.status !== 'pending') reject(`${item.id} was already ${item.status}.`);
      if (t.state !== 'awaiting_approval') reject(`${t.id} is not waiting on approval.`);
      const reason = action.reason?.trim().replace(/[.\s]+$/, '');
      if (action.decision === 'reject' && !reason) reject('A reason is required to reject.');
      const decided: ApprovalItem = { ...item, status: action.decision === 'approve' ? 'approved' : 'rejected', decidedAt: at, reason };
      let next: Ticket = { ...t, approvals: t.approvals.map((a) => (a.id === item.id ? decided : a)) };
      d.put(next);
      if (action.decision === 'approve') {
        d.log(at, next, 'Client team', `${item.kind} ${item.id} approved`, item.what, item.kind);
        if (!next.approvals.some((a) => a.status === 'pending')) {
          next = d.move(next, 'account_setup', at, 'Client team', 'All client team items decided; back to Account setup');
          d.logRules(next, at, ['R10']);
        }
      } else {
        d.log(at, next, 'Client team', `${item.kind} ${item.id} rejected`, `Reason: ${reason}`, item.kind);
        next = {
          ...next,
          approvals: next.approvals.map((a) => (a.status === 'pending' ? { ...a, status: 'rejected', decidedAt: at, reason: 'Ticket closed after another item was rejected.' } : a)),
        };
        next = d.ensureF1(next, at);
        const vals = { requestNumber: next.id, label: REQUEST_LABELS[effectiveType(next)], item: item.what, reason };
        const text = fillTemplate(item.kind === 'H5' ? 'department-setup-rejected' : 'rejected-by-client-team', vals);
        next = d.comment(next, at, text, item.kind, 'Client team');
        d.put(next);
        d.move(next, 'closed_incomplete', at, 'Client team', `Closed as incomplete after ${item.kind} rejection`, item.kind);
      }
      return;
    }
    case 'POST_REQUEST_COMMENT': {
      const t = d.mine(action.ticketId);
      if (t.state !== 'finishing') reject('The request comment is posted at Finish.');
      hasAction(t, 'post_request_comment') ?? reject('The request comment is already posted.');
      const next = d.comment(t, at, requestComment(t), 'F1');
      d.put(next);
      d.log(at, next, 'Specialist', 'F1 Request comment posted', `"${requestComment(t)}"`, 'F1');
      return;
    }
    case 'REQUEST_GROUP_ADD': {
      const t = d.mine(action.ticketId);
      if (t.state !== 'finishing') reject('The dashboard group add is requested at Finish.');
      hasAction(t, 'request_group_add') ?? reject('No dashboard group add is needed for this ticket.');
      const next = d.comment({ ...t, groupAddRequestedFrom: action.from }, at, fillTemplate('group-add-request', { who: action.from.toLowerCase(), email: t.requester.email }), 'F2');
      d.put(next);
      d.log(at, next, 'Specialist', 'F2 Dashboard group add requested', `Requested from the ${action.from.toLowerCase()}`, 'F2');
      return;
    }
    case 'CLOSE_COMPLETE': {
      const t = d.mine(action.ticketId);
      if (t.state !== 'finishing') reject('A ticket can only close as complete from Finish.');
      const guard = checkCanCloseComplete(t);
      if (guard) reject(guard);
      const text = action.closingComment.trim();
      if (!text) reject('Enter a closing comment.');
      const p = previewFor(t);
      const granted = p ? { roles: p.data.roles, groups: p.data.groups, approvalLimit: p.data.approvalLimit } : undefined;
      const next = d.comment({ ...t, closingComment: text, granted }, at, text, 'Closing comment');
      d.put(next);
      d.move(next, 'closed_complete', at, 'Specialist', 'Closed as complete');
      return;
    }
  }
}

export interface ApplyResult {
  state: AppState;
  error?: string;
}

/** Pure: apply one action and report why it was rejected, if it was. */
export function applyAction(state: AppState, action: Action): ApplyResult {
  if (action.type === 'CLEAR_ERROR') return { state: { ...state, lastError: undefined } };
  if (action.type === 'RESET') return { state: buildInitialState(new Date(action.at)) };
  if (state.paused && action.type !== 'TOGGLE_PAUSE') {
    const error = 'Processing is paused. Turn off "Pause processing" to continue.';
    return { state: { ...state, lastError: { message: error, at: action.at } }, error };
  }
  const d = new Draft({ ...state, lastError: undefined }, action.at);
  try {
    apply(d, action);
    return { state: d.state };
  } catch (e) {
    if (e instanceof Rejection) return { state: { ...state, lastError: { message: e.message, at: action.at } }, error: e.message };
    throw e;
  }
}

export function reducer(state: AppState, action: Action): AppState {
  return applyAction(state, action).state;
}
