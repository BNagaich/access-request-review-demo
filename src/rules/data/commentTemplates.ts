// Every comment the app posts on a ticket. Placeholders are written {likeThis}.
// The rules and the reducer fill these; the Reference screen shows them as written.
export interface CommentTemplate {
  id: string;
  name: string;
  /** Rule or step that posts it. */
  postedBy: string;
  text: string;
}

const HEAD = '{requestNumber} — {label}.';

export const COMMENT_TEMPLATES: CommentTemplate[] = [
  { id: 'request-comment', name: 'Request label comment', postedBy: 'F1', text: '{requestNumber} — {label}' },
  { id: 'no-hr-record', name: 'Closed incomplete: no HR record', postedBy: 'R5 (after R2)', text: `${HEAD} We could not find an active record for you in the HR system. Please ask your HR contact to add you to the HR system, then submit a new request.` },
  { id: 'manager-mismatch', name: 'Closed incomplete: manager mismatch', postedBy: 'R5 (after R3)', text: `${HEAD} The manager on your request ({managerOnTicket}) does not match your manager in the HR system ({managerInHr}). Please correct the manager and submit a new request.` },
  { id: 'manager-no-account', name: 'Closed incomplete: manager has no account', postedBy: 'R5 (after R4)', text: `${HEAD} Your manager ({managerInHr}) does not have an active procurement account. Please ask your manager to request a procurement account, then submit a new request.` },
  { id: 'department-mismatch', name: 'Closed incomplete: department mismatch', postedBy: 'R12', text: `${HEAD} The department you asked for ({requestedDepartment}) does not match the HR system ({departmentInHr}). Please get your department updated in the HR system first, then submit a new request.` },
  { id: 'next-approver-mismatch', name: 'Closed incomplete: next approver mismatch', postedBy: 'R11', text: `${HEAD} The next approver you asked for ({requestedApprover}) is not your manager in the HR system ({managerInHr}). Please submit a new request naming your HR manager.` },
  { id: 'rejected-by-client-team', name: 'Closed incomplete: rejected by the client team', postedBy: 'H1, H2, H4', text: `${HEAD} The client team did not approve "{item}": {reason}. Please submit a new request if anything changes.` },
  { id: 'department-setup-rejected', name: 'Closed incomplete: department setup refused', postedBy: 'H5', text: `${HEAD} The client team could not set up your department: {reason}. Please contact the client team, then submit a new request.` },
  { id: 'access-necessity', name: 'Access necessity recorded', postedBy: 'H3', text: 'Access necessity — project: {project}. Reason: {reason}' },
  { id: 'group-add-request', name: 'Dashboard group add request', postedBy: 'F2', text: 'Asked the {who} to add {email} to the SSO dashboard group.' },
];

export function fillTemplate(id: string, values: Record<string, string | undefined>): string {
  const t = COMMENT_TEMPLATES.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown comment template ${id}`);
  return t.text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '—');
}
