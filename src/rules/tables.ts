// Reference tables used by the rules. Fictional companies and values.
import type { Region } from './types';

export const COMPANIES = ['Oakline Co.', 'Rivermoor Co.', 'Sablepoint Co.'] as const;

/** R7: approval limit by HR title (in USD). */
export const APPROVAL_LIMITS: Record<string, number> = {
  Coordinator: 1000,
  Analyst: 2500,
  'Senior Analyst': 5000,
  Engineer: 5000,
  Manager: 25000,
  'Senior Manager': 50000,
  Director: 100000,
};

/** Limit applied when a title is missing from the table. Never above any table value. */
export const UNKNOWN_TITLE_LIMIT = 0;

/** R8: the generic role every new account starts with, which must be removed. */
export const GENERIC_DEFAULT_ROLE = 'GENERIC_DEFAULT_USER';

/** R8: standard role per company. */
export const ROLE_TABLE: Record<string, { standardRole: string; optionalRoles: string[] }> = {
  'Oakline Co.': {
    standardRole: 'OAK_REQUESTER',
    optionalRoles: ['OAK_RECEIVING_CLERK', 'OAK_CATALOG_EDITOR'],
  },
  'Rivermoor Co.': {
    standardRole: 'RIV_REQUESTER',
    optionalRoles: ['RIV_RECEIVING_CLERK', 'RIV_CATALOG_EDITOR'],
  },
  'Sablepoint Co.': {
    standardRole: 'SAB_REQUESTER',
    optionalRoles: ['SAB_RECEIVING_CLERK', 'SAB_CATALOG_EDITOR'],
  },
};

export type ScopeMethod = 'content_group_by_department' | 'chart_of_accounts' | 'country_group';

/** R9 + R10: defaults by region. */
export const REGION_DEFAULTS: Record<
  Region,
  { license: string; accessRestriction: string; scopeMethod: ScopeMethod; scopeLabel: string }
> = {
  EMEA: {
    license: 'Purchasing',
    accessRestriction: "User's chart of accounts",
    scopeMethod: 'content_group_by_department',
    scopeLabel: "Content group matched to the user's department",
  },
  NA: {
    license: 'Purchasing',
    accessRestriction: "User's chart of accounts",
    scopeMethod: 'chart_of_accounts',
    scopeLabel: 'Billing scope restricted by chart of accounts',
  },
  LATAM: {
    license: 'Purchasing',
    accessRestriction: "User's chart of accounts",
    scopeMethod: 'chart_of_accounts',
    scopeLabel: 'Billing scope restricted by chart of accounts',
  },
  APAC: {
    license: 'Purchasing',
    accessRestriction: "User's chart of accounts",
    scopeMethod: 'country_group',
    scopeLabel: 'One security group covering the whole country',
  },
};

/** R10 (EMEA): content group per company and department. A missing entry means the
 * department is not set up for that company (H5). */
export const CONTENT_GROUPS: Record<string, Record<string, string>> = {
  'Oakline Co.': {
    Finance: 'CG-OAK-FINANCE',
    Marketing: 'CG-OAK-MARKETING',
    Operations: 'CG-OAK-OPERATIONS',
  },
  'Rivermoor Co.': {
    Finance: 'CG-RIV-FINANCE',
    Operations: 'CG-RIV-OPERATIONS',
  },
  'Sablepoint Co.': {
    Engineering: 'CG-SAB-ENGINEERING',
    Finance: 'CG-SAB-FINANCE',
  },
};

/** R10 (country-group regions): one billing security group per company and country. */
export const COUNTRY_GROUPS: Record<string, Record<string, string>> = {
  'Oakline Co.': { Singapore: 'BSG-OAK-SG', Japan: 'BSG-OAK-JP' },
  'Rivermoor Co.': { Singapore: 'BSG-RIV-SG', Japan: 'BSG-RIV-JP' },
  'Sablepoint Co.': { Singapore: 'BSG-SAB-SG', Japan: 'BSG-SAB-JP' },
};
