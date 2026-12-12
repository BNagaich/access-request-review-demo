// Initial demo state: one seeded ticket per scenario, all open.
import { HISTORY, type When } from '../fixtures/history';
import { importedTicket } from '../fixtures/imported';
import { SCENARIOS, type Scenario } from '../fixtures/scenarios';
import type { Ticket } from '../rules/types';
import { applyAction } from './reducer';
import type { Action, AppState } from './types';

export function ticketFromScenario(sc: Scenario, id: string, createdAt: string): Ticket {
  const s = sc.ticket;
  return {
    id,
    createdAt,
    requester: { ...s.requester },
    selectedType: s.selectedType,
    managerName: s.managerName,
    managerEmail: s.managerEmail,
    summary: s.summary,
    description: s.description,
    company: s.company,
    requestedExtraRoles: [...(s.requestedExtraRoles ?? [])],
    requestedExtraGroups: [...(s.requestedExtraGroups ?? [])],
    mirrorUserEmail: s.mirrorUserEmail,
    newNextApprover: s.newNextApprover,
    requestedDepartment: s.requestedDepartment,
    state: 'open',
    updatedAt: createdAt,
    comments: [],
    approvals: [],
    scenarioId: sc.id,
  };
}

export const FIRST_DEMO_TICKET_NUMBER = 1054;

function emptyState(): AppState {
  return { tickets: {}, order: [], log: [], paused: false, nextTicketNumber: FIRST_DEMO_TICKET_NUMBER, nextApprovalNumber: 1, nextCommentNumber: 1, nextLogSeq: 1 };
}

function resolve(when: When, now: Date): string {
  if ('hoursAgo' in when) return new Date(now.getTime() - when.hoursAgo * 3600_000).toISOString();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return new Date(start.getTime() + when.today * (now.getTime() - start.getTime())).toISOString();
}

type SeedEvent = { at: string; order: number; make: (s: AppState) => Action };

/** The demo's starting state: a two-week history replayed through the real reducer, then
 * one open ticket per guided scenario (REQ-1042–REQ-1053). Throws if any step is rejected. */
export function buildInitialState(now: Date = new Date()): AppState {
  const events: SeedEvent[] = [];
  let order = 0;
  const push = (at: string, make: SeedEvent['make']) => events.push({ at, order: order++, make });

  for (const hist of HISTORY) {
    const created = resolve(hist.created, now);
    const sc = { ...SCENARIOS[0], ticket: hist.ticket, id: '' } as Scenario;
    push(created, () => ({ type: 'IMPORT_TICKET', ticket: { ...ticketFromScenario(sc, hist.id, created), scenarioId: undefined }, note: 'Created in state open', at: created }));
    for (const step of hist.steps) {
      const at = resolve(step.at, now);
      const ticketId = hist.id;
      push(at, (s) => {
        switch (step.do) {
          case 'REQUEST_GROUP_ADD':
            return { type: step.do, ticketId, from: step.from, at };
          case 'RECORD_NECESSITY':
            return { type: step.do, ticketId, project: step.project, reason: step.reason, at };
          case 'CLOSE_COMPLETE':
            return { type: step.do, ticketId, closingComment: step.comment, at };
          case 'DECIDE_PENDING': {
            const item = s.tickets[ticketId].approvals.find((a) => a.status === 'pending');
            if (!item) throw new Error(`Seed: ${ticketId} has no pending approval`);
            return { type: 'DECIDE_APPROVAL', approvalId: item.id, decision: step.decision, reason: step.reason, at };
          }
          default:
            return { type: step.do, ticketId, at };
        }
      });
    }
  }
  {
    const created = resolve({ hoursAgo: 14 * 24 }, now);
    const closed = resolve({ hoursAgo: 13.5 * 24 }, now);
    push(created, () => ({ type: 'IMPORT_TICKET', ticket: importedTicket(created, closed), note: 'Imported record: migrated from the previous tracker as already closed', at: created }));
  }
  for (const sc of SCENARIOS) {
    const at = new Date(now.getTime() - sc.seedAgeHours * 3600_000).toISOString();
    push(at, () => ({ type: 'IMPORT_TICKET', ticket: ticketFromScenario(sc, sc.seedTicketId, at), note: 'Created in state open', at }));
  }

  events.sort((a, b) => a.at.localeCompare(b.at) || a.order - b.order);
  let state = emptyState();
  for (const e of events) {
    const action = e.make(state);
    const r = applyAction(state, action);
    if (r.error) throw new Error(`Seed step ${action.type} rejected: ${r.error}`);
    state = r.state;
  }
  // Present tickets in request-number order.
  state = { ...state, order: [...state.order].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) };
  return state;
}
