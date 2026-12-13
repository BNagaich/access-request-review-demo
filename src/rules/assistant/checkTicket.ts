// Rules assistant, mode 1: check a ticket. Advisory only — reads a ticket, never changes it.
// Every line cites the rule it came from. No AI: it re-runs the same rule functions and guards.
import { checkApprovalLimit, checkGroupAdd, checkRoleGrant } from '../guards';
import { STAGES, currentStage, evaluateStage, isClosed, type AvailableAction } from '../process';
import { F1, R10, effectiveType, findAccount, formatMoney, needsDashboardGroup } from '../rules';
import { approvalLimitFor } from '../data/approvalLimits';
import { REQUEST_LABELS, REQUEST_TYPE_NAMES, type HrRecord, type ProcurementDirectory, type RefLink, type StageId, type Ticket } from '../types';

export interface CheckLine {
  ruleId: string;
  text: string;
  stage?: StageId;
  /** True when the line comes from a stage the ticket hasn't reached yet. */
  later?: boolean;
  refs: RefLink[];
}

export interface CheckReport {
  ticketId: string;
  headline: string;
  passes: CheckLine[];
  fails: CheckLine[];
  human: CheckLine[];
  inconsistencies: CheckLine[];
  next: { text: string; ruleIds: string[] };
}

const ruleRef = (id: string): RefLink => ({ table: 'rules', rowId: id, label: `${id} in Reference` });

const ACTION_TEXT: Record<AvailableAction['action']['type'], (a: AvailableAction['action']) => [string, string[]]> = {
  correct_type: (a) => [`Correct the request type to “${a.type === 'correct_type' ? REQUEST_TYPE_NAMES[a.suggested] : ''}” at Intake.`, ['R1']],
  close_incomplete: (a) => [`Close the ticket as incomplete; the template comment tells the user what to fix.`, [a.type === 'close_incomplete' ? a.ruleId : 'R5']],
  record_necessity: () => ['Ask which project the access is for and why, and record it on the ticket.', ['H3']],
  set_department: () => ['Check the requested department against the HR record.', ['R12']],
  notify_client_team: () => ['Notify the client team about the department or group problem; the ticket then waits on them.', ['H5']],
  request_approval: (a) => ['Send the extra items to the client team for approval.', a.type === 'request_approval' ? a.kinds : []],
  post_request_comment: () => ['Post the request comment with the request number and label.', ['F1']],
  request_group_add: () => ['Ask your supervisor or the client team to add the user to the SSO dashboard group.', ['F2']],
  close_complete: () => ['Close the ticket as complete with a closing comment.', ['F1', 'F2']],
};

const PRIORITY: AvailableAction['action']['type'][] = [
  'close_incomplete', 'correct_type', 'record_necessity', 'notify_client_team', 'request_approval', 'post_request_comment', 'request_group_add', 'close_complete',
];

const ORDER: StageId[] = ['intake', 'identity', 'setup', 'finish'];

