// Stage statuses, stage count, the Next label and closed-ticket wording (review items 2–6).
import { describe, expect, it } from 'vitest';
import { checkTicket } from '../../src/rules/assistant/checkTicket';
import { NEXT_STAGE, STAGES, STAGE_STATUS_TEXT, evaluateStage, isClosed, stageStatusText, stageStatuses, visibleStages } from '../../src/rules/process';
import type { StageId, Ticket } from '../../src/rules/types';
import { ruleContext } from '../../src/state/context';
import { applyAction } from '../../src/state/reducer';
import { buildInitialState } from '../../src/state/seed';
import type { Action, AppState } from '../../src/state/types';

const AT = '2026-12-11T12:00:00.000Z';
const fresh = () => buildInitialState(new Date(AT));
const run = (s: AppState, actions: Record<string, unknown>[]) =>
  actions.reduce((st, a) => {
    const r = applyAction(st, { ...a, at: AT } as Action);
    if (r.error) throw new Error(r.error);
    return r.state;
  }, s);
const statuses = (t: Ticket) => {
  const { hr, dir } = ruleContext(t);
  return stageStatuses(t, hr, dir);
};
const allRows = (t: Ticket) => {
  const { hr, dir } = ruleContext(t);
  return STAGES.flatMap((s) => evaluateStage(s.id as StageId, t, hr, dir).rows);
};
const check = (t: Ticket) => {
  const { hr, dir } = ruleContext(t);
  return checkTicket(t, hr, dir);
};

describe('stage status labels', () => {
  it('an open ticket whose checks all pass is "Ready to continue", not "Needs action"', () => {
    const s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1042' }]);
    const st = statuses(s.tickets['REQ-1042']);
    expect(st.identity).toBe('ready');
    expect(STAGE_STATUS_TEXT[st.identity]).toBe('Ready to continue');
    expect(statuses(fresh().tickets['REQ-1042']).intake).toBe('ready');
  });

  it('"Needs action" only when a human decision is pending', () => {
    expect(statuses(fresh().tickets['REQ-1050']).intake).toBe('needs_action'); // R1 correction
    const s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1048' }, { type: 'ADVANCE', ticketId: 'REQ-1048' }]);
    expect(statuses(s.tickets['REQ-1048']).setup).toBe('needs_action'); // send for H1 approval
  });

  it('a stage waiting on the client team says so', () => {
    const t = fresh().tickets['REQ-1036'];
    expect(t.state).toBe('awaiting_approval');
    expect(statuses(t).approvals).toBe('waiting');
    expect(STAGE_STATUS_TEXT.waiting).toBe('Waiting on client team');
  });

  it('Finish reads "Ready to close" once F1 and F2 are done', () => {
    expect(stageStatusText('finish', 'ready')).toBe('Ready to close');
    expect(stageStatusText('identity', 'ready')).toBe('Ready to continue');
  });

  it('closed incomplete: R5 is "Done — closed incomplete", the stage is "Stopped here", nothing needs action', () => {
    const s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1043' }, { type: 'CLOSE_INCOMPLETE', ticketId: 'REQ-1043' }]);
    const t = s.tickets['REQ-1043'];
    const st = statuses(t);
    expect(st).toEqual({ intake: 'passed', identity: 'stopped', setup: 'not_reached', approvals: 'not_needed', finish: 'not_reached' });
    expect(STAGE_STATUS_TEXT.stopped).toBe('Stopped here');
    const rows = allRows(t);
    expect(rows.find((r) => r.id === 'R5')?.result.result).toBe('fired');
    expect(rows.some((r) => r.result.result === 'needs_action' || r.result.result === 'waiting')).toBe(false);
  });

  it('no closed seeded ticket has a stage or row that needs action', () => {
    const s = fresh();
    for (const t of Object.values(s.tickets).filter(isClosed)) {
      expect(Object.values(statuses(t)), t.id).not.toContain('needs_action');
      expect(Object.values(statuses(t)), t.id).not.toContain('ready');
      expect(allRows(t).map((r) => r.result.result), t.id).not.toContain('needs_action');
    }
  });

  it('the imported record shows its missing steps as "not done", not "needs action"', () => {
    const t = fresh().tickets['REQ-1029'];
    const finish = allRows(t).filter((r) => r.id === 'F1' || r.id === 'F2');
    expect(finish.map((r) => r.result.result)).toEqual(['not_done', 'not_done']);
    expect(statuses(t).finish).toBe('blocked');
  });
});

describe('five stages, always', () => {
  it('every ticket shows all five stages in order', () => {
    expect(visibleStages().map((s) => s.title)).toEqual(['Intake', 'Identity checks', 'Account setup', 'Approvals', 'Finish']);
  });

  it('approvals is "Not needed" when nothing needs the client team, and counts as a stage anyway', () => {
    expect(statuses(fresh().tickets['REQ-1042']).approvals).toBe('not_needed');
    expect(statuses(fresh().tickets['REQ-1046']).approvals).toBe('not_needed');
    expect(STAGE_STATUS_TEXT.not_needed).toBe('Not needed');
  });

  it('approvals is "Not started" when a later approval is needed, and "Passed" after it is approved', () => {
    expect(statuses(fresh().tickets['REQ-1048']).approvals).toBe('not_started');
    const t = fresh().tickets['REQ-1038']; // history: H1 approved, closed complete
    expect(statuses(t).approvals).toBe('passed');
    expect(statuses(t).finish).toBe('passed');
  });

  it('a rejection stops the ticket at Approvals', () => {
    const t = fresh().tickets['REQ-1035'];
    expect(statuses(t).approvals).toBe('stopped');
    expect(statuses(t).finish).toBe('not_reached');
  });
});

describe('Next stage label', () => {
  it('names the stage the button actually leads to', () => {
    expect(NEXT_STAGE).toEqual({ intake: 'identity', identity: 'setup', setup: 'finish', approvals: 'finish' });
  });
  it('REQ-1036 is waiting at Approvals; its next stage is Finish', () => {
    const t = fresh().tickets['REQ-1036'];
    expect(NEXT_STAGE.approvals).toBe('finish');
    const { hr, dir } = ruleContext(t);
    expect(evaluateStage('approvals', t, hr, dir).blockedReason).toMatch(/returns the ticket to Account setup/);
  });
});

describe('Assistant on closed tickets', () => {
  it('lists nothing under "Needs a person" for any closed ticket', () => {
    const s = fresh();
    for (const t of Object.values(s.tickets).filter(isClosed)) expect(check(t).human, t.id).toEqual([]);
  });

  it('the imported record: F1 and F2 only under Inconsistencies, with the "can’t be reopened" next action', () => {
    const r = check(fresh().tickets['REQ-1029']);
    expect(r.human).toEqual([]);
    expect(r.inconsistencies.map((l) => l.ruleId)).toEqual(expect.arrayContaining(['F1', 'F2']));
    expect([...r.passes, ...r.fails].some((l) => l.ruleId === 'F1' || l.ruleId === 'F2')).toBe(false);
    expect(r.next.text).toMatch(/Closed tickets can’t be reopened/);
    expect(r.headline).toMatch(/0 items need a person/);
  });

  it('R5 counts as done, not as something a person must do', () => {
    const r = check(fresh().tickets['REQ-1031']);
    expect(r.passes.find((l) => l.ruleId === 'R5')?.text).toMatch(/Fired/);
    expect(r.human).toEqual([]);
  });
});
