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

/** The one specialist in this demo. */
export const DEMO_SPECIALIST = 'You (demo specialist)';

/** Open work: what the queue shows by default. */
export const OPEN_STATUSES: QueueStatus[] = ['Unassigned', 'In progress', 'Waiting on client team'];

/** "Unassigned" = open and nobody has picked it up. Picking it up, or any specialist action, assigns it. */
export function queueStatus(ticket: Pick<Ticket, 'state' | 'assignee'>): QueueStatus {
  switch (ticket.state) {
    case 'awaiting_approval':
      return 'Waiting on client team';
    case 'closed_complete':
      return 'Closed complete';
    case 'closed_incomplete':
      return 'Closed incomplete';
    default:
      return ticket.assignee ? 'In progress' : 'Unassigned';
  }
}
