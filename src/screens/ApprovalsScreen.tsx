import { useId, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ActionButton } from '../components/ActionButton';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { DecisionPill, StatusPill } from '../components/Status';
import { formatTime } from '../components/format';
import { TimeAgo } from '../components/TimeAgo';
import { humanize } from '../rules/data/names';
import { usePageTitle } from '../components/usePageTitle';
import { getScenario } from '../fixtures/scenarios';
import { getDefinition } from '../rules/definitions';
import { effectiveType } from '../rules/rules';
import { REQUEST_TYPE_NAMES, type ApprovalItem, type Ticket } from '../rules/types';
import { queueStatus } from '../state/machine';
import { useStore } from '../state/store';
import { NotFoundScreen } from './NotFoundScreen';
import { Email } from '../components/ticket/SidePanels';
import { useMedia } from '../components/useNavState';

function allItems(tickets: Record<string, Ticket>): { item: ApprovalItem; ticket: Ticket }[] {
  return Object.values(tickets).flatMap((t) => t.approvals.map((item) => ({ item, ticket: t })));
}

export function ApprovalsScreen() {
  usePageTitle('Approvals');
  const { state } = useStore();
  const items = allItems(state.tickets);
  const pending = items.filter((x) => x.item.status === 'pending').sort((a, b) => a.item.createdAt.localeCompare(b.item.createdAt));
  const decided = items.filter((x) => x.item.status !== 'pending').sort((a, b) => (b.item.decidedAt ?? '').localeCompare(a.item.decidedAt ?? ''));
  const now = Date.now();
  const narrow = useMedia('(max-width: 639.98px)');
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Approvals</h1>
          <p className="muted">Items waiting on someone other than the specialist. The only approver in this process is the client team — in this demo, you play that role.</p>
        </div>
      </div>
      <section aria-labelledby="pend-h">
        <h2 id="pend-h">Waiting on the client team ({pending.length})</h2>
        {pending.length === 0 ? (
          <EmptyState title="Nothing waiting on approval.">
            <p>When a ticket needs extra roles, extra groups, a mirror user or a department fix, it waits here for the client team.</p>
            <Link to="/queue" className="btn">
              Go to the queue
            </Link>
          </EmptyState>
        ) : narrow ? (
          <ol className="card-list" aria-labelledby="pend-h" data-testid="approvals-cards">
            {pending.map(({ item, ticket }) => (
              <li key={item.id} className="list-card" data-testid={`approval-card-${item.id}`}>
                <div className="list-card-line">
                  <Link to={`/approvals/${item.id}`} className="list-card-title" data-testid={`open-${item.id}`}>
                    Open {item.id}
                  </Link>
                  <span className="tag tag-human">{item.kind}</span>
                </div>
                <div className="list-card-line">
                  <span>
                    <Link to={`/ticket/${ticket.id}`} className="nowrap">
                      {ticket.id}
                    </Link>{' '}
                    · {ticket.requester.name}
                  </span>
                </div>
                <div className="list-card-line small">
                  <span>{humanize(item.what)}</span>
                </div>
                <div className="list-card-line muted small">
                  <span>Client team must act</span>
                  <span className="nowrap">
                    Waiting <TimeAgo iso={item.createdAt} now={now} />
                  </span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="pend-h">
            <table data-testid="approvals-table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Ticket</th>
                  <th scope="col">What is requested</th>
                  <th scope="col">Who must act</th>
                  <th scope="col">Age</th>
                </tr>
              </thead>
              <tbody>
                {pending.map(({ item, ticket }) => (
                  <tr key={item.id} data-testid={`approval-row-${item.id}`}>
                    <th scope="row" className="nowrap">
                      <Link to={`/approvals/${item.id}`} data-testid={`open-${item.id}`}>
                        Open {item.id}
                      </Link>
                    </th>
                    <td>
                      <Link to={`/ticket/${ticket.id}`} className="nowrap">{ticket.id}</Link> · {ticket.requester.name}
                    </td>
                    <td>
                      <span className="tag tag-human">{item.kind}</span> {humanize(item.what)}
                    </td>
                    <td>Client team</td>
                    <td className="nowrap">
                      <TimeAgo iso={item.createdAt} now={now} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {decided.length > 0 && (
        <section aria-labelledby="dec-h" style={{ marginTop: 32 }}>
          <h2 id="dec-h">Recently decided</h2>
          {narrow ? (
            <ol className="card-list" aria-labelledby="dec-h" data-testid="decided-cards">
              {decided.map(({ item, ticket }) => (
                <li key={item.id} className="list-card" data-testid={`decided-card-${item.id}`}>
                  <div className="list-card-line">
                    <Link to={`/approvals/${item.id}`} className="list-card-title">
                      {item.id}
                    </Link>
                    <span>
                      <DecisionPill status={item.status === 'approved' ? 'pass' : 'fail'} />
                    </span>
                  </div>
                  <div className="list-card-line">
                    <Link to={`/ticket/${ticket.id}`} className="nowrap">
                      {ticket.id}
                    </Link>
                    <span className="muted small nowrap">{item.decidedAt ? <TimeAgo iso={item.decidedAt} now={now} after=" ago" /> : '—'}</span>
                  </div>
                  <div className="list-card-line small">
                    <span>{humanize(item.what)}</span>
                  </div>
                  <div className="list-card-line small">
                    <span>{item.status === 'approved' ? 'Approved' : `Rejected: ${item.reason}`}</span>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="dec-h">
            <table>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Ticket</th>
                  <th scope="col">What</th>
                  <th scope="col">Decision</th>
                  <th scope="col">When</th>
                </tr>
              </thead>
              <tbody>
                {decided.map(({ item, ticket }) => (
                  <tr key={item.id}>
                    <th scope="row" className="nowrap">
                      <Link to={`/approvals/${item.id}`}>{item.id}</Link>
                    </th>
                    <td className="nowrap">
                      <Link to={`/ticket/${ticket.id}`}>{ticket.id}</Link>
                    </td>
                    <td>{humanize(item.what)}</td>
                    <td>
                      <DecisionPill status={item.status === 'approved' ? 'pass' : 'fail'} /> {item.status === 'approved' ? 'Approved' : `Rejected: ${item.reason}`}
                    </td>
                    <td className="nowrap">{item.decidedAt ? <TimeAgo iso={item.decidedAt} now={now} after=" ago" /> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </section>
      )}
    </>
  );
}

export function ApprovalDetailScreen() {
  const { approvalId = '' } = useParams();
  const { state, dispatch } = useStore();
  const found = allItems(state.tickets).find((x) => x.item.id === approvalId);
  usePageTitle(found ? `${found.item.id} · Approval` : 'Approval not found');
  const [rejectOpen, setRejectOpen] = useState(false);
  const rejectBtn = useRef<HTMLButtonElement | null>(null);
  const fieldId = useId();
  const scenario = getScenario(found?.ticket.scenarioId);
  const [reason, setReason] = useState(scenario?.demo.rejectionReason ?? '');
  const [error, setError] = useState<string>();
  if (!found) return <NotFoundScreen what="approval item" />;
  const { item, ticket } = found;
  const def = getDefinition(item.kind);
  const pending = item.status === 'pending';

  const doReject = () => {
    if (!reason.trim()) {
      setError('Enter a reason. It is posted to the user on the ticket.');
      document.getElementById(fieldId)?.focus();
      return;
    }
    setRejectOpen(false);
    dispatch({ type: 'DECIDE_APPROVAL', approvalId: item.id, decision: 'reject', reason });
  };

  return (
    <>
      <p className="small" style={{ margin: 0 }}>
        <Link to="/approvals">
          <Icon name="arrowLeft" /> All approvals
        </Link>
      </p>
      <h1 data-testid="approval-heading">
        {item.id} · {def.id} {def.name}
      </h1>
      <div className="workspace no-guide">
        <section className="area-stage card" aria-labelledby="req-h">
          <h2 id="req-h">Request</h2>
          <dl className="fields">
            <dt>Ticket</dt>
            <dd>
              <Link to={`/ticket/${ticket.id}`} data-testid="approval-ticket-link">
                {ticket.id}
              </Link>{' '}
              · {REQUEST_TYPE_NAMES[effectiveType(ticket)]} · <StatusPill status={queueStatus(ticket)} />
            </dd>
            <dt>Requester</dt>
            <dd>
              {ticket.requester.name}
              <br />
              <Email value={ticket.requester.email} />
            </dd>
            <dt>What is requested</dt>
            <dd data-testid="approval-what">{humanize(item.what)}</dd>
            <dt>Justification</dt>
            <dd data-testid="approval-justification">{item.justification}</dd>
            <dt>Who must act</dt>
            <dd>Client team</dd>
            <dt>Requested</dt>
            <dd>{formatTime(item.createdAt)}</dd>
            <dt>Status</dt>
            <dd data-testid="approval-status">
              {item.status === 'pending' ? 'Waiting on the client team' : item.status === 'approved' ? 'Approved' : `Rejected: ${item.reason}`}
            </dd>
          </dl>
          <p className="small muted" style={{ marginTop: 16 }}>
            {def.id}: {def.description}
          </p>

          {pending ? (
            <div className="human-actions">
              <h3>Decide as the client team</h3>
              <p>Approve sends {ticket.id} back to Account setup. Reject closes it as incomplete and posts your reason to the user.</p>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <ActionButton
                  variant="primary"
                  icon="check"
                  data-testid="approve"
                  onClick={() => {
                    dispatch({ type: 'DECIDE_APPROVAL', approvalId: item.id, decision: 'approve' });
                  }}
                >
                  Approve
                </ActionButton>
                <ActionButton
                  variant="danger"
                  icon="x"
                  data-testid="reject"
                  onClick={(e) => {
                    rejectBtn.current = e.currentTarget;
                    setRejectOpen(true);
                  }}
                >
                  Reject…
                </ActionButton>
              </div>
            </div>
          ) : (
            <div className="human-actions" data-testid="approval-done" role="status">
              <p>
                <strong>{item.status === 'approved' ? 'Approved.' : 'Rejected.'}</strong> {ticket.id} is now “{queueStatus(ticket)}”.
              </p>
              <Link className="btn btn-primary" to={`/ticket/${ticket.id}`} data-testid="back-to-ticket">
                Back to {ticket.id}
                <Icon name="arrowRight" />
              </Link>
            </div>
          )}
        </section>
        {scenario && pending && (
          <aside className="area-info guide" aria-labelledby="ag-h" data-testid="approval-guide">
            <h2 id="ag-h">
              <Icon name="compass" /> Guide · Scenario {scenario.number}
            </h2>
            <p className="guide-body">
              You are acting as the client team. {scenario.expectedApproval ? `This scenario expects you to ${scenario.expectedApproval}.` : ''} You may choose differently:
              rejecting needs a reason (pre-filled) and closes the ticket as incomplete.
            </p>
          </aside>
        )}
      </div>

      <Dialog
        open={rejectOpen}
        title={`Reject ${item.id}?`}
        onClose={() => setRejectOpen(false)}
        returnFocusTo={rejectBtn.current}
        testId="reject-dialog"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRejectOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger-solid" onClick={doReject} data-testid="confirm-reject">
              Reject and close ticket
            </button>
          </>
        }
      >
        <p>
          <strong>Consequence:</strong> {ticket.id} closes as incomplete and becomes read-only. The request comment and your reason are posted to the user.
        </p>
        <div className="field">
          <label htmlFor={fieldId}>Reason for rejecting (required)</label>
          <textarea
            id={fieldId}
            value={reason}
            data-autofocus
            onChange={(e) => setReason(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? `${fieldId}-err` : undefined}
            data-testid="reject-reason"
          />
          {error && (
            <span className="field-error" id={`${fieldId}-err`}>
              <Icon name="alert" />
              {error}
            </span>
          )}
        </div>
      </Dialog>
    </>
  );
}
