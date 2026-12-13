import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ActionButton } from '../components/ActionButton';
import { Icon } from '../components/Icon';
import { StatusPill } from '../components/Status';
import { DecisionList } from '../components/ticket/DecisionList';
import { GuidePanel } from '../components/ticket/GuidePanel';
import { HumanActions } from '../components/ticket/HumanActions';
import { ScenarioSummary } from '../components/ticket/ScenarioSummary';
import { AccountPreviewPanel, Comments, TicketDetails } from '../components/ticket/SidePanels';
import { Stepper } from '../components/ticket/Stepper';
import { TimeAgo } from '../components/TimeAgo';
import { IMPORTED_EXPLANATION } from '../components/ImportedBadge';
import { usePageTitle } from '../components/usePageTitle';
import { getScenario } from '../fixtures/scenarios';
import { CLOSE_REASONS } from '../rules/closeReasons';
import { NEXT_STAGE, STAGES, currentStage, evaluateStage, isClosed, isReachedStatus, stageStatuses } from '../rules/process';
import { effectiveType } from '../rules/rules';
import { REQUEST_TYPE_NAMES, type StageId } from '../rules/types';
import { ruleContext, previewFor } from '../state/context';
import { guideFor } from '../state/guide';
import { queueStatus } from '../state/machine';
import { useAnnounce, useStore } from '../state/store';
import { NotFoundScreen } from './NotFoundScreen';

const stageTitle = (id: StageId) => STAGES.find((s) => s.id === id)!.title;

export function TicketScreen() {
  const { id = '' } = useParams();
  const { state, dispatch } = useStore();
  const ticket = state.tickets[id];
  usePageTitle(ticket ? `${ticket.id} · ${REQUEST_TYPE_NAMES[effectiveType(ticket)]}` : 'Ticket not found');
  if (!ticket) return <NotFoundScreen what="ticket" />;
  return <Workspace key={ticket.id} ticketId={ticket.id} dispatchAdvance={() => dispatch({ type: 'ADVANCE', ticketId: ticket.id })} />;
}

