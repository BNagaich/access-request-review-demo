import { HR_RECORDS, PROCUREMENT_DIRECTORY, findHr } from '../../src/fixtures/people';
import { getScenario } from '../../src/fixtures/scenarios';
import type { HrRecord, Ticket } from '../../src/rules/types';
import { ticketFromScenario } from '../../src/state/seed';

export const DIR = PROCUREMENT_DIRECTORY;
export const AT = '2026-01-01T10:00:00.000Z';

export function ticketFor(scenarioId: string, overrides: Partial<Ticket> = {}): Ticket {
  const sc = getScenario(scenarioId);
  if (!sc) throw new Error(scenarioId);
  return { ...ticketFromScenario(sc, sc.seedTicketId, AT), ...overrides };
}

export function hrFor(t: Ticket): HrRecord | undefined {
  return findHr(t.requester.email);
}

export function hrWith(overrides: Partial<HrRecord>): HrRecord {
  return { ...HR_RECORDS[0], ...overrides };
}
