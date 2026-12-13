import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../../src/fixtures/scenarios';
import { TRANSITIONS, canTransition } from '../../src/state/machine';
import { applyAction } from '../../src/state/reducer';
import { buildInitialState } from '../../src/state/seed';
import type { Action, AppState } from '../../src/state/types';
import type { TicketState } from '../../src/rules/types';
import { AT } from './helpers';

type A = Action extends infer X ? (X extends { at: string } ? Omit<X, 'at'> : X) : never;

function run(state: AppState, actions: A[]): AppState {
  let s = state;
  for (const a of actions) {
    const r = applyAction(s, { ...a, at: AT } as Action);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

function attempt(state: AppState, a: A) {
  return applyAction(state, { ...a, at: AT } as Action);
}

const fresh = () => buildInitialState(new Date(AT));
const T = (s: AppState, id: string) => s.tickets[id];
const pendingApproval = (s: AppState, id: string) => T(s, id).approvals.find((a) => a.status === 'pending')!.id;

describe('initial state', () => {
  it('seeds one open ticket per scenario plus a replayed history', () => {
    const s = fresh();
    expect(s.order).toHaveLength(SCENARIOS.length + 16);
    for (const sc of SCENARIOS) expect(s.tickets[sc.seedTicketId].state).toBe('open');
    expect(s.order.slice(0, 4)).toEqual(['REQ-1026', 'REQ-1027', 'REQ-1028', 'REQ-1029']); // oldest first
    expect(s.tickets['REQ-1029'].imported).toBe(true);
  });
  it('history tickets reach their expected outcomes with close reasons and timestamps', () => {
    const s = fresh();
    const pick = (id: string) => [s.tickets[id].state, s.tickets[id].closeReason ?? null];
    expect(pick('REQ-1026')).toEqual(['closed_incomplete', 'manager_mismatch']);
    expect(pick('REQ-1027')).toEqual(['closed_incomplete', 'no_hr_record']);
    expect(pick('REQ-1028')).toEqual(['closed_incomplete', 'manager_mismatch']);
    expect(pick('REQ-1030')).toEqual(['closed_complete', null]);
    expect(pick('REQ-1031')).toEqual(['closed_incomplete', 'manager_mismatch']);
    expect(pick('REQ-1032')).toEqual(['closed_incomplete', 'manager_no_account']);
    expect(pick('REQ-1033')).toEqual(['closed_complete', null]);
    expect(pick('REQ-1034')).toEqual(['closed_incomplete', 'department_mismatch']);
    expect(pick('REQ-1035')).toEqual(['closed_incomplete', 'rejected_by_client_team']);
    expect(pick('REQ-1036')).toEqual(['awaiting_approval', null]);
    expect(pick('REQ-1037')).toEqual(['awaiting_approval', null]);
    expect(pick('REQ-1038')).toEqual(['closed_complete', null]);
    expect(pick('REQ-1039')).toEqual(['closed_complete', null]);
    expect(pick('REQ-1040')).toEqual(['closed_incomplete', 'no_hr_record']);
    expect(pick('REQ-1041')).toEqual(['identity_check', null]);
    for (const t of Object.values(s.tickets).filter((x) => !x.imported)) {
      expect(t.updatedAt >= t.createdAt).toBe(true);
      if (t.closedAt) expect(t.closedAt).toBe(t.updatedAt);
    }
    expect(s.tickets['REQ-1038'].granted?.roles).toEqual(['HM_REQUESTER', 'HM_INVOICE_VIEWER']);
  });
  it('history log is chronological', () => {
    const at = fresh().log.map((l) => l.at);
    expect(at).toEqual([...at].sort());
  });
  it('CREATE_TICKET makes a fresh ticket with the next number', () => {
    const s = run(fresh(), [{ type: 'CREATE_TICKET', scenarioId: 'new-access-pass' }]);
    expect(T(s, 'REQ-1054').state).toBe('open');
    expect(T(s, 'REQ-1054').scenarioId).toBe('new-access-pass');
  });
});

describe('state machine table', () => {
  const all: TicketState[] = ['open', 'identity_check', 'account_setup', 'awaiting_approval', 'finishing', 'closed_complete', 'closed_incomplete'];
  it('closed states have no exits', () => {
    expect(TRANSITIONS.closed_complete).toEqual([]);
    expect(TRANSITIONS.closed_incomplete).toEqual([]);
  });
  it('only identity_check, account_setup and awaiting_approval can close incomplete', () => {
    expect(all.filter((s) => canTransition(s, 'closed_incomplete'))).toEqual(['identity_check', 'account_setup', 'awaiting_approval']);
  });
  it('only finishing can close complete', () => {
    expect(all.filter((s) => canTransition(s, 'closed_complete'))).toEqual(['finishing']);
  });
});

describe('allowed transitions', () => {
  it('open → identity_check → account_setup → finishing → closed_complete (scenario 1)', () => {
    const id = 'REQ-1042';
    let s = run(fresh(), [{ type: 'ADVANCE', ticketId: id }]);
    expect(T(s, id).state).toBe('identity_check');
    s = run(s, [{ type: 'ADVANCE', ticketId: id }]);
    expect(T(s, id).state).toBe('account_setup');
    s = run(s, [{ type: 'ADVANCE', ticketId: id }]);
    expect(T(s, id).state).toBe('finishing');
    s = run(s, [
      { type: 'POST_REQUEST_COMMENT', ticketId: id },
      { type: 'REQUEST_GROUP_ADD', ticketId: id, from: 'Supervisor' },
      { type: 'CLOSE_COMPLETE', ticketId: id, closingComment: 'Done.' },
    ]);
    expect(T(s, id).state).toBe('closed_complete');
    expect(T(s, id).comments.map((c) => c.source)).toEqual(['F1', 'F2', 'Closing comment']);
    expect(T(s, id).comments[0].text).toBe('REQ-1042 — new access');
  });

  it('every transition writes exactly one transition log entry', () => {
    const id = 'REQ-1042';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
      { type: 'POST_REQUEST_COMMENT', ticketId: id },
      { type: 'REQUEST_GROUP_ADD', ticketId: id, from: 'Supervisor' },
      { type: 'CLOSE_COMPLETE', ticketId: id, closingComment: 'Done.' },
    ]);
    const transitions = s.log.filter((l) => l.ticketId === id && l.transition);
    expect(transitions.map((l) => l.result)).toEqual([
      'open → identity_check',
      'identity_check → account_setup',
      'account_setup → finishing',
      'finishing → closed_complete',
    ]);
  });

  it('identity_check → closed_incomplete via R5 with F1 and template comment', () => {
    const id = 'REQ-1043';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'CLOSE_INCOMPLETE', ticketId: id },
    ]);
    expect(T(s, id).state).toBe('closed_incomplete');
    expect(T(s, id).closedAtStage).toBe('identity');
    expect(T(s, id).comments.map((c) => c.source)).toEqual(['F1', 'R5']);
    expect(T(s, id).comments[1].text).toMatch(/correct the manager/);
  });

  it('account_setup → awaiting_approval → account_setup on approve (H1)', () => {
    const id = 'REQ-1048';
    let s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
      { type: 'REQUEST_APPROVAL', ticketId: id },
    ]);
    expect(T(s, id).state).toBe('awaiting_approval');
    s = run(s, [{ type: 'DECIDE_APPROVAL', approvalId: pendingApproval(s, id), decision: 'approve' }]);
    expect(T(s, id).state).toBe('account_setup');
    s = run(s, [{ type: 'ADVANCE', ticketId: id }]);
    expect(T(s, id).state).toBe('finishing');
  });

  it('awaiting_approval → closed_incomplete on reject', () => {
    const id = 'REQ-1048';
    let s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
      { type: 'REQUEST_APPROVAL', ticketId: id },
    ]);
    s = run(s, [{ type: 'DECIDE_APPROVAL', approvalId: pendingApproval(s, id), decision: 'reject', reason: 'Not needed' }]);
    expect(T(s, id).state).toBe('closed_incomplete');
    expect(T(s, id).comments.map((c) => c.source)).toEqual(['F1', 'H1']);
  });

  it('account_setup → closed_incomplete on R12 mismatch', () => {
    const id = 'REQ-1047';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
      { type: 'SET_REQUESTED_DEPARTMENT', ticketId: id, department: 'Marketing' },
      { type: 'CLOSE_INCOMPLETE', ticketId: id },
    ]);
    expect(T(s, id).state).toBe('closed_incomplete');
    expect(T(s, id).comments[1].text).toMatch(/updated in the HR system first/);
  });

  it('H5: notify client team, wait, then continue', () => {
    const id = 'REQ-1053';
    let s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
    ]);
    expect(attempt(s, { type: 'ADVANCE', ticketId: id }).error).toMatch(/H5|R10/);
    s = run(s, [{ type: 'NOTIFY_CLIENT_TEAM', ticketId: id }]);
    expect(T(s, id).state).toBe('awaiting_approval');
    s = run(s, [{ type: 'DECIDE_APPROVAL', approvalId: pendingApproval(s, id), decision: 'approve' }]);
    s = run(s, [{ type: 'ADVANCE', ticketId: id }]);
    expect(T(s, id).state).toBe('finishing');
  });

  it('R1 correction changes the path', () => {
    const id = 'REQ-1050';
    expect(attempt(fresh(), { type: 'ADVANCE', ticketId: id }).error).toMatch(/R1/);
    const s = run(fresh(), [
      { type: 'CORRECT_TYPE', ticketId: id, requestType: 'reactivate_account' },
      { type: 'ADVANCE', ticketId: id },
    ]);
    expect(T(s, id).state).toBe('identity_check');
    expect(T(s, id).correctedType).toBe('reactivate_account');
  });
});

