// The Reference screen's tables, built directly from the data files the rules engine reads.
// Nothing here holds its own numbers: every row is mapped from src/rules/data/*.ts, and each
// table exposes the exact array it was built from (`source`) so a test can prove it.
import { APPROVAL_LIMIT_ROWS, APPROVAL_LIMIT_RULE_TEXT } from './data/approvalLimits';
import { COMMENT_TEMPLATES } from './data/commentTemplates';
import { ENTITIES, SCOPE_METHOD_LABELS, entityByCode } from './data/entities';
import { GROUPS } from './data/groups';
import { ROLES } from './data/roles';
import type { ReferenceTab } from './types';

export interface RefColumn {
  key: string;
  label: string;
  numeric?: boolean;
}

export interface RefRow {
  id: string;
  cells: Record<string, string | number>;
}

export interface RefTable {
  id: Exclude<ReferenceTab, 'rules'>;
  title: string;
  description: string;
  note?: string;
  columns: RefColumn[];
  rows: RefRow[];
  /** The data array this table was built from — the same one the rules engine reads. */
  source: readonly unknown[];
}

export const REFERENCE_TABS: { id: ReferenceTab; label: string }[] = [
  { id: 'rules', label: 'Rules' },
  { id: 'approval-limits', label: 'Approval limits' },
  { id: 'companies', label: 'Companies & regions' },
  { id: 'roles', label: 'Roles' },
  { id: 'groups', label: 'Content groups & billing scopes' },
  { id: 'comment-templates', label: 'Comment templates' },
];

const ROLE_KIND: Record<string, string> = {
  standard: 'Standard — granted by R8',
  default: 'Default — removed by R8',
  extra: 'Extra — needs client team approval (H1)',
};

const SCOPE_SHORT = {
  content_group_by_department: 'Department-based content group',
  chart_of_accounts: 'Chart of accounts',
  country_group: 'Country billing security group',
} as const;

export const REFERENCE_TABLES: Record<RefTable['id'], RefTable> = {
  'approval-limits': {
    id: 'approval-limits',
    title: 'Approval limits',
    description: "R7 looks up the user's region and HR title. Each region approves in one policy currency.",
    note: APPROVAL_LIMIT_RULE_TEXT,
    columns: [
      { key: 'region', label: 'Region' },
      { key: 'title', label: 'Title' },
      { key: 'match', label: 'Applies to' },
      { key: 'limit', label: 'Limit', numeric: true },
      { key: 'currency', label: 'Currency' },
    ],
    rows: APPROVAL_LIMIT_ROWS.map((r) => ({ id: r.id, cells: { region: r.region, title: r.title, match: r.match === 'exact' ? `Exactly “${r.title}”` : `Titles starting with “${r.title}”`, limit: r.limit, currency: r.currency } })),
    source: APPROVAL_LIMIT_ROWS,
  },
  companies: {
    id: 'companies',
    title: 'Companies & regions',
    description: 'Halvorsen Medical legal entities. The entity decides the region, the currency and how R10 sets access scope.',
    columns: [
      { key: 'name', label: 'Entity' },
      { key: 'code', label: 'Company code' },
      { key: 'country', label: 'Country' },
      { key: 'region', label: 'Region' },
      { key: 'currency', label: 'Currency' },
      { key: 'scope', label: 'Access scope (R10)' },
    ],
    rows: ENTITIES.map((e) => ({
      id: e.code,
      cells: { name: e.name, code: e.code, country: e.country, region: e.region, currency: e.currency, scope: `${SCOPE_SHORT[e.scopeMethod]} — ${SCOPE_METHOD_LABELS[e.scopeMethod].toLowerCase()}` },
    })),
    source: ENTITIES,
  },
  roles: {
    id: 'roles',
    title: 'Roles',
    description: 'R8 grants the standard role and removes the default role. Anything else needs an approved H1 item.',
    columns: [
      { key: 'id', label: 'Role' },
      { key: 'name', label: 'Name' },
      { key: 'kind', label: 'Type' },
      { key: 'description', label: 'What it allows' },
    ],
    rows: ROLES.map((r) => ({ id: r.id, cells: { id: r.id, name: r.name, kind: ROLE_KIND[r.kind], description: r.description } })),
    source: ROLES,
  },
  groups: {
    id: 'groups',
    title: 'Content groups & billing scopes',
    description: "R10 gives each user their entity's default group. Any other group needs an approved H2 item. NA and LATAM entities use the chart of accounts instead of a group.",
    columns: [
      { key: 'id', label: 'Group' },
      { key: 'kind', label: 'Type' },
      { key: 'entity', label: 'Entity' },
      { key: 'region', label: 'Region' },
      { key: 'forWho', label: 'Who it is for' },
      { key: 'approval', label: 'Client approval to add' },
    ],
    rows: GROUPS.map((g) => {
      const e = entityByCode(g.entityCode)!;
      const forWho = g.kind === 'content' ? `${g.department} department, ${e.name}` : `Everyone in ${g.country}, ${e.name}`;
      return {
        id: g.id,
        cells: {
          id: g.id,
          kind: g.kind === 'content' ? 'Content group' : 'Billing security group',
          entity: e.name,
          region: e.region,
          forWho,
          approval: 'Not needed for the people it is for (R10 default); needed for anyone else (H2)',
        },
      };
    }),
    source: GROUPS,
  },
  'comment-templates': {
    id: 'comment-templates',
    title: 'Comment templates',
    description: 'Every comment the app posts on a ticket, with its placeholders. The rules fill these in.',
    columns: [
      { key: 'name', label: 'Template' },
      { key: 'postedBy', label: 'Posted by' },
      { key: 'text', label: 'Text' },
    ],
    rows: COMMENT_TEMPLATES.map((t) => ({ id: t.id, cells: { name: t.name, postedBy: t.postedBy, text: t.text } })),
    source: COMMENT_TEMPLATES,
  },
};

export function referenceHref(table: ReferenceTab, rowId?: string): string {
  if (table === 'rules') return rowId ? `/reference/rules?rule=${rowId}` : '/reference/rules';
  return rowId ? `/reference/${table}?row=${encodeURIComponent(rowId)}` : `/reference/${table}`;
}
