// Why a ticket closed incomplete. Derived by the rules, stored on the ticket when it closes.
import { R2, R3, R4 } from './rules';
import type { HrRecord, ProcurementDirectory, Ticket } from './types';

export type CloseReason =
  | 'no_hr_record'
  | 'manager_mismatch'
  | 'manager_no_account'
  | 'department_mismatch'
  | 'next_approver_mismatch'
  | 'rejected_by_client_team';

export const CLOSE_REASONS: { key: CloseReason; label: string; ruleIds: string[]; banner: string }[] = [
  { key: 'no_hr_record', label: 'No HR record', ruleIds: ['R2', 'R5'], banner: "there's no active HR record for the requester." },
  { key: 'manager_mismatch', label: 'Manager mismatch', ruleIds: ['R3', 'R5'], banner: "the manager on the ticket doesn't match the HR record." },
  { key: 'manager_no_account', label: 'Manager has no account', ruleIds: ['R4', 'R5'], banner: "the manager doesn't have a procurement account." },
  { key: 'department_mismatch', label: 'Department mismatch', ruleIds: ['R12'], banner: "the department asked for doesn't match the HR record." },
  { key: 'next_approver_mismatch', label: 'Next approver mismatch', ruleIds: ['R11'], banner: "the next approver asked for isn't the manager in the HR record." },
  { key: 'rejected_by_client_team', label: 'Rejected by client team', ruleIds: ['H1', 'H2', 'H4', 'H5'], banner: "the client team didn't approve the request." },
];

/** Reason for a close triggered by `ruleId` (R5, R11, R12) or by a client-team rejection. */
export function closeReasonFor(ruleId: string, ticket: Ticket, hr: HrRecord | undefined, dir: ProcurementDirectory): CloseReason {
  if (ruleId === 'R12') return 'department_mismatch';
  if (ruleId === 'R11') return 'next_approver_mismatch';
  if (ruleId === 'R5') {
    if (R2(ticket, hr, dir).result === 'fail') return 'no_hr_record';
    if (R3(ticket, hr, dir).result === 'fail') return 'manager_mismatch';
    return 'manager_no_account';
  }
  void R4;
  return 'rejected_by_client_team';
}