describe('rejected transitions', () => {
  it('cannot advance past a failed identity check', () => {
    const s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1045' }]);
    expect(attempt(s, { type: 'ADVANCE', ticketId: 'REQ-1045' }).error).toMatch(/identity check failed/);
  });
  it('cannot close incomplete when nothing failed', () => {
    const s = run(fresh(), [{ type: 'ADVANCE', ticketId: 'REQ-1042' }]);
    expect(attempt(s, { type: 'CLOSE_INCOMPLETE', ticketId: 'REQ-1042' }).error).toMatch(/Nothing has failed/);
  });
  it('cannot close complete before Finish', () => {
    expect(attempt(fresh(), { type: 'CLOSE_COMPLETE', ticketId: 'REQ-1042', closingComment: 'x' }).error).toMatch(/Finish/);
  });
  it('cannot close complete without F1 / F2', () => {
    const id = 'REQ-1042';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
    ]);
    expect(attempt(s, { type: 'CLOSE_COMPLETE', ticketId: id, closingComment: 'x' }).error).toMatch(/F1/);
    const s2 = run(s, [{ type: 'POST_REQUEST_COMMENT', ticketId: id }]);
    expect(attempt(s2, { type: 'CLOSE_COMPLETE', ticketId: id, closingComment: 'x' }).error).toMatch(/F2/);
  });
  it('cannot advance out of awaiting_approval', () => {
    const id = 'REQ-1048';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
      { type: 'REQUEST_APPROVAL', ticketId: id },
    ]);
    expect(attempt(s, { type: 'ADVANCE', ticketId: id }).error).toMatch(/Waiting on client team/);
  });
  it('cannot advance setup with an unapproved extra role', () => {
    const id = 'REQ-1048';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
    ]);
    expect(attempt(s, { type: 'ADVANCE', ticketId: id }).error).toMatch(/H1/);
  });
  it('H2 approval cannot be requested before H3 is recorded', () => {
    const id = 'REQ-1051';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
    ]);
    expect(attempt(s, { type: 'REQUEST_APPROVAL', ticketId: id }).error).toMatch(/H3/);
    const s2 = run(s, [
      { type: 'RECORD_NECESSITY', ticketId: id, project: 'P', reason: 'R' },
      { type: 'REQUEST_APPROVAL', ticketId: id },
    ]);
    expect(T(s2, id).approvals[0].justification).toMatch(/Project: P/);
  });
  it('reject requires a reason', () => {
    const id = 'REQ-1048';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'ADVANCE', ticketId: id },
      { type: 'REQUEST_APPROVAL', ticketId: id },
    ]);
    expect(attempt(s, { type: 'DECIDE_APPROVAL', approvalId: pendingApproval(s, id), decision: 'reject', reason: '  ' }).error).toMatch(/reason/);
  });
  it('closed tickets are read-only', () => {
    const id = 'REQ-1043';
    const s = run(fresh(), [
      { type: 'ADVANCE', ticketId: id },
      { type: 'CLOSE_INCOMPLETE', ticketId: id },
    ]);
    for (const a of [
      { type: 'ADVANCE', ticketId: id },
      { type: 'CLOSE_INCOMPLETE', ticketId: id },
      { type: 'POST_REQUEST_COMMENT', ticketId: id },
    ] as A[]) {
      expect(attempt(s, a).error).toMatch(/read-only/);
    }
  });
  it('rejection leaves state unchanged and records lastError', () => {
    const s = fresh();
    const r = attempt(s, { type: 'ADVANCE', ticketId: 'REQ-1050' });
    expect(r.state.tickets).toBe(s.tickets);
    expect(r.state.log).toBe(s.log);
    expect(r.state.lastError?.message).toBe(r.error);
  });
  it('unknown ticket is rejected', () => {
    expect(attempt(fresh(), { type: 'ADVANCE', ticketId: 'REQ-0000' }).error).toMatch(/does not exist/);
  });
});

