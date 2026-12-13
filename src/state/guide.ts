// Guide-panel text for a scenario ticket. Pure: derived from the ticket and its evaluation.
import type { Scenario } from '../fixtures/scenarios';
import { currentStage, isClosed, type StageEvaluation } from '../rules/process';
import { effectiveType } from '../rules/rules';
import { REQUEST_TYPE_NAMES, type Ticket } from '../rules/types';

export interface Guide {
  text: string[];
  expect?: string;
}

export function guideFor(ticket: Ticket, ev: StageEvaluation, sc: Scenario): Guide {
  const stage = currentStage(ticket);
  const action = (t: string) => ev.actions.find((a) => a.action.type === t);
  const lastApproval = ticket.approvals[ticket.approvals.length - 1];

  if (isClosed(ticket)) {
    const expected = sc.expectedOutcome === ticket.state;
    const rejected = ticket.approvals.find((a) => a.status === 'rejected' && a.reason && !a.reason.startsWith('Ticket closed'));
    const text: string[] = [];
    if (rejected) text.push(`You chose to reject ${rejected.id}. The ticket closed as incomplete and the user was told why.`);
    else if (ticket.state === 'closed_incomplete') text.push('The ticket closed as incomplete with a template comment telling the user what to fix.');
    else text.push('The ticket closed as complete. Every required comment and request was recorded.');
    text.push(expected ? 'That is the outcome this scenario demonstrates.' : 'You took a different path than the scenario suggested — the app followed your choice.');
    text.push('See the summary below for every rule and decision.');
    return { text };
  }

  switch (stage) {
    case 'intake': {
      if (action('correct_type')) {
        return {
          text: [
            `R1 found a contradiction between the type the user picked and the records. Choose the correct type and select “Apply correction”.`,
          ],
          expect: sc.demo.correctedType ? `This scenario expects: correct the type to “${REQUEST_TYPE_NAMES[sc.demo.correctedType]}”.` : undefined,
        };
      }
      if (ticket.correctedType) {
        return { text: [`You corrected the type to “${REQUEST_TYPE_NAMES[effectiveType(ticket)]}”. The process now follows that path. Select “Next stage” to start the identity checks.`] };
      }
      return { text: ['This is the Intake stage. Rule R1 confirmed the request type against the records. Select “Next stage” to confirm the type and run the identity checks.'] };
    }
    case 'identity': {
      if (action('close_incomplete')) {
        const failed = ev.rows.filter((r) => r.result.result === 'fail').map((r) => r.id).join(' and ');
        return {
          text: [`${failed} failed, so R5 says the ticket must close as incomplete. Read the template comment, then select “Close as incomplete” and confirm.`],
          expect: 'This scenario expects: close as incomplete.',
        };
      }
      return { text: ['R2, R3 and R4 all passed: the requester is in the HR system, the manager matches, and the manager has a procurement account. Select “Next stage”.'] };
    }
    case 'setup': {
      const text: string[] = [];
      if (lastApproval?.status === 'approved') text.push(`The client team approved ${lastApproval.id}.`);
      const necessity = ev.rows.find((r) => r.id === 'H3');
      const r12 = ev.rows.find((r) => r.id === 'R12');
      const close = action('close_incomplete');
      if (necessity?.result.result === 'needs_action') {
        text.push('This update adds access, so you must ask why (H3). The project and reason are pre-filled — edit them if you like, then select “Record on ticket”.');
        return { text };
      }
      if (close && r12) {
        text.push(`You entered “${ticket.requestedDepartment}”, which does not match the HR record. R12 says the ticket closes as incomplete. Select “Close as incomplete”, or correct the department and check again.`);
        return { text, expect: 'This scenario expects: close as incomplete. You can also type “Finance” and check again to see the match path.' };
      }
      if (close) {
        text.push('A setup rule failed, so the ticket must close as incomplete. Select “Close as incomplete” and confirm.');
        return { text };
      }
      if (action('notify_client_team')) {
        text.push("R10 found that the user's department is not set up for their company. Only the client team can fix that (H5). Select “Notify client team”; the ticket will wait on them.");
        return { text, expect: 'This scenario expects: notify the client team.' };
      }
      const req = action('request_approval');
      if (req && req.action.type === 'request_approval') {
        text.push(`This request asks for more than the standard set (${req.action.kinds.join(', ')}). Only the client team can approve it. Select “Send for client team approval”.`);
        return { text, expect: 'This scenario expects: send for approval.' };
      }
      if (r12) {
        text.push('R12 compared the department the user asked for with the HR record and they match. Try a different value to see a mismatch, or select “Next stage”.');
        return { text };
      }
      text.push('Every setup rule passed. Check the account preview — each field names the rule that set it — then select “Next stage”.');
      return { text };
    }
    case 'approvals': {
      const pending = ticket.approvals.find((a) => a.status === 'pending');
      return {
        text: [
          `The ticket is waiting on the client team. Open Approvals and decide ${pending?.id ?? 'the item'} as the client team.`,
          'Approve sends the ticket back to Account setup. Reject (a reason is required) closes it as incomplete.',
        ],
        expect: sc.expectedApproval ? `This scenario expects: ${sc.expectedApproval}. You may choose differently.` : undefined,
      };
    }
    case 'finish': {
      if (action('post_request_comment')) return { text: ['Every ticket needs the request comment with its number and label (F1). Select “Post request comment”.'] };
      if (action('request_group_add')) {
        return {
          text: ['New and reactivated accounts need the SSO dashboard group so the procurement tile appears (F2). Choose who you asked and select “Record group add request”.'],
          expect: sc.demo.groupAddFrom ? `This scenario expects: ask the ${sc.demo.groupAddFrom.toLowerCase()}.` : undefined,
        };
      }
      return { text: ['All finish steps are done. Review the closing comment, then select “Close ticket as complete” and confirm.'] };
    }
  }
}
