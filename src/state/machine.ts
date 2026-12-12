import type { TicketState } from '../rules/types';

/** Ticket lifecycle. Any transition not listed here is rejected by the reducer. */
export const TRANSITIONS: Record<TicketState, TicketState[]> = {
  open: ['identity_check'],
  identity_check: ['account_setup', 'closed_incomplete'],
  account_setup: ['awaiting_approval', 'finishing', 'closed_incomplete'],
  awaiting_approval: ['account_setup', 'closed_incomplete'],
  finishing: ['closed_complete'],
  closed_complete: [],
  closed_incomplete: [],
};

export function canTransition(from: TicketState, to: TicketState): boolean {
  return TRANSITIONS[from].includes(to);
}

export const STATE_LABELS: Record<TicketState, string> = {
  open: 'Open',
  identity_check: 'Open',
  account_setup: 'Open',
  awaiting_approval: 'Waiting on approval',
  finishing: 'Open',
  closed_complete: 'Closed complete',
  closed_incomplete: 'Closed incomplete',
};

export type QueueStatus = 'Open' | 'Waiting on approval' | 'Closed complete' | 'Closed incomplete';

export function queueStatus(state: TicketState): QueueStatus {
  return STATE_LABELS[state] as QueueStatus;
}
