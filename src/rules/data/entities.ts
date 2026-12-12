// Halvorsen Medical — the single fictional client. Every person, ticket and group belongs
// to one of these regional legal entities. Company codes are invented.
import type { Region } from '../types';

export const CLIENT_NAME = 'Halvorsen Medical';

export type ScopeMethod = 'content_group_by_department' | 'chart_of_accounts' | 'country_group';

export interface Entity {
  code: string;
  name: string;
  country: string;
  region: Region;
  currency: string;
  /** How R10 sets the user's access scope. */
  scopeMethod: ScopeMethod;
}

export const ENTITIES: Entity[] = [
  { code: 'HM1010', name: 'Halvorsen Medical Inc.', country: 'United States', region: 'NA', currency: 'USD', scopeMethod: 'chart_of_accounts' },
  { code: 'HM1020', name: 'Halvorsen Medical Canada Ltd.', country: 'Canada', region: 'NA', currency: 'CAD', scopeMethod: 'chart_of_accounts' },
  { code: 'HM2010', name: 'Halvorsen Medical GmbH', country: 'Germany', region: 'EMEA', currency: 'EUR', scopeMethod: 'content_group_by_department' },
  { code: 'HM2020', name: 'Halvorsen Medical Ltd.', country: 'United Kingdom', region: 'EMEA', currency: 'GBP', scopeMethod: 'content_group_by_department' },
  { code: 'HM3010', name: 'Halvorsen Medical Sdn. Bhd.', country: 'Malaysia', region: 'APAC', currency: 'MYR', scopeMethod: 'country_group' },
  { code: 'HM3020', name: 'Halvorsen Medical Philippines Inc.', country: 'Philippines', region: 'APAC', currency: 'PHP', scopeMethod: 'country_group' },
  { code: 'HM4010', name: 'Halvorsen Medical México S.A. de C.V.', country: 'Mexico', region: 'LATAM', currency: 'MXN', scopeMethod: 'chart_of_accounts' },
];

export const SCOPE_METHOD_LABELS: Record<ScopeMethod, string> = {
  content_group_by_department: "Content group matched to the user's department",
  chart_of_accounts: 'Billing scope restricted by chart of accounts',
  country_group: 'One billing security group covering the whole country',
};

/** R9: every new account gets this license, restricted to the user's chart of accounts. */
export const DEFAULT_LICENSE = 'Purchasing';
export const DEFAULT_ACCESS_RESTRICTION = "User's chart of accounts";

export function entityByName(name: string | undefined): Entity | undefined {
  return ENTITIES.find((e) => e.name === name);
}

export function entityByCode(code: string | undefined): Entity | undefined {
  return ENTITIES.find((e) => e.code === code);
}
