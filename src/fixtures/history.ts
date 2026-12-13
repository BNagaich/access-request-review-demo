// Historical tickets that give the Dashboard something to show. They are not hand-written
// end states: each one is replayed through the real reducer at seed time, with backdated
// timestamps, so guards, comments and log entries are exactly what the app would produce.
import type { TicketSeed } from './scenarios';

/** When a step happens: hours before now, or a fraction of today so far (always "today"). */
export type When = { hoursAgo: number } | { today: number };

export type HistoryStep =
  | { do: 'ADVANCE' | 'CLOSE_INCOMPLETE' | 'POST_REQUEST_COMMENT' | 'REQUEST_APPROVAL' | 'NOTIFY_CLIENT_TEAM'; at: When }
  | { do: 'REQUEST_GROUP_ADD'; from: 'Supervisor' | 'Client team'; at: When }
  | { do: 'RECORD_NECESSITY'; project: string; reason: string; at: When }
  | { do: 'DECIDE_PENDING'; decision: 'approve' | 'reject'; reason?: string; at: When }
  | { do: 'CLOSE_COMPLETE'; comment: string; at: When };

export interface HistoryTicket {
  id: string;
  created: When;
  ticket: TicketSeed;
  steps: HistoryStep[];
}

const h = (hoursAgo: number): When => ({ hoursAgo });
const d = (days: number): When => ({ hoursAgo: days * 24 });
const today = (f: number): When => ({ today: f });

const US = 'Halvorsen Medical Inc.';
const CA = 'Halvorsen Medical Canada Ltd.';
const DE = 'Halvorsen Medical GmbH';
const UK = 'Halvorsen Medical Ltd.';
const MY = 'Halvorsen Medical Sdn. Bhd.';
const PH = 'Halvorsen Medical Philippines Inc.';
const MX = 'Halvorsen Medical México S.A. de C.V.';

const finishNew = (closeAt: When, from: 'Supervisor' | 'Client team' = 'Supervisor'): HistoryStep[] => [
  { do: 'POST_REQUEST_COMMENT', at: closeAt },
  { do: 'REQUEST_GROUP_ADD', from, at: closeAt },
  { do: 'CLOSE_COMPLETE', comment: 'Access set up as requested. Closing this ticket.', at: closeAt },
];