describe('pause switch', () => {
  it('rejects every action while paused and logs the toggle', () => {
    let s = run(fresh(), [{ type: 'TOGGLE_PAUSE' }]);
    expect(s.paused).toBe(true);
    expect(s.log[s.log.length - 1].action).toBe('Processing paused');
    const actions: A[] = [
      { type: 'ADVANCE', ticketId: 'REQ-1042' },
      { type: 'CREATE_TICKET', scenarioId: 'new-access-pass' },
      { type: 'CORRECT_TYPE', ticketId: 'REQ-1050', requestType: 'reactivate_account' },
      { type: 'CLOSE_INCOMPLETE', ticketId: 'REQ-1043' },
    ];
    for (const a of actions) {
      const r = attempt(s, a);
      expect(r.error).toMatch(/paused/);
      expect(r.state.tickets).toBe(s.tickets);
    }
    s = run(s, [{ type: 'TOGGLE_PAUSE' }]);
    expect(s.paused).toBe(false);
    expect(s.log[s.log.length - 1].action).toBe('Processing resumed');
    s = run(s, [{ type: 'ADVANCE', ticketId: 'REQ-1042' }]);
    expect(T(s, 'REQ-1042').state).toBe('identity_check');
  });
  it('RESET restores the seed and unpauses', () => {
    const s = run(fresh(), [{ type: 'TOGGLE_PAUSE' }, { type: 'RESET' }]);
    expect(s.paused).toBe(false);
    expect(s.order).toHaveLength(SCENARIOS.length + 16);
  });
});