function Workspace({ ticketId, dispatchAdvance }: { ticketId: string; dispatchAdvance: () => void }) {
  const { state, dispatch } = useStore();
  const announce = useAnnounce();
  const ticket = state.tickets[ticketId];
  const { hr, dir } = ruleContext(ticket);
  const scenario = getScenario(ticket.scenarioId);
  const stages = STAGES;
  const cur = currentStage(ticket);
  const curIdx = stages.findIndex((s) => s.id === cur);
  const statuses = useMemo(() => stageStatuses(ticket, hr, dir), [ticket, hr, dir]);
  const reached = stages.filter((s) => isReachedStatus(statuses[s.id]));
  const [viewing, setViewing] = useState<StageId>(cur);
  const shown = reached.some((s) => s.id === viewing) ? viewing : cur;
  const shownIdx = stages.findIndex((s) => s.id === shown);
  const reachedIdx = reached.findIndex((s) => s.id === shown);
  const prevStage = reachedIdx > 0 ? reached[reachedIdx - 1] : undefined;
  const nextReached = reachedIdx >= 0 && reachedIdx < reached.length - 1 ? reached[reachedIdx + 1] : undefined;
  const closed = isClosed(ticket);
  const readOnly = closed || shown !== cur;
  const ev = useMemo(() => evaluateStage(shown, ticket, hr, dir), [shown, ticket, hr, dir]);
  const curEv = useMemo(() => evaluateStage(cur, ticket, hr, dir), [cur, ticket, hr, dir]);
  const preview = useMemo(() => previewFor(ticket), [ticket]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevCur = useRef(cur);
  const prevShown = useRef(shown);

  // When the ticket moves to a new stage: show it, focus its heading and announce it.
  useEffect(() => {
    if (prevCur.current !== cur) {
      prevCur.current = cur;
      setViewing(cur);
      const idx = stages.findIndex((s) => s.id === cur);
      announce(`Stage ${idx + 1} of ${stages.length}: ${stages[idx].title}${closed ? ` — ticket ${queueStatus(ticket).toLowerCase()}` : ''}`);
      window.setTimeout(() => headingRef.current?.focus(), 0);
    }
  }, [cur, stages, announce, closed, ticket.state]);

  // When the person picks another stage in the stepper.
  useEffect(() => {
    if (prevShown.current !== shown) {
      prevShown.current = shown;
      headingRef.current?.focus();
    }
  }, [shown]);

  const view = (sid: StageId) => {
    setViewing(sid);
    const idx = stages.findIndex((s) => s.id === sid);
    announce(`Stage ${idx + 1} of ${stages.length}: ${stages[idx].title}${sid !== cur || closed ? ' (read-only)' : ''}`);
  };

  // Next-stage button state.
  const canAdvanceHere = !readOnly && cur !== 'finish';
  let nextReason: string | undefined;
  if (canAdvanceHere) {
    if (cur === 'approvals') nextReason = curEv.blockedReason ?? 'Waiting on client team.';
    else if (!curEv.resolved) nextReason = curEv.blockedReason;
  }
  const nextEnabled = canAdvanceHere && !nextReason && !state.paused;
  const actions = readOnly ? [] : ev.actions;
  const primaryIndex = nextEnabled ? -1 : actions.findIndex((a) => a.enabled && a.action.type !== 'close_incomplete');
  const showPreview = isReachedStatus(statuses.setup);
  const guide = scenario && !readOnly ? guideFor(ticket, curEv, scenario) : scenario && closed ? guideFor(ticket, curEv, scenario) : undefined;
  const pendingApproval = ticket.approvals.find((a) => a.status === 'pending');

  return (
    <>
      <div className="ticket-head">
        <p className="small" style={{ margin: 0 }}>
          <Link to="/queue">
            <Icon name="arrowLeft" /> Back to queue
          </Link>
        </p>
        <h1 data-testid="ticket-heading">
          {ticket.id} · {REQUEST_TYPE_NAMES[effectiveType(ticket)]}
          <StatusPill status={queueStatus(ticket)} />
        </h1>
        <div className="ticket-meta">
          <span>
            <Icon name="person" /> {ticket.requester.name}
          </span>
          <span>{ticket.company}</span>
          <span>
            {closed ? <TimeAgo iso={ticket.closedAt ?? ticket.updatedAt} before="Closed " after=" ago" /> : <>Age <TimeAgo iso={ticket.createdAt} /></>}
          </span>
          <span data-testid="ticket-assignee">
            {ticket.assignee ? `Assignee: ${ticket.assignee}` : closed ? 'Assignee: —' : 'Unassigned'}
          </span>
          {ticket.correctedType && <span>Corrected from “{REQUEST_TYPE_NAMES[ticket.selectedType]}”</span>}
          {!ticket.assignee && !closed && ticket.state !== 'awaiting_approval' && (
            <ActionButton className="btn-small" icon="person" data-testid="pick-up" onClick={() => dispatch({ type: 'PICK_UP', ticketId: ticket.id })}>
              Pick up
            </ActionButton>
          )}
          <Link to={`/assistant/check?ticket=${ticket.id}`} className="btn btn-small" data-testid="check-with-assistant">
            <Icon name="chat" />
            Check with assistant
          </Link>
        </div>
        {ticket.state === 'closed_incomplete' && ticket.closeReason && (
          <p className="outcome-banner outcome-turned-away" data-testid="outcome-banner">
            <Icon name="x" />
            <span>
              <strong>Turned away:</strong> {CLOSE_REASONS.find((r) => r.key === ticket.closeReason)!.banner}
            </span>
          </p>
        )}
        {ticket.state === 'closed_complete' && !ticket.imported && (
          <p className="outcome-banner outcome-welcome" data-testid="outcome-banner">
            <Icon name="check" />
            <span>
              <strong>Welcome in:</strong> every check passed and the ticket is closed.
            </span>
          </p>
        )}
        {ticket.imported && (
          <p className="imported-banner" role="note" data-testid="imported-banner">
            <Icon name="alert" />
            <span>
              <strong>Imported record.</strong> {IMPORTED_EXPLANATION} It arrived already closed.{' '}
              <Link to={`/assistant/check?ticket=${ticket.id}`}>See what the assistant finds</Link>.
            </span>
          </p>
        )}
        <Stepper stages={stages} statuses={statuses} current={closed ? undefined : cur} viewing={shown} onView={view} />
      </div>

      <div className={`workspace ${guide ? '' : 'no-guide'}`}>
        {guide && scenario && (
          <div className="area-guide">
            <GuidePanel scenario={scenario} guide={guide} stepLabel={closed ? 'Scenario finished' : `Stage ${curIdx + 1} of ${stages.length}: ${stages[curIdx].title}`} />
          </div>
        )}

        <section className="area-stage" aria-labelledby="stage-h">
          {closed && <ScenarioSummary ticket={ticket} scenario={scenario} />}
          <div className="card" style={closed ? { marginTop: 16 } : undefined} data-testid="stage-panel" data-stage={shown}>
            <h2 id="stage-h" ref={headingRef} tabIndex={-1} data-testid="stage-heading">
              Stage {shownIdx + 1} of {stages.length}: {stages[shownIdx].title}
            </h2>
            <p className="muted">{stages[shownIdx].summary}</p>
            {readOnly && (
              <p className="readonly-note" data-testid="readonly-note">
                <Icon name="lock" />
                {closed
                  ? `This ticket is ${queueStatus(ticket).toLowerCase()} and read-only. Closed tickets cannot be reopened.`
                  : 'You are viewing a completed stage. It is read-only.'}
              </p>
            )}
            <DecisionList rows={ev.rows} />
            {!readOnly && shown === 'approvals' && pendingApproval && (
              <div className="human-actions">
                <p>
                  The client team must decide <strong>{pendingApproval.id}</strong>. In this demo you act as the client team on the Approvals screen.
                </p>
                <Link className="btn btn-primary" to={`/approvals/${pendingApproval.id}`} data-testid="open-approval">
                  <Icon name="inbox" />
                  Open {pendingApproval.id} in Approvals
                </Link>
              </div>
            )}
            <HumanActions key={`${shown}-${ticket.state}`} ticket={ticket} actions={actions} scenario={scenario} primaryIndex={primaryIndex} />

            <div className="stage-footer">
              {prevStage ? (
                <ActionButton ignorePause icon="arrowLeft" onClick={() => view(prevStage.id)} data-testid="back-stage">
                  Back: {prevStage.title}
                </ActionButton>
              ) : (
                <span />
              )}
              {readOnly && nextReached ? (
                <ActionButton ignorePause onClick={() => view(nextReached.id)} data-testid="forward-stage">
                  Forward: {nextReached.title}
                  <Icon name="arrowRight" />
                </ActionButton>
              ) : canAdvanceHere && NEXT_STAGE[cur] ? (
                <ActionButton variant={nextEnabled ? 'primary' : 'secondary'} disabledReason={nextReason} onClick={dispatchAdvance} data-testid="next-stage">
                  Next stage: {stageTitle(NEXT_STAGE[cur]!)}
                  <Icon name="arrowRight" />
                </ActionButton>
              ) : (
                <span />
              )}
            </div>
          </div>
        </section>

        <div className="area-info stack">
          <TicketDetails ticket={ticket} hr={hr} />
          {showPreview && <AccountPreviewPanel preview={preview} />}
          <Comments ticket={ticket} />
        </div>
      </div>
    </>
  );
}
