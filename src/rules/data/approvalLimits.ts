// R7: approval limit by region and HR title. Each region approves in one policy currency.
import type { Region } from '../types';

export interface ApprovalLimitRow {
  id: string;
  region: Region;
  title: string;
  limit: number;
  currency: string;
}

export const TITLES = ['Coordinator', 'Analyst', 'Senior Analyst', 'Engineer', 'Manager', 'Senior Manager', 'Director'] as const;

const row = (region: Region, currency: string, title: string, limit: number): ApprovalLimitRow => ({
  id: `${region}-${title.replace(/\s+/g, '-')}`,
  region,
  title,
  limit,
  currency,
});

export const APPROVAL_LIMIT_ROWS: ApprovalLimitRow[] = [
  row('NA', 'USD', 'Coordinator', 1000),
  row('NA', 'USD', 'Analyst', 2500),
  row('NA', 'USD', 'Senior Analyst', 5000),
  row('NA', 'USD', 'Engineer', 5000),
  row('NA', 'USD', 'Manager', 25000),
  row('NA', 'USD', 'Senior Manager', 50000),
  row('NA', 'USD', 'Director', 100000),
  row('EMEA', 'EUR', 'Coordinator', 1000),
  row('EMEA', 'EUR', 'Analyst', 2500),
  row('EMEA', 'EUR', 'Senior Analyst', 5000),
  row('EMEA', 'EUR', 'Engineer', 5000),
  row('EMEA', 'EUR', 'Manager', 20000),
  row('EMEA', 'EUR', 'Senior Manager', 45000),
  row('EMEA', 'EUR', 'Director', 90000),
  row('APAC', 'USD', 'Coordinator', 750),
  row('APAC', 'USD', 'Analyst', 2000),
  row('APAC', 'USD', 'Senior Analyst', 4000),
  row('APAC', 'USD', 'Engineer', 4000),
  row('APAC', 'USD', 'Manager', 20000),
  row('APAC', 'USD', 'Senior Manager', 40000),
  row('APAC', 'USD', 'Director', 75000),
  row('LATAM', 'USD', 'Coordinator', 750),
  row('LATAM', 'USD', 'Analyst', 2000),
  row('LATAM', 'USD', 'Senior Analyst', 4000),
  row('LATAM', 'USD', 'Engineer', 4000),
  row('LATAM', 'USD', 'Manager', 15000),
  row('LATAM', 'USD', 'Senior Manager', 35000),
  row('LATAM', 'USD', 'Director', 60000),
];

/** A title missing from the table for the user's region gets this limit. */
export const UNKNOWN_TITLE_LIMIT = 0;

export function approvalLimitRow(region: Region, title: string): ApprovalLimitRow | undefined {
  return APPROVAL_LIMIT_ROWS.find((r) => r.region === region && r.title === title);
}
