// R10 and H2: content groups (EMEA entities, by department) and billing security groups
// (APAC entities, one per country). Any group beyond a user's R10 default needs H2.
export interface GroupRow {
  id: string;
  kind: 'content' | 'billing';
  entityCode: string;
  /** Content groups: the department it serves. */
  department?: string;
  /** Billing security groups: the country it covers. */
  country?: string;
}

const cg = (entityCode: string, department: string): GroupRow => ({
  id: `CG-${entityCode}-${department.toUpperCase().replace(/\s+/g, '-')}`,
  kind: 'content',
  entityCode,
  department,
});
const bsg = (entityCode: string, country: string, iso: string): GroupRow => ({ id: `BSG-${entityCode}-${iso}`, kind: 'billing', entityCode, country });

export const GROUPS: GroupRow[] = [
  cg('HM2010', 'Finance'),
  cg('HM2010', 'Marketing'),
  cg('HM2010', 'Operations'),
  cg('HM2020', 'Finance'),
  cg('HM2020', 'Marketing'),
  cg('HM2020', 'Operations'),
  bsg('HM3010', 'Malaysia', 'MY'),
  bsg('HM3020', 'Philippines', 'PH'),
];

export function contentGroupFor(entityCode: string, department: string): GroupRow | undefined {
  return GROUPS.find((g) => g.kind === 'content' && g.entityCode === entityCode && g.department === department);
}

export function countryGroupFor(entityCode: string, country: string): GroupRow | undefined {
  return GROUPS.find((g) => g.kind === 'billing' && g.entityCode === entityCode && g.country === country);
}

/** Name a group the client team creates when it fixes a setup problem (H5). */
export function newGroupId(kind: GroupRow['kind'], entityCode: string, label: string): string {
  return `${kind === 'content' ? 'CG' : 'BSG'}-${entityCode}-${label.toUpperCase().replace(/\s+/g, '-')}`;
}
