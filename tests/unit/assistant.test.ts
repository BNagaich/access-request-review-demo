import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../../src/fixtures/scenarios';
import { SUGGESTED_QUESTIONS, askRules, extract } from '../../src/rules/assistant/ask';
import { checkTicket } from '../../src/rules/assistant/checkTicket';
import { ruleContext } from '../../src/state/context';
import { applyAction } from '../../src/state/reducer';
import { buildInitialState } from '../../src/state/seed';
import type { Action, AppState } from '../../src/state/types';

const AT = '2026-12-11T12:00:00.000Z';
const fresh = () => buildInitialState(new Date(AT));
const check = (s: AppState, id: string) => {
  const t = s.tickets[id];
  const { hr, dir } = ruleContext(t);
  return checkTicket(t, hr, dir);
};
const run = (s: AppState, actions: Record<string, unknown>[]) =>
  actions.reduce((st, a) => {
    const r = applyAction(st, { ...a, at: AT } as Action);
    if (r.error) throw new Error(r.error);
    return r.state;
  }, s);

describe('askRules: suggested questions', () => {
  it('EMEA Director approval limit', () => {
    const a = askRules(SUGGESTED_QUESTIONS[0]);
    expect(a.kind).toBe('answer');
    expect(a.text).toBe('The approval limit for a Director in EMEA is 90,000 EUR (R7).');
    expect(a.rows).toEqual({ table: 'approval-limits', rowIds: ['EMEA-Director'] });
    expect(a.ruleIds).toEqual(['R7']);
    expect(a.sources.map((s) => s.rowId)).toEqual(['R7', 'EMEA-Director']);
  });
  it('roles that need client approval', () => {
    const a = askRules(SUGGESTED_QUESTIONS[1]);
    expect(a.rows).toEqual({ table: 'roles', rowIds: ['HM_RECEIVING_CLERK', 'HM_CATALOG_EDITOR', 'HM_INVOICE_VIEWER'] });
    expect(a.ruleIds).toContain('H1');
  });
  it('manager has no account', () => {
    const a = askRules(SUGGESTED_QUESTIONS[2]);
    expect(a.ruleIds).toEqual(['R4', 'R5']);
    expect(a.rows).toEqual({ table: 'comment-templates', rowIds: ['manager-no-account'] });
  });
  it('access scope for Malaysia', () => {
    const a = askRules(SUGGESTED_QUESTIONS[3]);
    expect(a.rows).toEqual({ table: 'companies', rowIds: ['HM3010'] });
    expect(a.text).toContain('BSG-HM3010-MY');
    expect(a.sources.map((s) => s.rowId)).toEqual(['R10', 'H2', 'HM3010', 'BSG-HM3010-MY']);
  });
});

describe('askRules: other matches', () => {
  it.each([
    ['approval limit for a senior manager in APAC', 'APAC-Senior-Manager'],
    ['How much can a LATAM VP approve? limit please', 'LATAM-VP'],
    ['limit for a German admin assistant', 'EMEA-Admin-Assistant'],
    ['limit for a UK senior director', 'EMEA-Senior-Director'],
  ])('%s', (q, rowId) => expect(askRules(q).rows?.rowIds).toEqual([rowId]));
  it.each([
    ['How much can a LATAM analyst approve? limit please', /“Analyst” does not start with a leadership title, so R7 sets the limit to 0 USD in LATAM/],
    ['limit for a German engineer', /“Engineer” does not start with a leadership title, so R7 sets the limit to 0 EUR in EMEA/],
    ['approval limit for a project manager in NA', /“Project Manager” does not start with a leadership title, so R7 sets the limit to 0 USD in NA/],
    ['what is the limit for an analyst', /“Analyst” does not start with a leadership title, so R7 sets the limit to 0 in every region/],
  ])('individual contributors get 0: %s', (q, text) => {
    const a = askRules(q);
    expect(a.text).toMatch(text);
    expect(a.rows).toBeUndefined();
  });
  it('region only lists that region', () => {
    expect(askRules('approval limits in NA').rows?.rowIds).toHaveLength(6);
  });
  it('an unknown title falls back to the region table and explains the leadership rule', () => {
    const a = askRules('approval limit for an EMEA Chief Wizard');
    expect(a.text).toMatch(/every other title gets 0/);
    expect(a.rows?.rowIds).toHaveLength(6);
  });
  it('a rule id alone returns the rule card', () => {
    const a = askRules('Tell me about H4');
    expect(a.ruleIds).toEqual(['H4']);
  });
  it('content group in Germany', () => {
    expect(askRules('Which content group for Germany?').rows).toEqual({ table: 'companies', rowIds: ['HM2010'] });
  });
  it('extracts entities', () => {
    expect(extract('Philippines senior analyst')).toMatchObject({ region: 'APAC', title: 'Senior Analyst', entity: { code: 'HM3020' } });
    expect(extract('north america manager')).toMatchObject({ region: 'NA', title: 'Manager' });
    expect(extract('north america manager').entity).toBeUndefined();
  });
});

describe('askRules: no match', () => {
  it.each(['What is the weather in Oslo?', 'asdfgh', '', 'Who won the match?'])('%j', (q) => {
    const a = askRules(q);
    expect(a.kind).toBe('no_match');
    expect(a.ruleIds).toEqual([]);
    expect(a.rows).toBeUndefined();
  });
});

