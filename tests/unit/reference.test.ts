// Fails if the Reference screen and the rules engine ever read different data.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APPROVAL_LIMIT_ROWS } from '../../src/rules/data/approvalLimits';
import { COMMENT_TEMPLATES, fillTemplate } from '../../src/rules/data/commentTemplates';
import { ENTITIES } from '../../src/rules/data/entities';
import { GROUPS } from '../../src/rules/data/groups';
import { GENERIC_DEFAULT_ROLE, ROLES } from '../../src/rules/data/roles';
import { REFERENCE_TABLES } from '../../src/rules/reference';
import { R10, R7, R8, R9, identityFailureComment, requestComment } from '../../src/rules/rules';
import { DIR, hrFor, hrWith, ticketFor } from './helpers';

const t = ticketFor('new-access-pass');

describe('Reference tables are built from the engine’s own data arrays', () => {
  it.each([
    ['approval-limits', APPROVAL_LIMIT_ROWS],
    ['companies', ENTITIES],
    ['roles', ROLES],
    ['groups', GROUPS],
    ['comment-templates', COMMENT_TEMPLATES],
  ] as const)('%s', (id, source) => {
    const table = REFERENCE_TABLES[id];
    expect(table.source).toBe(source);
    expect(table.rows).toHaveLength(source.length);
  });

  it('the Reference screen never imports data files directly', () => {
    for (const f of ['src/screens/ReferenceScreen.tsx', 'src/components/ReferenceTable.tsx']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/rules\/data\//);
    }
  });
});

describe('every Reference row agrees with what the rules do', () => {
  it('approval limits: R7 returns each row exactly and links to it', () => {
    for (const row of REFERENCE_TABLES['approval-limits'].rows) {
      const r = R7(t, hrWith({ region: row.cells.region as never, title: String(row.cells.title) }), DIR);
      expect(r.outputs).toEqual({ approvalLimit: row.cells.limit, currency: row.cells.currency });
      expect(r.refs?.[0].rowId).toBe(row.id);
    }
  });

  it('companies: R9 links to the entity row; R10 uses the entity’s scope method', () => {
    for (const e of ENTITIES) {
      const hr = hrWith({ company: e.name, region: e.region, country: e.country, department: 'Finance' });
      expect(R9(t, hr, DIR).refs?.[0].rowId).toBe(e.code);
      const r10 = R10(t, hr, DIR);
      const scope = String(REFERENCE_TABLES.companies.rows.find((r) => r.id === e.code)!.cells.scope);
      if (e.scopeMethod === 'chart_of_accounts') {
        expect(scope).toMatch(/^Chart of accounts/);
        expect(r10.outputs?.groups).toEqual([]);
      } else {
        expect(scope).toMatch(e.scopeMethod === 'country_group' ? /^Country billing security group/ : /^Department-based content group/);
        expect((r10.outputs?.groups as string[])[0]).toMatch(e.scopeMethod === 'country_group' ? /^BSG-/ : /^CG-/);
      }
    }
  });

  it('groups: R10 gives each group to exactly the people the row says it is for', () => {
    for (const g of GROUPS) {
      const e = ENTITIES.find((x) => x.code === g.entityCode)!;
      const hr = hrWith({ company: e.name, region: e.region, country: g.country ?? e.country, department: g.department ?? 'Finance' });
      expect(R10(t, hr, DIR).outputs?.groups).toEqual([g.id]);
    }
  });

  it('roles: R8 grants the standard rows and removes the default row', () => {
    const r = R8(t, hrFor(t), DIR);
    expect(r.outputs?.grant).toEqual(ROLES.filter((x) => x.kind === 'standard').map((x) => x.id));
    expect(r.outputs?.remove).toEqual([GENERIC_DEFAULT_ROLE]);
  });

  it('comment templates: what the rules post is the template, filled', () => {
    const m = ticketFor('manager-mismatch');
    expect(identityFailureComment(m, hrFor(m), DIR)).toBe(
      fillTemplate('manager-mismatch', { requestNumber: m.id, label: 'new access', managerOnTicket: m.managerName, managerInHr: hrFor(m)!.managerName }),
    );
    expect(requestComment(t)).toBe(`${t.id} — new access`);
  });

  it('every template id used in the code exists, and every template is used', () => {
    const files: string[] = [];
    const walk = (d: string) => readdirSync(d).forEach((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : files.push(join(d, f))));
    walk('src');
    const used = new Set(files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/fillTemplate\(\s*'([\w-]+)'/g)].map((m) => m[1])));
    // The reducer picks between two rejection templates with a ternary.
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/'(rejected-by-client-team|department-setup-rejected|no-hr-record|manager-mismatch|manager-no-account)'/g)) used.add(m[1]);
    const ids = COMMENT_TEMPLATES.map((x) => x.id);
    for (const u of used) expect(ids).toContain(u);
    for (const id of ids) expect(used.has(id), id).toBe(true);
  });
});
