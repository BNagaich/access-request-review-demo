// R7: approval limit by region and HR title. Each region approves in one policy currency.
//
// The rule: only titles that START with a leadership word get a limit — Manager, Senior Manager,
// Director, Senior Director, VP. "Director, Finance" uses the Director row; "Project Manager"
// does not (it only contains the word). Every other title gets 0. Admin Assistant is the one
// named exception: it gets a small limit, and only on an exact match.
import type { Region } from '../types';

export type TitleMatch = 'prefix' | 'exact';

export interface ApprovalLimitRow {
  id: string;
  region: Region;
  title: string;
  /** prefix: any HR title starting with this word; exact: this title only. */
  match: TitleMatch;
  limit: number;
  currency: string;
}

/** Leadership words, matched at the start of the HR title. */
export const LEADERSHIP_TITLES = ['Manager', 'Senior Manager', 'Director', 'Senior Director', 'VP'] as const;
/** Named exceptions, matched exactly. */
export const EXCEPTION_TITLES = ['Admin Assistant'] as const;
/** Every title with a row in the table. */
export const TITLES = [...EXCEPTION_TITLES, ...LEADERSHIP_TITLES] as const;
/** Common titles that are not in the table (used for explanations and the Assistant only). */
export const NON_LEADERSHIP_EXAMPLES = ['Coordinator', 'Analyst', 'Senior Analyst', 'Engineer', 'Project Manager'] as const;

export const REGION_CURRENCY: Record<Region, string> = { NA: 'USD', EMEA: 'EUR', APAC: 'USD', LATAM: 'USD' };

const row = (region: Region, title: string, limit: number): ApprovalLimitRow => ({
  id: `${region}-${title.replace(/\s+/g, '-')}`,
  region,
  title,
  match: (EXCEPTION_TITLES as readonly string[]).includes(title) ? 'exact' : 'prefix',
  limit,
  currency: REGION_CURRENCY[region],
});

export const APPROVAL_LIMIT_ROWS: ApprovalLimitRow[] = [
  row('NA', 'Admin Assistant', 500),
  row('NA', 'Manager', 25000),
  row('NA', 'Senior Manager', 50000),
  row('NA', 'Director', 100000),
  row('NA', 'Senior Director', 150000),
  row('NA', 'VP', 250000),
  row('EMEA', 'Admin Assistant', 500),
  row('EMEA', 'Manager', 20000),
  row('EMEA', 'Senior Manager', 45000),
  row('EMEA', 'Director', 90000),
  row('EMEA', 'Senior Director', 135000),
  row('EMEA', 'VP', 225000),
  row('APAC', 'Admin Assistant', 300),
  row('APAC', 'Manager', 20000),
  row('APAC', 'Senior Manager', 40000),
  row('APAC', 'Director', 75000),
  row('APAC', 'Senior Director', 110000),
  row('APAC', 'VP', 180000),
  row('LATAM', 'Admin Assistant', 300),
  row('LATAM', 'Manager', 15000),
  row('LATAM', 'Senior Manager', 35000),
  row('LATAM', 'Director', 60000),
  row('LATAM', 'Senior Director', 90000),
  row('LATAM', 'VP', 150000),
];

/** Every title that is not a leadership title (and not a named exception) gets this limit. */
export const UNKNOWN_TITLE_LIMIT = 0;

const clean = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** Does `title` start with `word` as a whole word? "Manager, Finance" yes; "Managerial" no. */
export function startsWithTitle(title: string, word: string): boolean {
  const t = clean(title);
  const w = clean(word);
  return t === w || (t.startsWith(w) && /^[^a-z0-9]/.test(t.slice(w.length)));
}

/** The table row R7 uses for this region and HR title, or undefined when the limit is 0. */
export function approvalLimitRow(region: Region, title: string): ApprovalLimitRow | undefined {
  const rows = APPROVAL_LIMIT_ROWS.filter((r) => r.region === region);
  const exact = rows.find((r) => r.match === 'exact' && clean(r.title) === clean(title));
  if (exact) return exact;
  // Longest leadership word first, so "Senior Director …" never falls back to a shorter match.
  return rows
    .filter((r) => r.match === 'prefix')
    .sort((a, b) => b.title.length - a.title.length)
    .find((r) => startsWithTitle(title, r.title));
}

export interface ApprovalLimit {
  limit: number;
  currency: string;
  row?: ApprovalLimitRow;
}

/** R7's answer for a region and HR title. Always in the region's policy currency. */
export function approvalLimitFor(region: Region, title: string): ApprovalLimit {
  const r = approvalLimitRow(region, title);
  return r ? { limit: r.limit, currency: r.currency, row: r } : { limit: UNKNOWN_TITLE_LIMIT, currency: REGION_CURRENCY[region] };
}

export const APPROVAL_LIMIT_RULE_TEXT =
  'Only titles that start with a leadership word — Manager, Senior Manager, Director, Senior Director or VP — get a limit, so “Director, Finance” uses the Director row. Every other title gets 0: individual contributors such as Analyst or Engineer, and titles like “Project Manager” that only contain a leadership word. Admin Assistant is the one exception, with the small limit listed. The limit can never exceed the table value.';