describe('checkTicket', () => {
  it('flags every inconsistency on the imported record', () => {
    const r = check(fresh(), 'REQ-1029');
    expect(r.inconsistencies.map((l) => l.ruleId)).toEqual(['F1', 'F2', 'H1', 'R7']);
    expect(r.inconsistencies[2].text).toContain('HM_CATALOG_EDITOR');
    // A Senior Analyst is an individual contributor: the imported 5,000 limit breaks R7.
    expect(r.inconsistencies[3].text).toBe('Approval limit 5,000 EUR was granted, but R7 allows 0 EUR for “Senior Analyst” in EMEA.');
    expect(r.next.text).toMatch(/can’t be reopened/);
  });

  it('seeded history tickets have no inconsistencies', () => {
    const s = fresh();
    for (const id of s.order.filter((x) => x !== 'REQ-1029')) expect(check(s, id).inconsistencies, id).toEqual([]);
  });

  it('every line cites a rule with a Reference link', () => {
    const r = check(fresh(), 'REQ-1042');
    for (const l of [...r.passes, ...r.fails, ...r.human]) {
      expect(l.ruleId).toMatch(/^[RHF]\d+$/);
      expect(l.refs[0]).toMatchObject({ table: 'rules', rowId: l.ruleId });
    }
  });

  it.each(SCENARIOS.map((s) => [s.number, s.title, s] as const))('scenario %d (%s): next action at the start', (_n, _t, sc) => {
    const r = check(fresh(), sc.seedTicketId);
    if (sc.demo.correctedType) {
      expect(r.next.ruleIds).toEqual(['R1']);
      expect(r.human.some((l) => l.ruleId === 'R1')).toBe(true);
    } else {
      expect(r.next.text).toMatch(/Move on to Identity checks/);
    }
    if (sc.expectedOutcome === 'closed_incomplete') {
      expect(r.fails.some((l) => ['R2', 'R3', 'R4', 'R12'].includes(l.ruleId))).toBe(true);
    }
    expect(r.inconsistencies).toEqual([]);
  });

  it.each(SCENARIOS.filter((s) => s.expectedOutcome === 'closed_incomplete' && s.rules.includes('R5')).map((s) => [s.title, s.seedTicketId] as const))(
    '%s: after identity checks the next action is closing incomplete',
    (_t, id) => {
      const s = run(fresh(), [{ type: 'ADVANCE', ticketId: id }]);
      const r = check(s, id);
      expect(r.next.ruleIds).toEqual(['R5']);
      expect(r.next.text).toMatch(/Close the ticket as incomplete/);
    },
  );

  it('extra role scenario: the next action in setup is sending for approval, then waiting', () => {
    let s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1048' }, { type: 'ADVANCE', ticketId: 'REQ-1048' }]);
    expect(check(s, 'REQ-1048').next.ruleIds).toEqual(['H1']);
    s = run(s, [{ type: 'REQUEST_APPROVAL', ticketId: 'REQ-1048' }]);
    expect(check(s, 'REQ-1048').next.text).toMatch(/Wait for the client team/);
  });

  it('billing-group scenario asks for H3 before approval', () => {
    const s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1051' }, { type: 'ADVANCE', ticketId: 'REQ-1051' }]);
    expect(check(s, 'REQ-1051').next.ruleIds).toEqual(['H3']);
  });

  it('department problem: notify the client team', () => {
    const s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1053' }, { type: 'ADVANCE', ticketId: 'REQ-1053' }]);
    expect(check(s, 'REQ-1053').next.ruleIds).toEqual(['H5']);
  });

  it('finish: F1 then F2 then close', () => {
    let s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1049' }, { type: 'ADVANCE', ticketId: 'REQ-1049' }, { type: 'ADVANCE', ticketId: 'REQ-1049' }]);
    expect(check(s, 'REQ-1049').next.ruleIds).toEqual(['F1']);
    s = run(s, [{ type: 'POST_REQUEST_COMMENT', ticketId: 'REQ-1049' }]);
    expect(check(s, 'REQ-1049').next.ruleIds).toEqual(['F2']);
    s = run(s, [{ type: 'REQUEST_GROUP_ADD', ticketId: 'REQ-1049', from: 'Supervisor' }]);
    expect(check(s, 'REQ-1049').next.text).toMatch(/Close the ticket as complete/);
    s = run(s, [{ type: 'CLOSE_COMPLETE', ticketId: 'REQ-1049', closingComment: 'Done' }]);
    const done = check(s, 'REQ-1049');
    expect(done.inconsistencies).toEqual([]);
    expect(done.next.text).toMatch(/Nothing to do/);
  });

  it('closed incomplete ticket reports its failing rule', () => {
    const r = check(fresh(), 'REQ-1031');
    expect(r.fails.map((l) => l.ruleId)).toContain('R3');
    expect(r.passes.some((l) => l.later)).toBe(false);
  });

  it('never changes the ticket', () => {
    const s = fresh();
    const before = JSON.stringify(s.tickets['REQ-1029']);
    check(s, 'REQ-1029');
    expect(JSON.stringify(s.tickets['REQ-1029'])).toBe(before);
  });
});
