import type { Ticket, TicketState } from '../rules/types';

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

/** Queue status shown in pills, filters and the distribution chart, in workflow order. */
export const QUEUE_STATUSES = ['Unassigned', 'In progress', 'Waiting on client team', 'Closed complete', 'Closed incomplete'] as const;
export type QueueStatus = (typeof QUEUE_STATUSES)[number];

/** "Unassigned" = open and nobody has acted on it yet (no type correction, not past Intake). */
export function queueStatus(ticket: Pick<Ticket, 'state' | 'correctedType'>): QueueStatus {
  switch (ticket.state) {
    case 'open':
      return ticket.correctedType ? 'In progress' : 'Unassigned';
    case 'awaiting_approval':
      return 'Waiting on client team';
    case 'closed_complete':
      return 'Closed complete';
    case 'closed_incomplete':
      return 'Closed incomplete';
    default:
      return 'In progress';
  }
}
