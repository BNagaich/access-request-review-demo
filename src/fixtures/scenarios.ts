// Guided-demo scenarios. Each one also seeds one ticket in the queue.
import type { RequestType } from '../rules/types';

export interface TicketSeed {
  requester: { name: string; email: string; employeeId: string };
  selectedType: RequestType;
  managerName: string;
  managerEmail: string;
  summary: string;
  description: string;
  company: string;
  requestedExtraRoles?: string[];
  requestedExtraGroups?: string[];
  mirrorUserEmail?: string;
  newNextApprover?: string;
  requestedDepartment?: string;
}

export interface DemoValues {
  correctedType?: RequestType;
  project?: string;
  reason?: string;
  rejectionReason?: string;
  requestedDepartment?: string;
  closingComment: string;
  groupAddFrom?: 'Supervisor' | 'Client team';
}

export interface Scenario {
  id: string;
  number: number;
  title: string;
  description: string;
  path: string;
  rules: string[];
  seedTicketId: string;
  seedAgeHours: number;
  ticket: TicketSeed;
  demo: DemoValues;
  /** What the guide recommends at the approval step, if any. */
  expectedApproval?: 'approve' | 'reject';
  expectedOutcome: 'closed_complete' | 'closed_incomplete';
}

const CLOSE_OK = 'Access set up as requested. Closing this ticket.';