export function checkTicket(ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): CheckReport {
  const report: CheckReport = { ticketId: ticket.id, headline: '', passes: [], fails: [], human: [], inconsistencies: [], next: { text: '', ruleIds: [] } };
  const cur = currentStage(ticket);
  const curIdx = ORDER.indexOf(cur === 'approvals' ? 'setup' : cur);
  // Closed tickets: only the stages they went through. Open tickets: every stage, later ones marked.
  const stages = isClosed(ticket) ? ORDER.slice(0, curIdx + 1) : ORDER;

  const undone: CheckLine[] = [];
  for (const stage of stages) {
    const later = ORDER.indexOf(stage) > curIdx;
    const title = STAGES.find((s) => s.id === stage)!.title;
    for (const row of evaluateStage(stage, ticket, hr, dir).rows) {
      const r = row.result;
      if (r.result === 'not_applicable') continue;
      const line: CheckLine = { ruleId: row.id, stage, later, text: `${row.name}: ${r.reason}${later ? ` (later, at ${title})` : ''}`, refs: [ruleRef(row.id), ...(r.refs ?? [])] };
      if (r.result === 'pass' || r.result === 'fired') report.passes.push(line);
      else if (r.result === 'fail' || r.result === 'blocked') report.fails.push(line);
      // A closed ticket can't still need a person: anything left undone is an inconsistency (below).
      else if (r.result === 'not_done') undone.push(line);
      else report.human.push(line);
    }
  }

  // Inconsistencies: states the app's guards normally make impossible.
  const flag = (ruleId: string, text: string) => report.inconsistencies.push({ ruleId, text, refs: [ruleRef(ruleId)] });
  if (ticket.state === 'closed_complete' || ticket.state === 'closed_incomplete') {
    if (F1(ticket, hr, dir).result !== 'pass') flag('F1', `Closed ${ticket.state === 'closed_complete' ? 'complete' : 'incomplete'} without the request comment (“${ticket.id} — ${REQUEST_LABELS[effectiveType(ticket)]}”).`);
  }
  if (ticket.state === 'closed_complete') {
    if (needsDashboardGroup(ticket) && !ticket.groupAddRequestedFrom) {
      flag('F2', `${effectiveType(ticket) === 'reactivate_account' ? 'Reactivation' : 'New account'} closed without the SSO dashboard group-add request.`);
    }
    if (ticket.approvals.some((a) => a.status !== 'approved')) flag('H1', 'Closed complete while a client-team item was pending or rejected.');
    if (ticket.granted) {
      const existing = findAccount(dir, ticket.requester.email);
      const roleErr = checkRoleGrant(ticket, ticket.granted.roles, existing?.roles ?? []);
      if (roleErr) {
        const extra = ticket.granted.roles.filter((r) => !(existing?.roles ?? []).includes(r) && r !== 'HM_REQUESTER');
        report.inconsistencies.push({
          ruleId: 'H1',
          text: `Extra role ${extra.join(', ')} was granted without an approved H1 item.`,
          refs: [ruleRef('H1'), ...extra.map((id) => ({ table: 'roles' as const, rowId: id, label: `Roles: ${id}` }))],
        });
      }
      const defaults = [...((R10(ticket, hr, dir).outputs?.groups as string[] | undefined) ?? []), ...(existing?.groups ?? [])];
      if (checkGroupAdd(ticket, ticket.granted.groups, defaults)) flag('H2', `A group beyond the R10 default was added without an approved H2 item (${ticket.granted.groups.filter((g) => !defaults.includes(g)).join(', ')}).`);
      if (hr && ticket.granted.approvalLimit !== undefined) {
        const err = checkApprovalLimit(hr.region, hr.title, ticket.granted.approvalLimit);
        if (err) {
          const allowed = approvalLimitFor(hr.region, hr.title);
          flag('R7', `Approval limit ${formatMoney(ticket.granted.approvalLimit, allowed.currency)} was granted, but R7 allows ${formatMoney(allowed.limit, allowed.currency)} for “${hr.title}” in ${hr.region}.`);
        }
      }
    }
  }

  // Steps never done before closing that no check above already explains.
  for (const line of undone) {
    if (!report.inconsistencies.some((i) => i.ruleId === line.ruleId)) {
      report.inconsistencies.push({ ...line, text: `${line.text.replace(/^[^:]+: /, '')}` });
    }
  }

  // Next correct action.
  if (isClosed(ticket)) {
    report.next = report.inconsistencies.length
      ? { text: 'Closed tickets can’t be reopened. Raise the inconsistencies below with your supervisor; if access must change, the user submits a new request.', ruleIds: [] }
      : { text: 'Nothing to do: the ticket is closed and everything checks out.', ruleIds: [] };
  } else if (ticket.state === 'awaiting_approval') {
    const p = ticket.approvals.find((a) => a.status === 'pending');
    report.next = { text: `Wait for the client team to decide ${p?.id ?? 'the pending item'} (${p?.kind ?? ''}: ${p?.what ?? ''}).`, ruleIds: p ? [p.kind] : [] };
  } else {
    const ev = evaluateStage(cur, ticket, hr, dir);
    const pick = PRIORITY.map((t) => ev.actions.find((a) => a.action.type === t && a.enabled)).find(Boolean);
    if (pick && !(pick.action.type === 'close_complete' && !ev.resolved)) {
      const [text, ruleIds] = ACTION_TEXT[pick.action.type](pick.action);
      report.next = { text, ruleIds };
    } else if (ev.resolved && cur !== 'finish') {
      const nextStage = { intake: 'Identity checks', identity: 'Account setup', setup: 'Finish' }[cur as 'intake' | 'identity' | 'setup'];
      report.next = { text: `Everything at ${STAGES.find((s) => s.id === cur)!.title} passed. Move on to ${nextStage}.`, ruleIds: [] };
    } else {
      report.next = { text: ev.blockedReason ?? 'Review the stage.', ruleIds: [] };
    }
  }

  const n = (x: number, one: string, many: string) => `${x} ${x === 1 ? one : many}`;
  report.headline = `${ticket.id}: ${n(report.passes.length, 'check passes', 'checks pass')}, ${n(report.fails.length, 'fails', 'fail')}, ${n(report.human.length, 'item needs', 'items need')} a person${
    report.inconsistencies.length ? `, ${n(report.inconsistencies.length, 'inconsistency', 'inconsistencies')} found` : ''
  }.`;
  return report;
}
