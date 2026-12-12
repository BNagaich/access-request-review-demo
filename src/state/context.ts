// Binds the pure rules to the mock HR and procurement data.
import { PROCUREMENT_DIRECTORY, findHr } from '../fixtures/people';
import { buildAccountPreview, currentStage, evaluateStage } from '../rules/process';
import type { StageId, Ticket } from '../rules/types';

export function ruleContext(ticket: Ticket) {
  return { hr: findHr(ticket.requester.email), dir: PROCUREMENT_DIRECTORY };
}

export function evaluate(ticket: Ticket, stage: StageId = currentStage(ticket)) {
  const { hr, dir } = ruleContext(ticket);
  return evaluateStage(stage, ticket, hr, dir);
}

export function previewFor(ticket: Ticket) {
  const { hr, dir } = ruleContext(ticket);
  return buildAccountPreview(ticket, hr, dir);
}
