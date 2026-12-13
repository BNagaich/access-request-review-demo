// Mock "HR system" and "Procurement system" data for the fictional client Halvorsen Medical.
// Every person is made up and belongs to one Halvorsen Medical entity (see src/rules/data/entities.ts).
// Emails use the reserved example.com domain.
import type { HrRecord, ProcurementDirectory } from '../rules/types';

const US = 'Halvorsen Medical Inc.';
const CA = 'Halvorsen Medical Canada Ltd.';
const DE = 'Halvorsen Medical GmbH';
const UK = 'Halvorsen Medical Ltd.';
const MY = 'Halvorsen Medical Sdn. Bhd.';
const PH = 'Halvorsen Medical Philippines Inc.';
const MX = 'Halvorsen Medical México S.A. de C.V.';

type Base = Omit<HrRecord, 'region' | 'country' | 'company' | 'active'> & { active?: boolean };
const at = (company: string, region: HrRecord['region'], country: string) => (p: Base): HrRecord => ({ active: true, ...p, company, region, country });
const us = at(US, 'NA', 'United States');
const ca = at(CA, 'NA', 'Canada');
const de = at(DE, 'EMEA', 'Germany');
const uk = at(UK, 'EMEA', 'United Kingdom');
const my = at(MY, 'APAC', 'Malaysia');
const ph = at(PH, 'APAC', 'Philippines');
const mx = at(MX, 'LATAM', 'Mexico');

