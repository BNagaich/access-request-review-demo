import type { Actor, RequestType, Ticket } from '../rules/types';

export interface LogEntry {
  id: string;
  seq: number;
  at: string;
  ticketId: string | null;
  /** Request label at the time of the entry, e.g. "new access". */
  label: string;
  action: string;
  actor: Actor;
  result: string;
  ruleId?: string;
  /** Set when the entry records a ticket state transition. */
  transition?: { from: string; to: string };
}

export interface AppState {
  tickets: Record<string, Ticket>;
  /** Ticket ids in creation order. */
  order: string[];
  log: LogEntry[];
  paused: boolean;
  nextTicketNumber: number;
  nextApprovalNumber: number;
  nextCommentNumber: number;
  nextLogSeq: number;
  /** Reason the last action was rejected, if it was. */
  lastError?: { message: string; at: string };
}

type At = { at: string };

export type Action =
  | ({ type: 'CREATE_TICKET'; scenarioId: string } & At)
  /** Seed-time only: add a ticket exactly as given (used to build the demo's history). */
  | ({ type: 'IMPORT_TICKET'; ticket: Ticket; note: string } & At)
  | ({ type: 'PICK_UP'; ticketId: string } & At)
  | ({ type: 'CORRECT_TYPE'; ticketId: string; requestType: RequestType } & At)
  | ({ type: 'ADVANCE'; ticketId: string } & At)
  | ({ type: 'CLOSE_INCOMPLETE'; ticketId: string } & At)
  | ({ type: 'RECORD_NECESSITY'; ticketId: string; project: string; reason: string } & At)
  | ({ type: 'SET_REQUESTED_DEPARTMENT'; ticketId: string; department: string } & At)
  | ({ type: 'REQUEST_APPROVAL'; ticketId: string } & At)
  | ({ type: 'NOTIFY_CLIENT_TEAM'; ticketId: string } & At)
  | ({ type: 'DECIDE_APPROVAL'; approvalId: string; decision: 'approve' | 'reject'; reason?: string } & At)
  | ({ type: 'POST_REQUEST_COMMENT'; ticketId: string } & At)
  | ({ type: 'REQUEST_GROUP_ADD'; ticketId: string; from: 'Supervisor' | 'Client team' } & At)
  | ({ type: 'CLOSE_COMPLETE'; ticketId: string; closingComment: string } & At)
  | ({ type: 'TOGGLE_PAUSE' } & At)
  | ({ type: 'RESET' } & At)
  | { type: 'CLEAR_ERROR' };

export type ActionType = Action['type'];