describe('every scenario reaches its expected outcome via the reducer', () => {
  for (const sc of SCENARIOS) {
    it(`${sc.number}. ${sc.title}`, () => {
      let s = run(fresh(), [{ type: 'CREATE_TICKET', scenarioId: sc.id }]);
      const id = s.order[s.order.length - 1];
      if (sc.demo.correctedType) s = run(s, [{ type: 'CORRECT_TYPE', ticketId: id, requestType: sc.demo.correctedType }]);
      s = run(s, [{ type: 'ADVANCE', ticketId: id }]);
      if (sc.expectedOutcome === 'closed_incomplete') {
        if (!sc.rules.includes('R5')) s = run(s, [{ type: 'ADVANCE', ticketId: id }]); // R12 fails at Account setup
        s = run(s, [{ type: 'CLOSE_INCOMPLETE', ticketId: id }]);
        expect(T(s, id).state).toBe('closed_incomplete');
        return;
      }
      s = run(s, [{ type: 'ADVANCE', ticketId: id }]);
      if (T(s, id).necessity === undefined && sc.demo.project) {
        s = run(s, [{ type: 'RECORD_NECESSITY', ticketId: id, project: sc.demo.project, reason: sc.demo.reason ?? '' }]);
      }
      if (sc.id === 'department-problem') s = run(s, [{ type: 'NOTIFY_CLIENT_TEAM', ticketId: id }]);
      else if (sc.expectedApproval) s = run(s, [{ type: 'REQUEST_APPROVAL', ticketId: id }]);
      if (sc.expectedApproval) s = run(s, [{ type: 'DECIDE_APPROVAL', approvalId: pendingApproval(s, id), decision: 'approve' }]);
      s = run(s, [{ type: 'ADVANCE', ticketId: id }, { type: 'POST_REQUEST_COMMENT', ticketId: id }]);
      if (sc.demo.groupAddFrom || ['new_access', 'reactivate_account'].includes(sc.demo.correctedType ?? sc.ticket.selectedType)) {
        s = run(s, [{ type: 'REQUEST_GROUP_ADD', ticketId: id, from: sc.demo.groupAddFrom ?? 'Supervisor' }]);
      }
      s = run(s, [{ type: 'CLOSE_COMPLETE', ticketId: id, closingComment: sc.demo.closingComment }]);
      expect(T(s, id).state).toBe('closed_complete');
    });
  }
});