export const HR_RECORDS: HrRecord[] = [
  // --- Requesters in the guided scenarios ---
  uk({ employeeId: 'E1001', legalFirstName: 'Jordan', lastName: 'Ellery', email: 'jordan.ellery@example.com', title: 'Analyst', department: 'Finance', chartOfAccounts: 'COA-HM2020-4100', managerName: 'Rosa Kettering', managerEmail: 'rosa.kettering@example.com' }),
  us({ employeeId: 'E1002', legalFirstName: 'Mateo', lastName: 'Quintero', email: 'mateo.quintero@example.com', title: 'Coordinator', department: 'Operations', chartOfAccounts: 'COA-HM1010-2200', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com' }),
  de({ employeeId: 'E1003', legalFirstName: 'Lena', lastName: 'Marchetti-Holm', email: 'lena.marchetti-holm@example.com', title: 'Senior Analyst', department: 'Marketing', chartOfAccounts: 'COA-HM2010-4300', managerName: 'Viktor Brandl', managerEmail: 'viktor.brandl@example.com' }),
  // E1004 (Casey Tremaine) intentionally has no HR record.
  my({ employeeId: 'E1005', legalFirstName: 'Aiko', lastName: 'Tanabe', email: 'aiko.tanabe@example.com', title: 'Engineer', department: 'Engineering', chartOfAccounts: 'COA-HM3010-7100', managerName: 'Kenji Morrow', managerEmail: 'kenji.morrow@example.com' }),
  ca({ employeeId: 'E1006', legalFirstName: 'Noah', lastName: 'Brennan', email: 'noah.brennan@example.com', title: 'Analyst', department: 'Finance', chartOfAccounts: 'COA-HM1020-2100', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com' }),
  us({ employeeId: 'E1007', legalFirstName: 'Imani', lastName: 'Castellanos', email: 'imani.castellanos@example.com', title: 'Manager', department: 'Operations', chartOfAccounts: 'COA-HM1010-2200', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com' }),
  mx({ employeeId: 'E1008', legalFirstName: 'Elif', lastName: 'Sandoval', email: 'elif.sandoval@example.com', title: 'Senior Analyst', department: 'Finance', chartOfAccounts: 'COA-HM4010-5200', managerName: 'Marco Ilunga', managerEmail: 'marco.ilunga@example.com' }),
  uk({ employeeId: 'E1009', legalFirstName: 'Ruben', lastName: 'Hallworth', email: 'ruben.hallworth@example.com', title: 'Manager', department: 'Operations', chartOfAccounts: 'COA-HM2020-4200', managerName: 'Rosa Kettering', managerEmail: 'rosa.kettering@example.com' }),
  ph({ employeeId: 'E1010', legalFirstName: 'Mei Ling', lastName: 'Okafor', email: 'meiling.okafor@example.com', title: 'Senior Manager', department: 'Finance', chartOfAccounts: 'COA-HM3020-7300', managerName: 'Kenji Morrow', managerEmail: 'kenji.morrow@example.com' }),
  de({ employeeId: 'E1011', legalFirstName: 'Grace', lastName: 'van der Berg', email: 'grace.vanderberg@example.com', title: 'Coordinator', department: 'Operations', chartOfAccounts: 'COA-HM2010-4200', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  de({ employeeId: 'E1012', legalFirstName: 'Sven', lastName: 'Adeyemi', email: 'sven.adeyemi@example.com', title: 'Analyst', department: 'Sustainability', chartOfAccounts: 'COA-HM2010-4500', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),

  // --- Requesters on the historical tickets that fill the dashboard ---
  us({ employeeId: 'E1020', legalFirstName: 'Priya', lastName: 'Ramaswamy', email: 'priya.ramaswamy@example.com', title: 'Admin Assistant', department: 'Finance', chartOfAccounts: 'COA-HM1010-2100', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com' }),
  uk({ employeeId: 'E1021', legalFirstName: 'Callum', lastName: 'Ashdown', email: 'callum.ashdown@example.com', title: 'Coordinator', department: 'Marketing', chartOfAccounts: 'COA-HM2020-4300', managerName: 'Rosa Kettering', managerEmail: 'rosa.kettering@example.com' }),
  my({ employeeId: 'E1022', legalFirstName: 'Farah', lastName: 'Iskandar', email: 'farah.iskandar@example.com', title: 'Analyst', department: 'Finance', chartOfAccounts: 'COA-HM3010-7200', managerName: 'Kenji Morrow', managerEmail: 'kenji.morrow@example.com' }),
  ca({ employeeId: 'E1023', legalFirstName: 'Olivier', lastName: 'Tremblay', email: 'olivier.tremblay@example.com', title: 'Engineer', department: 'Engineering', chartOfAccounts: 'COA-HM1020-2300', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com' }),
  de({ employeeId: 'E1024', legalFirstName: 'Jonas', lastName: 'Weidmann', email: 'jonas.weidmann@example.com', title: 'Director, Operations', department: 'Operations', chartOfAccounts: 'COA-HM2010-4200', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  ph({ employeeId: 'E1025', legalFirstName: 'Andrea', lastName: 'Villanueva', email: 'andrea.villanueva@example.com', title: 'Coordinator', department: 'Operations', chartOfAccounts: 'COA-HM3020-7400', managerName: 'Kenji Morrow', managerEmail: 'kenji.morrow@example.com' }),
  mx({ employeeId: 'E1026', legalFirstName: 'Diego', lastName: 'Ferraz', email: 'diego.ferraz@example.com', title: 'Manager', department: 'Operations', chartOfAccounts: 'COA-HM4010-5300', managerName: 'Marco Ilunga', managerEmail: 'marco.ilunga@example.com' }),
  us({ employeeId: 'E1027', legalFirstName: 'Hannah', lastName: 'Okonkwo-Reyes', email: 'hannah.okonkwo-reyes@example.com', title: 'Analyst', department: 'Operations', chartOfAccounts: 'COA-HM1010-2200', managerName: 'Paula Ines', managerEmail: 'paula.ines@example.com' }),
  ca({ employeeId: 'E1030', legalFirstName: 'Lucas', lastName: 'Moreau', email: 'lucas.moreau@example.com', title: 'Analyst', department: 'Finance', chartOfAccounts: 'COA-HM1020-2100', managerName: 'Dana Whitlock', managerEmail: 'dana.whitlock@example.com' }),
  de({ employeeId: 'E1031', legalFirstName: 'Sofia', lastName: 'Brandt', email: 'sofia.brandt@example.com', title: 'Project Manager', department: 'Finance', chartOfAccounts: 'COA-HM2010-4100', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  de({ employeeId: 'E1032', legalFirstName: 'Bram', lastName: 'Oosterhuis', email: 'bram.oosterhuis@example.com', title: 'Coordinator', department: 'Operations', chartOfAccounts: 'COA-HM2010-4200', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  uk({ employeeId: 'E1033', legalFirstName: 'Kofi', lastName: 'Mensah-Arden', email: 'kofi.mensah-arden@example.com', title: 'Analyst', department: 'Finance', chartOfAccounts: 'COA-HM2020-4100', managerName: 'Rosa Kettering', managerEmail: 'rosa.kettering@example.com' }),
  // E1034 (Ines Kowalczyk, history ticket REQ-1027) intentionally has no HR record.
  uk({ employeeId: 'E1028', legalFirstName: 'Tobias', lastName: 'Lindgren', email: 'tobias.lindgren@example.com', title: 'Senior Analyst', department: 'Finance', chartOfAccounts: 'COA-HM2020-4100', managerName: 'Rosa Kettering', managerEmail: 'rosa.kettering@example.com' }),
  my({ employeeId: 'E1029', legalFirstName: 'Wei Jie', lastName: 'Tan', email: 'weijie.tan@example.com', title: 'Senior Manager', department: 'Operations', chartOfAccounts: 'COA-HM3010-7400', managerName: 'Kenji Morrow', managerEmail: 'kenji.morrow@example.com' }),

  // --- Managers ---
  uk({ employeeId: 'E9001', legalFirstName: 'Rosa', lastName: 'Kettering', email: 'rosa.kettering@example.com', title: 'Director', department: 'Finance', chartOfAccounts: 'COA-HM2020-4100', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  us({ employeeId: 'E9002', legalFirstName: 'Dana', lastName: 'Whitlock', email: 'dana.whitlock@example.com', title: 'Director', department: 'Operations', chartOfAccounts: 'COA-HM1010-2200', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  my({ employeeId: 'E9003', legalFirstName: 'Kenji', lastName: 'Morrow', email: 'kenji.morrow@example.com', title: 'Director', department: 'Finance', chartOfAccounts: 'COA-HM3010-7100', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  mx({ employeeId: 'E9004', legalFirstName: 'Marco', lastName: 'Ilunga', email: 'marco.ilunga@example.com', title: 'Director', department: 'Finance', chartOfAccounts: 'COA-HM4010-5200', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  de({ employeeId: 'E9005', legalFirstName: 'Viktor', lastName: 'Brandl', email: 'viktor.brandl@example.com', title: 'Manager', department: 'Marketing', chartOfAccounts: 'COA-HM2010-4300', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  // Paula Ines has no procurement account (historical ticket REQ-1032).
  us({ employeeId: 'E9007', legalFirstName: 'Paula', lastName: 'Ines', email: 'paula.ines@example.com', title: 'Director', department: 'Operations', chartOfAccounts: 'COA-HM1010-2200', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
  de({ employeeId: 'E9006', legalFirstName: 'Annika', lastName: 'Strand', email: 'annika.strand@example.com', title: 'Director', department: 'Operations', chartOfAccounts: 'COA-HM2010-4200', managerName: 'Annika Strand', managerEmail: 'annika.strand@example.com' }),
];

const acct = (email: string, active: boolean, company: string, roles: string[], groups: string[], extra: { nextApprover?: string; department?: string } = {}) => ({
  email,
  loginName: email.split('@')[0],
  active,
  company,
  roles,
  groups,
  ...extra,
});

export const PROCUREMENT_DIRECTORY: ProcurementDirectory = [
  // Managers (Viktor Brandl has no procurement account — scenario 3)
  acct('rosa.kettering@example.com', true, UK, ['HM_REQUESTER'], ['CG-HM2020-FINANCE']),
  acct('dana.whitlock@example.com', true, US, ['HM_REQUESTER'], []),
  acct('kenji.morrow@example.com', true, MY, ['HM_REQUESTER'], ['BSG-HM3010-MY']),
  acct('marco.ilunga@example.com', true, MX, ['HM_REQUESTER'], []),
  acct('annika.strand@example.com', true, DE, ['HM_REQUESTER'], ['CG-HM2010-OPERATIONS']),
  // Existing user accounts
  acct('aiko.tanabe@example.com', true, MY, ['HM_REQUESTER'], ['BSG-HM3010-MY'], { nextApprover: 'Paula Ines', department: 'Engineering' }),
  acct('noah.brennan@example.com', true, CA, ['HM_REQUESTER'], [], { nextApprover: 'Dana Whitlock', department: 'Operations' }),
  acct('elif.sandoval@example.com', false, MX, ['HM_REQUESTER'], [], { nextApprover: 'Marco Ilunga', department: 'Finance' }),
  acct('ruben.hallworth@example.com', false, UK, ['HM_REQUESTER'], ['CG-HM2020-OPERATIONS'], { nextApprover: 'Rosa Kettering', department: 'Operations' }),
  acct('meiling.okafor@example.com', true, PH, ['HM_REQUESTER'], ['BSG-HM3020-PH'], { nextApprover: 'Kenji Morrow', department: 'Finance' }),
  acct('olivier.tremblay@example.com', true, CA, ['HM_REQUESTER'], [], { nextApprover: 'Paula Ines', department: 'Engineering' }),
  acct('diego.ferraz@example.com', false, MX, ['HM_REQUESTER'], [], { nextApprover: 'Marco Ilunga', department: 'Operations' }),
  acct('andrea.villanueva@example.com', true, PH, ['HM_REQUESTER'], ['BSG-HM3020-PH'], { nextApprover: 'Kenji Morrow', department: 'Operations' }),
  acct('weijie.tan@example.com', true, MY, ['HM_REQUESTER'], ['BSG-HM3010-MY'], { nextApprover: 'Kenji Morrow', department: 'Operations' }),
  // Imported record (deliberately inconsistent ticket REQ-1029): account still shows inactive.
  acct('tobias.lindgren@example.com', false, UK, ['HM_REQUESTER'], ['CG-HM2020-FINANCE'], { nextApprover: 'Rosa Kettering', department: 'Finance' }),
  // Mirror source for scenario 11
  acct('owen.thackeray@example.com', true, DE, ['HM_REQUESTER'], ['CG-HM2010-OPERATIONS'], { nextApprover: 'Annika Strand', department: 'Operations' }),
];

export function findHr(email: string): HrRecord | undefined {
  return HR_RECORDS.find((r) => r.email.toLowerCase() === email.toLowerCase());
}
