// Domain types shared by rules, state and UI. All data in this app is fictional.

export type RequestType =
  | 'new_access'
  | 'update_access'
  | 'reactivate_account'
  | 'update_next_approver';

export const REQUEST_TYPES: RequestType[] = [
  'new_access',
  'update_access',
  'reactivate_account',
  'update_next_approver',
];

/** The lowercase label the process requires in the posted F1 request comment. Use it only there. */
export const REQUEST_LABELS: Record<RequestType, string> = {
  new_access: 'new access',
  update_access: 'update access',
  reactivate_account: 'reactivate account',
  update_next_approver: 'update next approver',
};

/** How request types are shown everywhere in the UI: sentence case. */
export const REQUEST_TYPE_NAMES: Record<RequestType, string> = {
  new_access: 'New access',
  update_access: 'Update access',
  reactivate_account: 'Reactivate account',
  update_next_approver: 'Update next approver',
};

export type Region = 'EMEA' | 'NA' | 'APAC' | 'LATAM';

export type TicketState =
  | 'open'
  | 'identity_check'
  | 'account_setup'
  | 'awaiting_approval'
  | 'finishing'
  | 'closed_complete'
  | 'closed_incomplete';

export type StageId = 'intake' | 'identity' | 'setup' | 'approvals' | 'finish';

export type Actor = 'Rule engine' | 'Specialist' | 'Client team';

export interface Person {
  name: string;
  email: string;
  employeeId: string;
}

export interface HrRecord {
  employeeId: string;
  legalFirstName: string;
  lastName: string;
  preferredName?: string;
  email: string;
  title: string;
  department: string;
  region: Region;
  country: string;
  company: string;
  chartOfAccounts: string;
  managerName: string;
  managerEmail: string;
  active: boolean;
}

export interface ProcurementAccount {
  email: string;
  loginName: string;
  active: boolean;
  company: string;
  roles: string[];
  groups: string[];
  nextApprover?: string;
  department?: string;
}

export type ProcurementDirectory = ProcurementAccount[];

export interface Comment {
  id: string;
  at: string;
  author: 'Specialist' | 'Client team';
  text: string;
  /** Which rule or step posted it (F1, R5, R12, H1...). */
  source: string;
}

export type ApprovalKind = 'H1' | 'H2' | 'H4' | 'H5';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface ApprovalItem {
  id: string;
  ticketId: string;
  kind: ApprovalKind;
  what: string;
  justification: string;
  status: ApprovalStatus;
  createdAt: string;
  decidedAt?: string;
  reason?: string;
}

export interface Necessity {
  project: string;
  reason: string;
}

export interface Ticket {
  id: string;
  createdAt: string;
  requester: Person;
  /** Type the user picked in the dropdown. */
  selectedType: RequestType;
  /** Set when the specialist corrects the type under R1. */
  correctedType?: RequestType;
  /** Set when the specialist accepts the type at intake. */
  typeConfirmed?: boolean;
  managerName: string;
  managerEmail: string;
  summary: string;
  description: string;
  company: string;
  /** Roles requested beyond the standard role (H1). */
  requestedExtraRoles: string[];
  /** Content or billing security groups requested beyond the R10 default (H2). */
  requestedExtraGroups: string[];
  /** Email of a user to mirror (H4). */
  mirrorUserEmail?: string;
  /** New next approver requested (R11). */
  newNextApprover?: string;
  /** Department the user asks to change to (R12). */
  requestedDepartment?: string;
  /** Captured by H3. */
  necessity?: Necessity;
  /** F2 request recorded. */
  groupAddRequestedFrom?: 'Supervisor' | 'Client team';
  state: TicketState;
  /** Stage the ticket was in when it closed. */
  closedAtStage?: StageId;
  closingComment?: string;
  comments: Comment[];
  /** Approval and notification items owned by the client team. */
  approvals: ApprovalItem[];
  /** Scenario this ticket was created from, used by the guide panel. */
  scenarioId?: string;
  /** Last change to the ticket. */
  updatedAt: string;
  /** Set when the ticket reaches a closed state. */
  closedAt?: string;
  /** Why it closed incomplete (see src/rules/closeReasons.ts). */
  closeReason?: import('./closeReasons').CloseReason;
  /** What was granted when it closed complete (from the account preview). */
  granted?: { roles: string[]; groups: string[]; approvalLimit?: number };
  /** Record migrated from an older system; not produced by this app's reducer. */
  imported?: boolean;
  /** Who is working the ticket. Unset means unassigned. */
  assignee?: string;
}

export type DecisionStatus =
  | 'pass'
  | 'fail'
  | 'needs_action'
  | 'waiting'
  | 'blocked'
  | 'not_applicable'
  /** Closed tickets only: an action rule (R5) acted and closed the ticket. */
  | 'fired'
  /** Closed tickets only: a step that was never done before the ticket closed. */
  | 'not_done';

export type InputValue = string | number | boolean | null | string[];

/** Reference screen tabs; a rule result links to the exact row it used. */
export type ReferenceTab = 'rules' | 'approval-limits' | 'companies' | 'roles' | 'groups' | 'comment-templates';

export interface RefLink {
  table: ReferenceTab;
  /** Row id in that table; omitted to link the table as a whole. */
  rowId?: string;
  label: string;
}

export interface RuleResult {
  result: DecisionStatus;
  reason: string;
  inputs: Record<string, InputValue>;
  /** Values the rule produces, e.g. a login name. */
  outputs?: Record<string, InputValue>;
  /** Reference rows this result used. */
  refs?: RefLink[];
}

export interface RuleContext {
  hr: HrRecord | undefined;
  directory: ProcurementDirectory;
}

export type DecisionKind =
  | 'Rule'
  | 'Rule, with human correction'
  | 'Human'
  | 'Rule (performed by a person)';

export interface RuleDefinition {
  id: string;
  name: string;
  kind: DecisionKind;
  description: string;
  inputs: string[];
  outputs: string[];
  /** Scenario ids that exercise this rule. */
  scenarios: string[];
  /** Seeded ticket where the rule fires. */
  exampleTicketId: string;
}
