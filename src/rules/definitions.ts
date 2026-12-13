// Metadata for every decision. Shown on the Reference screen (Rules tab) and in every "Why?" disclosure,
// so both always read from the same source.
import { SCENARIOS } from '../fixtures/scenarios';
import { APPROVAL_LIMIT_RULE_TEXT } from './data/approvalLimits';
import type { RuleDefinition } from './types';

type Def = Omit<RuleDefinition, 'scenarios' | 'exampleTicketId'>;

const DEFS: Def[] = [
  { id: 'R1', name: 'Request type', kind: 'Rule, with human correction', description: 'The type comes from the dropdown on the ticket. If the ticket text or the existing HR or procurement records show the user picked the wrong type, the specialist corrects it and the process continues on the corrected path.', inputs: ['Type selected on ticket', 'Procurement account state', 'Ticket text'], outputs: ['Request type, or a suggested correction'] },
  { id: 'R2', name: 'Requester has an active HR record', kind: 'Rule', description: 'The requester must have an active record in the HR system. Fail → R5.', inputs: ['Requester email', 'HR record'], outputs: ['Pass / fail'] },
  { id: 'R3', name: 'Manager matches HR record', kind: 'Rule', description: 'The manager on the ticket must match the manager in the HR record. Fail → R5.', inputs: ['Manager on ticket', 'Manager in HR record'], outputs: ['Pass / fail'] },
  { id: 'R4', name: 'Manager has an active procurement account', kind: 'Rule', description: "The requester's manager must have an active account in the procurement system. Fail → R5.", inputs: ['Manager', 'Manager procurement account'], outputs: ['Pass / fail'] },
  { id: 'R5', name: 'Close on failed identity check', kind: 'Rule', description: 'If R2, R3 or R4 fails, the ticket is set to "Closed incomplete" with a template comment telling the user what to fix: get added to the HR system, correct the manager, or have the manager request a procurement account. The specialist confirms the close.', inputs: ['Results of R2, R3, R4'], outputs: ['Template comment', 'Closed incomplete'] },
  { id: 'R6', name: 'Login name', kind: 'Rule', description: 'Legal first name + "." + last name, from the HR record. Lowercase; accents removed; spaces and apostrophes removed; hyphens kept.', inputs: ['Legal first name', 'Last name'], outputs: ['Login name'] },
  { id: 'R7', name: 'Approval limit', kind: 'Rule', description: `Looked up from the user's region and HR title in the approval-limit table, in the region's policy currency. ${APPROVAL_LIMIT_RULE_TEXT}`, inputs: ['Region', 'HR title'], outputs: ['Approval limit'] },
  { id: 'R8', name: 'Standard roles', kind: 'Rule', description: 'Grant the standard role from the role table and remove the generic default role.', inputs: ['Entity'], outputs: ['Role granted', 'Role removed'] },
  { id: 'R9', name: 'Default license and access restriction', kind: 'Rule', description: "Purchasing license only; access restricted to the user's chart of accounts.", inputs: ['Entity', 'Chart of accounts'], outputs: ['License', 'Access restriction'] },
  { id: 'R10', name: 'Content group and billing scope by region', kind: 'Rule', description: "Set by the user's legal entity. EMEA entities: content group matched to the user's department. Other entities: restricted by chart of accounts (NA, LATAM), or one billing security group covering the whole country (APAC).", inputs: ['Entity', 'Department', 'Country'], outputs: ['Content group or billing scope'] },
  { id: 'R11', name: 'Next approver update', kind: 'Rule', description: 'The new next approver must match the manager in the HR record. If it matches, update with no further approval. The specialist runs the check.', inputs: ['Requested next approver', 'Manager in HR record'], outputs: ['Next approver'] },
  { id: 'R12', name: 'Department change requested by the user', kind: 'Rule', description: 'The new department must match the HR record. If it matches, update with no further approval. If not, the ticket closes as incomplete and the user is asked to get their department updated in the HR system first.', inputs: ['Requested department', 'Department in HR record'], outputs: ['Department'] },
  { id: 'H1', name: 'Extra roles or permissions', kind: 'Human', description: 'Roles or permissions beyond the standard set need client team approval before they are granted.', inputs: ['Requested roles'], outputs: ['Client team approval item'] },
  { id: 'H2', name: 'Extra content or billing security group', kind: 'Human', description: 'Adding a content group or billing security group beyond the R10 default needs client team approval before it is added.', inputs: ['Requested groups'], outputs: ['Client team approval item'] },
  { id: 'H3', name: 'Access necessity (update requests)', kind: 'Human', description: 'For update requests that add access, the specialist asks which project the access is for and why the user needs those specific companies. The answer is recorded on the ticket.', inputs: ['Project', 'Reason'], outputs: ['Recorded justification'] },
  { id: 'H4', name: 'Mirror-user request', kind: 'Human', description: 'A request to copy another user\'s access needs client team approval.', inputs: ['Mirror user'], outputs: ['Client team approval item'] },
  { id: 'H5', name: 'Department or group problem found during setup', kind: 'Human', description: "If the user's department needs to be added to an entity, content group or billing group, or its details changed, the specialist notifies the client team, who handle it from there. The ticket waits on them.", inputs: ['Problem found by R10'], outputs: ['Client team notification'] },
  { id: 'F1', name: 'Request comment', kind: 'Rule', description: 'Every ticket, on every path, gets a comment with the request number and its label: "new access", "update access", "reactivate account" or "update next approver".', inputs: ['Request number', 'Request type'], outputs: ['Ticket comment'] },
  { id: 'F2', name: 'Dashboard group add', kind: 'Rule (performed by a person)', description: 'Every new and reactivated account needs the user added to the SSO dashboard group so the procurement tile appears. The specialist asks their supervisor or the client team to do it; the app records the request.', inputs: ['Request type'], outputs: ['Recorded group add request'] },
];

export const RULE_DEFINITIONS: RuleDefinition[] = DEFS.map((d) => {
  const scenarios = SCENARIOS.filter((s) => s.rules.includes(d.id));
  return {
    ...d,
    scenarios: scenarios.map((s) => s.id),
    exampleTicketId: scenarios[0]?.seedTicketId ?? 'REQ-1042',
  };
});

export function getDefinition(id: string): RuleDefinition {
  const d = RULE_DEFINITIONS.find((r) => r.id === id);
  if (!d) throw new Error(`Unknown rule ${id}`);
  return d;
}
