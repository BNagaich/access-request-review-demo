// Initial demo state: one seeded ticket per scenario, all open.
import { SCENARIOS, type Scenario } from '../fixtures/scenarios';
import { effectiveType } from '../rules/rules';
import { REQUEST_LABELS, type Ticket } from '../rules/types';
import { evaluate } from './context';
import type { AppState, LogEntry } from './types';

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
    comments: [],
    approvals: [],
    scenarioId: sc.id,
  };
}

export const FIRST_DEMO_TICKET_NUMBER = 1054;

export function buildInitialState(now: Date = new Date()): AppState {
  const tickets: Record<string, Ticket> = {};
  const order: string[] = [];
  const log: LogEntry[] = [];
  let seq = 1;
  for (const sc of SCENARIOS) {
    const at = new Date(now.getTime() - sc.seedAgeHours * 3600_000).toISOString();
    const t = ticketFromScenario(sc, sc.seedTicketId, at);
    tickets[t.id] = t;
    order.push(t.id);
    const label = REQUEST_LABELS[effectiveType(t)];
    log.push({ id: `LOG-${seq}`, seq: seq++, at, ticketId: t.id, label, action: 'Ticket received from Ticket system', actor: 'Rule engine', result: 'Created in state open' });
    for (const r of evaluate(t).rows) {
      const word = r.result.result === 'pass' ? 'Pass' : 'Needs action';
      log.push({ id: `LOG-${seq}`, seq: seq++, at, ticketId: t.id, label, action: `${r.id} ${r.name}`, actor: 'Rule engine', result: `${word}: ${r.result.reason}`, ruleId: r.id });
    }
  }
  return {
    tickets,
    order,
    log,
    paused: false,
    nextTicketNumber: FIRST_DEMO_TICKET_NUMBER,
    nextApprovalNumber: 1,
    nextCommentNumber: 1,
    nextLogSeq: seq,
  };
}