export const SCENARIOS: Scenario[] = [
  {
    id: 'new-access-pass',
    number: 1,
    title: 'New access, all checks pass',
    description: 'A new starter needs a procurement account. Every check passes.',
    path: 'Intake → Identity checks → Account setup → Finish → Closed complete',
    rules: ['R1', 'R2', 'R3', 'R4', 'R6', 'R7', 'R8', 'R9', 'R10', 'F1', 'F2'],
    seedTicketId: 'REQ-1042',
    seedAgeHours: 52,
    ticket: {
      requester: { name: 'Jordan Ellery', email: 'jordan.ellery@example.com', employeeId: 'E1001' },
      selectedType: 'new_access',
      managerName: 'Rosa Kettering',
      managerEmail: 'rosa.kettering@example.com',
      summary: 'New procurement account for Jordan Ellery',
      description: 'I joined the Finance team this month and need to raise purchase requests.',
      company: 'Halvorsen Medical Ltd.',
    },
    demo: { closingComment: CLOSE_OK, groupAddFrom: 'Supervisor' },
    expectedOutcome: 'closed_complete',
  },
  {
    id: 'manager-mismatch',
    number: 2,
    title: 'Manager mismatch',
    description: 'The manager on the ticket is not the manager in the HR system.',
    path: 'Intake → Identity checks (R3 fails) → Closed incomplete',
    rules: ['R1', 'R2', 'R3', 'R4', 'R5', 'F1'],
    seedTicketId: 'REQ-1043',
    seedAgeHours: 47,
    ticket: {
      requester: { name: 'Mateo Quintero', email: 'mateo.quintero@example.com', employeeId: 'E1002' },
      selectedType: 'new_access',
      managerName: 'Sam Oduya',
      managerEmail: 'sam.oduya@example.com',
      summary: 'Procurement access for Mateo Quintero',
      description: 'Please set me up so I can order warehouse supplies.',
      company: 'Halvorsen Medical Inc.',
    },
    demo: { closingComment: CLOSE_OK },
    expectedOutcome: 'closed_incomplete',
  },
  {
    id: 'manager-no-account',
    number: 3,
    title: 'Manager has no procurement account',
    description: 'The manager matches HR but has no active procurement account.',
    path: 'Intake → Identity checks (R4 fails) → Closed incomplete',
    rules: ['R1', 'R2', 'R3', 'R4', 'R5', 'F1'],
    seedTicketId: 'REQ-1044',
    seedAgeHours: 40,
    ticket: {
      requester: { name: 'Lena Marchetti-Holm', email: 'lena.marchetti-holm@example.com', employeeId: 'E1003' },
      selectedType: 'new_access',
      managerName: 'Viktor Brandl',
      managerEmail: 'viktor.brandl@example.com',
      summary: 'New account for Lena Marchetti-Holm',
      description: 'Need to buy event materials for the Marketing team.',
      company: 'Halvorsen Medical GmbH',
    },
    demo: { closingComment: CLOSE_OK },
    expectedOutcome: 'closed_incomplete',
  },
  {
    id: 'not-in-hr',
    number: 4,
    title: 'Requester not in HR system',
    description: 'There is no active HR record for the requester.',
    path: 'Intake → Identity checks (R2 fails) → Closed incomplete',
    rules: ['R1', 'R2', 'R5', 'F1'],
    seedTicketId: 'REQ-1045',
    seedAgeHours: 33,
    ticket: {
      requester: { name: 'Casey Tremaine', email: 'casey.tremaine@example.com', employeeId: 'E1004' },
      selectedType: 'new_access',
      managerName: 'Dana Whitlock',
      managerEmail: 'dana.whitlock@example.com',
      summary: 'Account request for Casey Tremaine (contractor)',
      description: 'Contractor starting next week; needs to order lab equipment.',
      company: 'Halvorsen Medical Inc.',
    },
    demo: { closingComment: CLOSE_OK },
    expectedOutcome: 'closed_incomplete',
  },
  {
    id: 'update-next-approver',
    number: 5,
    title: 'Update next approver',
    description: 'An existing user asks to change their next approver to their HR manager.',
    path: 'Intake → Identity checks → Account setup (R11) → Finish → Closed complete',
    rules: ['R1', 'R2', 'R3', 'R4', 'R11', 'F1'],
    seedTicketId: 'REQ-1046',
    seedAgeHours: 29,
    ticket: {
      requester: { name: 'Aiko Tanabe', email: 'aiko.tanabe@example.com', employeeId: 'E1005' },
      selectedType: 'update_next_approver',
      managerName: 'Kenji Morrow',
      managerEmail: 'kenji.morrow@example.com',
      summary: 'Change next approver for Aiko Tanabe',
      description: 'My approvals still go to my previous manager. Please route them to Kenji Morrow.',
      company: 'Halvorsen Medical Sdn. Bhd.',
      newNextApprover: 'Kenji Morrow',
    },
    demo: { closingComment: 'Next approver updated. Closing this ticket.' },
    expectedOutcome: 'closed_complete',
  },
  {
    id: 'department-change',
    number: 6,
    title: 'Department change requested by user',
    description: 'The user asks for a department the HR record doesn’t show yet, so R12 turns the request away. Change the value to “Finance” to see the match path.',
    path: 'Intake → Identity checks → Account setup (R12 mismatch) → Closed incomplete, or Finish when it matches',
    rules: ['R1', 'R2', 'R3', 'R4', 'R10', 'R12', 'F1'],
    seedTicketId: 'REQ-1047',
    seedAgeHours: 26,
    ticket: {
      requester: { name: 'Noah Brennan', email: 'noah.brennan@example.com', employeeId: 'E1006' },
      selectedType: 'update_access',
      managerName: 'Dana Whitlock',
      managerEmail: 'dana.whitlock@example.com',
      summary: 'Department change for Noah Brennan',
      description: 'I am moving to the Marketing team next month. Please update my procurement department.',
      company: 'Halvorsen Medical Canada Ltd.',
      requestedDepartment: 'Marketing',
    },
    demo: { requestedDepartment: 'Marketing', closingComment: 'Department updated. Closing this ticket.' },
    expectedOutcome: 'closed_incomplete',
  },
  {
    id: 'extra-role',
    number: 7,
    title: 'Extra role request',
    description: 'A new user also asks for a role beyond the standard set, which needs client team approval.',
    path: 'Intake → Identity checks → Account setup (H1) → Approvals → Finish, or Closed incomplete on reject',
    rules: ['R1', 'R2', 'R3', 'R4', 'R6', 'R7', 'R8', 'R9', 'R10', 'H1', 'F1', 'F2'],
    seedTicketId: 'REQ-1048',
    seedAgeHours: 22,
    ticket: {
      requester: { name: 'Imani Castellanos', email: 'imani.castellanos@example.com', employeeId: 'E1007' },
      selectedType: 'new_access',
      managerName: 'Dana Whitlock',
      managerEmail: 'dana.whitlock@example.com',
      summary: 'New account with receiving role for Imani Castellanos',
      description: 'I run the loading dock and need to confirm deliveries, so I also need the receiving clerk role.',
      company: 'Halvorsen Medical Inc.',
      requestedExtraRoles: ['HM_RECEIVING_CLERK'],
    },
    demo: { rejectionReason: 'Receiving is handled by the dock supervisor role.', closingComment: CLOSE_OK, groupAddFrom: 'Client team' },
    expectedApproval: 'approve',
    expectedOutcome: 'closed_complete',
  },
  {
    id: 'reactivation',
    number: 8,
    title: 'Reactivation',
    description: 'A returning user needs their inactive account switched back on.',
    path: 'Intake → Identity checks → Account setup → Finish (F2) → Closed complete',
    rules: ['R1', 'R2', 'R3', 'R4', 'R6', 'R7', 'R8', 'R9', 'R10', 'F1', 'F2'],
    seedTicketId: 'REQ-1049',
    seedAgeHours: 18,
    ticket: {
      requester: { name: 'Elif Sandoval', email: 'elif.sandoval@example.com', employeeId: 'E1008' },
      selectedType: 'reactivate_account',
      managerName: 'Marco Ilunga',
      managerEmail: 'marco.ilunga@example.com',
      summary: 'Reactivate procurement account for Elif Sandoval',
      description: 'Back from extended leave. My old account no longer lets me sign in.',
      company: 'Halvorsen Medical México S.A. de C.V.',
    },
    demo: { closingComment: 'Account reactivated. Closing this ticket.', groupAddFrom: 'Supervisor' },
    expectedOutcome: 'closed_complete',
  },
  {
    id: 'wrong-type',
    number: 9,
    title: 'Wrong request type selected',
    description: 'The user picked "new access", but the procurement system already has an inactive account for them.',
    path: 'Intake (R1 correction) → Identity checks → Account setup → Finish → Closed complete',
    rules: ['R1', 'R2', 'R3', 'R4', 'R6', 'R7', 'R8', 'R9', 'R10', 'F1', 'F2'],
    seedTicketId: 'REQ-1050',
    seedAgeHours: 12,
    ticket: {
      requester: { name: 'Ruben Hallworth', email: 'ruben.hallworth@example.com', employeeId: 'E1009' },
      selectedType: 'new_access',
      managerName: 'Rosa Kettering',
      managerEmail: 'rosa.kettering@example.com',
      summary: 'Need procurement access - Ruben Hallworth',
      description: 'I rejoined Operations last week and cannot log in to the procurement system.',
      company: 'Halvorsen Medical Ltd.',
    },
    demo: { correctedType: 'reactivate_account', closingComment: 'Account reactivated. Closing this ticket.', groupAddFrom: 'Supervisor' },
    expectedOutcome: 'closed_complete',
  },
  {
    id: 'billing-group',
    number: 10,
    title: 'Update adding a billing group for another entity',
    description: 'A Philippines user wants billing access for the Malaysian Halvorsen entity. The specialist records why (H3) and the client team decides (H2).',
    path: 'Intake → Identity checks → Account setup (H3, H2) → Approvals → Finish, or Closed incomplete on reject',
    rules: ['R1', 'R2', 'R3', 'R4', 'R10', 'H3', 'H2', 'F1'],
    seedTicketId: 'REQ-1051',
    seedAgeHours: 8,
    ticket: {
      requester: { name: 'Mei Ling Okafor', email: 'meiling.okafor@example.com', employeeId: 'E1010' },
      selectedType: 'update_access',
      managerName: 'Kenji Morrow',
      managerEmail: 'kenji.morrow@example.com',
      summary: 'Add Halvorsen Medical Sdn. Bhd. (Malaysia) billing for Mei Ling Okafor',
      description: 'I now raise shared-services purchases that the Malaysian entity pays for, so I need its billing group as well as the Philippines one.',
      company: 'Halvorsen Medical Philippines Inc.',
      requestedExtraGroups: ['BSG-HM3010-MY'],
    },
    demo: {
      project: 'APAC shared services consolidation',
      reason: 'Mei Ling raises purchase requests that Halvorsen Medical Sdn. Bhd. pays for, so she needs its billing group.',
      rejectionReason: 'Malaysian entity spend must be raised by a Malaysian entity employee.',
      closingComment: 'Billing group added. Closing this ticket.',
    },
    expectedApproval: 'approve',
    expectedOutcome: 'closed_complete',
  },
  {
    id: 'mirror-user',
    number: 11,
    title: 'Mirror-user request',
    description: 'A new user asks for the same access as a colleague. Mirroring needs client team approval.',
    path: 'Intake → Identity checks → Account setup (H4) → Approvals → Finish, or Closed incomplete on reject',
    rules: ['R1', 'R2', 'R3', 'R4', 'R6', 'R7', 'R8', 'R9', 'R10', 'H4', 'F1', 'F2'],
    seedTicketId: 'REQ-1052',
    seedAgeHours: 5,
    ticket: {
      requester: { name: 'Grace van der Berg', email: 'grace.vanderberg@example.com', employeeId: 'E1011' },
      selectedType: 'new_access',
      managerName: 'Annika Strand',
      managerEmail: 'annika.strand@example.com',
      summary: 'Same access as Owen Thackeray for Grace van der Berg',
      description: 'I am taking over ordering from Owen Thackeray. Please give me the same access as owen.thackeray@example.com.',
      company: 'Halvorsen Medical GmbH',
      mirrorUserEmail: 'owen.thackeray@example.com',
    },
    demo: { rejectionReason: 'Mirroring is not allowed across job levels.', closingComment: CLOSE_OK, groupAddFrom: 'Supervisor' },
    expectedApproval: 'approve',
    expectedOutcome: 'closed_complete',
  },
  {
    id: 'department-problem',
    number: 12,
    title: 'Department problem found during setup',
    description: "The user's department has no content group in their Halvorsen entity. The client team must set it up (H5).",
    path: 'Intake → Identity checks → Account setup (R10, H5) → Approvals (waiting on client team) → Finish',
    rules: ['R1', 'R2', 'R3', 'R4', 'R6', 'R7', 'R8', 'R9', 'R10', 'H5', 'F1', 'F2'],
    seedTicketId: 'REQ-1053',
    seedAgeHours: 2,
    ticket: {
      requester: { name: 'Sven Adeyemi', email: 'sven.adeyemi@example.com', employeeId: 'E1012' },
      selectedType: 'new_access',
      managerName: 'Annika Strand',
      managerEmail: 'annika.strand@example.com',
      summary: 'New procurement account for Sven Adeyemi',
      description: 'Joined the new Sustainability team; need to order recycling equipment.',
      company: 'Halvorsen Medical GmbH',
    },
    demo: { rejectionReason: 'Sustainability will not buy through the German entity this year.', closingComment: CLOSE_OK, groupAddFrom: 'Client team' },
    expectedApproval: 'approve',
    expectedOutcome: 'closed_complete',
  },
];

/** How the guided-demo picker groups the scenarios. */
export const SCENARIO_GROUPS: { id: string; title: string; description: string; numbers: number[] }[] = [
  { id: 'gets-in', title: 'Gets in', description: 'Every check passes and the ticket closes complete.', numbers: [1, 5, 8, 9] },
  { id: 'turned-away', title: 'Turned away', description: 'A check fails and the ticket closes incomplete, with a comment telling the user what to fix.', numbers: [2, 3, 4, 6] },
  { id: 'client-team', title: 'Needs the client team', description: 'Something only the client team can approve or fix. You play the client team.', numbers: [7, 10, 11, 12] },
];

/** The scenario to try first. */
export const START_HERE = 1;

export function getScenario(id: string | undefined): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}