export const HISTORY: HistoryTicket[] = [
  // Close reasons over the fortnight follow what the process sees most: manager mismatch first.
  {
    id: 'REQ-1026',
    created: d(16),
    ticket: { requester: { name: 'Bram Oosterhuis', email: 'bram.oosterhuis@example.com', employeeId: 'E1032' }, selectedType: 'new_access', managerName: 'Viktor Brandl', managerEmail: 'viktor.brandl@example.com', summary: 'Procurement account for Bram Oosterhuis', description: 'New coordinator in Operations; need to order safety equipment.', company: DE },
    steps: [{ do: 'ADVANCE', at: d(15.9) }, { do: 'CLOSE_INCOMPLETE', at: d(15.9) }],
  },
  {
    id: 'REQ-1027',
    created: d(15.5),
    ticket: { requester: { name: 'Ines Kowalczyk', email: 'ines.kowalczyk@example.com', employeeId: 'E1034' }, selectedType: 'new_access', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com', summary: 'New access for Ines Kowalczyk', description: 'Starting next week as a contractor; need to raise purchase requests.', company: US },
    steps: [{ do: 'ADVANCE', at: d(15.4) }, { do: 'CLOSE_INCOMPLETE', at: d(15.4) }],
  },
  {
    id: 'REQ-1028',
    created: d(15),
    ticket: { requester: { name: 'Kofi Mensah-Arden', email: 'kofi.mensah-arden@example.com', employeeId: 'E1033' }, selectedType: 'new_access', managerName: 'Paula Ines', managerEmail: 'paula.ines@example.com', summary: 'Procurement access for Kofi Mensah-Arden', description: 'Finance analyst; need to buy reference books and training.', company: UK },
    steps: [{ do: 'ADVANCE', at: d(14.9) }, { do: 'CLOSE_INCOMPLETE', at: d(14.9) }],
  },
  {
    id: 'REQ-1030',
    created: d(13.2),
    ticket: { requester: { name: 'Priya Ramaswamy', email: 'priya.ramaswamy@example.com', employeeId: 'E1020' }, selectedType: 'new_access', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com', summary: 'New procurement account for Priya Ramaswamy', description: 'Joined Finance; need to raise purchase requests for audit services.', company: US },
    steps: [{ do: 'ADVANCE', at: d(13.1) }, { do: 'ADVANCE', at: d(13.1) }, { do: 'ADVANCE', at: d(13) }, ...finishNew(d(13))],
  },
  {
    id: 'REQ-1031',
    created: d(12),
    ticket: { requester: { name: 'Callum Ashdown', email: 'callum.ashdown@example.com', employeeId: 'E1021' }, selectedType: 'new_access', managerName: 'Viktor Brandl', managerEmail: 'viktor.brandl@example.com', summary: 'Procurement access for Callum Ashdown', description: 'Need to order print materials for the spring campaign.', company: UK },
    steps: [{ do: 'ADVANCE', at: d(11.9) }, { do: 'CLOSE_INCOMPLETE', at: d(11.9) }],
  },
  {
    id: 'REQ-1032',
    created: d(10.5),
    ticket: { requester: { name: 'Hannah Okonkwo-Reyes', email: 'hannah.okonkwo-reyes@example.com', employeeId: 'E1027' }, selectedType: 'new_access', managerName: 'Paula Ines', managerEmail: 'paula.ines@example.com', summary: 'New account for Hannah Okonkwo-Reyes', description: 'Operations analyst; need to buy warehouse shelving.', company: US },
    steps: [{ do: 'ADVANCE', at: d(10.4) }, { do: 'CLOSE_INCOMPLETE', at: d(10.4) }],
  },
  {
    id: 'REQ-1033',
    created: d(9),
    ticket: { requester: { name: 'Olivier Tremblay', email: 'olivier.tremblay@example.com', employeeId: 'E1023' }, selectedType: 'update_next_approver', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com', summary: 'Next approver change for Olivier Tremblay', description: 'Please send my approvals to Dana Whitlock, my manager since the reorg.', company: CA, newNextApprover: 'Dana Whitlock' },
    steps: [
      { do: 'ADVANCE', at: d(8.9) },
      { do: 'ADVANCE', at: d(8.9) },
      { do: 'ADVANCE', at: d(8.8) },
      { do: 'POST_REQUEST_COMMENT', at: d(8.8) },
      { do: 'CLOSE_COMPLETE', comment: 'Next approver updated. Closing this ticket.', at: d(8.8) },
    ],
  },
  {
    id: 'REQ-1034',
    created: d(7),
    ticket: { requester: { name: 'Andrea Villanueva', email: 'andrea.villanueva@example.com', employeeId: 'E1025' }, selectedType: 'update_access', managerName: 'Kenji Morrow', managerEmail: 'kenji.morrow@example.com', summary: 'Department change for Andrea Villanueva', description: 'I moved to Finance last month. Please update my department.', company: PH, requestedDepartment: 'Finance' },
    steps: [{ do: 'ADVANCE', at: d(6.9) }, { do: 'ADVANCE', at: d(6.9) }, { do: 'CLOSE_INCOMPLETE', at: d(6.9) }],
  },
  {
    id: 'REQ-1035',
    created: d(5.5),
    ticket: { requester: { name: 'Jonas Weidmann', email: 'jonas.weidmann@example.com', employeeId: 'E1024' }, selectedType: 'new_access', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com', summary: 'New account with catalog editing for Jonas Weidmann', description: 'Operations director; I also want to fix catalog prices myself.', company: DE, requestedExtraRoles: ['HM_CATALOG_EDITOR'] },
    steps: [
      { do: 'ADVANCE', at: d(5.4) },
      { do: 'ADVANCE', at: d(5.4) },
      { do: 'REQUEST_APPROVAL', at: d(5.4) },
      { do: 'DECIDE_PENDING', decision: 'reject', reason: 'Catalog changes go through the procurement team, not directors', at: d(4.5) },
    ],
  },
  {
    id: 'REQ-1036',
    created: d(4),
    ticket: { requester: { name: 'Wei Jie Tan', email: 'weijie.tan@example.com', employeeId: 'E1029' }, selectedType: 'update_access', managerName: 'Kenji Morrow', managerEmail: 'kenji.morrow@example.com', summary: 'Add Philippines billing group for Wei Jie Tan', description: 'I now cover operations purchasing for the Philippines entity as well.', company: MY, requestedExtraGroups: ['BSG-HM3020-PH'] },
    steps: [
      { do: 'ADVANCE', at: d(3.95) },
      { do: 'ADVANCE', at: d(3.95) },
      { do: 'RECORD_NECESSITY', project: 'APAC operations cover', reason: 'Wei Jie approves Philippines operations purchases while the role is vacant.', at: d(3.9) },
      { do: 'REQUEST_APPROVAL', at: d(3.9) },
    ],
  },
  {
    id: 'REQ-1037',
    created: d(3),
    ticket: { requester: { name: 'Farah Iskandar', email: 'farah.iskandar@example.com', employeeId: 'E1022' }, selectedType: 'new_access', managerName: 'Kenji Morrow', managerEmail: 'kenji.morrow@example.com', summary: 'Same access as Owen Thackeray for Farah Iskandar', description: 'Please copy the access of owen.thackeray@example.com; I am covering his orders.', company: MY, mirrorUserEmail: 'owen.thackeray@example.com' },
    steps: [{ do: 'ADVANCE', at: d(2.95) }, { do: 'ADVANCE', at: d(2.95) }, { do: 'REQUEST_APPROVAL', at: d(2.9) }],
  },
  {
    id: 'REQ-1038',
    created: h(62),
    ticket: { requester: { name: 'Lucas Moreau', email: 'lucas.moreau@example.com', employeeId: 'E1030' }, selectedType: 'new_access', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com', summary: 'New account with invoice viewing for Lucas Moreau', description: 'Accounts payable analyst; I need to see supplier invoices too.', company: CA, requestedExtraRoles: ['HM_INVOICE_VIEWER'] },
    steps: [
      { do: 'ADVANCE', at: h(61) },
      { do: 'ADVANCE', at: h(61) },
      { do: 'REQUEST_APPROVAL', at: h(60) },
      { do: 'DECIDE_PENDING', decision: 'approve', at: today(0.3) },
      { do: 'ADVANCE', at: today(0.35) },
      ...finishNew(today(0.4), 'Client team'),
    ],
  },
  {
    id: 'REQ-1039',
    created: h(58),
    ticket: { requester: { name: 'Diego Ferraz', email: 'diego.ferraz@example.com', employeeId: 'E1026' }, selectedType: 'reactivate_account', managerName: 'Marco Ilunga', managerEmail: 'marco.ilunga@example.com', summary: 'Reactivate procurement account for Diego Ferraz', description: 'Back from a secondment; my account is switched off.', company: MX },
    steps: [{ do: 'ADVANCE', at: today(0.5) }, { do: 'ADVANCE', at: today(0.5) }, { do: 'ADVANCE', at: today(0.55) }, ...finishNew(today(0.6))],
  },
  {
    id: 'REQ-1040',
    created: h(55),
    ticket: { requester: { name: 'Rhys Calloway', email: 'rhys.calloway@example.com', employeeId: 'E1099' }, selectedType: 'new_access', managerName: 'Rosa Kettering', managerEmail: 'rosa.kettering@example.com', summary: 'Account for Rhys Calloway (agency temp)', description: 'Temporary staff from an agency; starts Monday.', company: UK },
    steps: [{ do: 'ADVANCE', at: today(0.7) }, { do: 'CLOSE_INCOMPLETE', at: today(0.7) }],
  },
  {
    id: 'REQ-1041',
    created: h(53),
    ticket: { requester: { name: 'Sofia Brandt', email: 'sofia.brandt@example.com', employeeId: 'E1031' }, selectedType: 'new_access', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com', summary: 'New procurement account for Sofia Brandt', description: 'New in Finance; need to order laptops for the team.', company: DE },
    steps: [{ do: 'ADVANCE', at: h(52.5) }],
  },
];
