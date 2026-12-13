import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DistributionChart } from '../components/DistributionChart';
import { EmptyState } from '../components/EmptyState';
import { DoorIllustration } from '../components/Illustration';
import { Icon, type IconName } from '../components/Icon';
import { formatAge } from '../components/format';
import { usePageTitle } from '../components/usePageTitle';
import { getDefinition } from '../rules/definitions';
import { computeDistribution } from '../state/distribution';
import type { QueueStatus } from '../state/machine';
import {
  RULE_CHECK_COLUMNS, closeReasonBuckets, computeKpis, doorLine, greeting, nextTicketToWork, oldestPending, queueLink, ruleChecks,
} from '../state/metrics';
import { usePicker, useStore } from '../state/store';

const HINT = 'Activate to open the queue filtered to this.';

export function DashboardScreen() {
  usePageTitle('Dashboard');
  const { state } = useStore();
  const picker = usePicker();
  const navigate = useNavigate();
  const now = new Date();
  const tickets = useMemo(() => state.order.map((id) => state.tickets[id]), [state]);
  const kpis = computeKpis(tickets, now);
  const dist = useMemo(() => computeDistribution(tickets), [tickets]);
  const reasons = useMemo(() => closeReasonBuckets(tickets), [tickets]);
  const pending = oldestPending(tickets, now, 5);
  const checks = useMemo(() => ruleChecks(tickets), [tickets]);
  const next = nextTicketToWork(tickets);

  const kpiCards: { label: string; value: number; note: string; status: QueueStatus; icon: IconName; testId: string }[] = [
    { label: 'Unassigned', value: kpis.unassigned, note: 'Open and not started yet', status: 'Unassigned', icon: 'circle', testId: 'kpi-unassigned' },
    { label: 'Waiting on client team', value: kpis.waiting, note: 'Waiting for an approval or a fix', status: 'Waiting on client team', icon: 'clock', testId: 'kpi-waiting' },
    { label: 'Closed complete today', value: kpis.closedCompleteToday, note: `${kpis.closedCompleteTotal} closed complete in total`, status: 'Closed complete', icon: 'check', testId: 'kpi-closed-complete' },
    { label: 'Closed incomplete today', value: kpis.closedIncompleteToday, note: `${kpis.closedIncompleteTotal} turned away in total`, status: 'Closed incomplete', icon: 'x', testId: 'kpi-closed-incomplete' },
  ];

  return (
    <div className="dashboard">
      <section className="welcome card" aria-labelledby="welcome-h">
        <div>
          <h1 id="welcome-h" data-testid="greeting">{greeting(now)}</h1>
          <p className="welcome-line" data-testid="door-line">{doorLine(kpis.unassigned)}</p>
          <div className="row">
            {next ? (
              <button type="button" className="btn btn-primary" data-testid="dash-work-next" onClick={() => navigate(`/ticket/${next.id}`)}>
                Work next ticket ({next.id})
                <Icon name="arrowRight" />
              </button>
            ) : (
              <Link to="/queue" className="btn btn-primary">Open the queue</Link>
            )}
            <button type="button" className="btn" data-testid="dash-guided-demo" onClick={(e) => picker.open(e.currentTarget)}>
              <Icon name="compass" />
              Start guided demo
            </button>
          </div>
        </div>
        <DoorIllustration size={150} />
      </section>

      <section aria-labelledby="kpi-h">
        <h2 id="kpi-h" className="visually-hidden">Key numbers</h2>
        <ul className="kpi-row">
          {kpiCards.map((k) => (
            <li key={k.label}>
              <Link className="kpi-card" to={queueLink({ status: k.status })} data-testid={k.testId}>
                <span className="kpi-label">
                  <Icon name={k.icon} />
                  {k.label}
                </span>
                <span className="kpi-value">{k.value}</span>
                <span className="kpi-note">{k.note}</span>
                <span className="visually-hidden">Opens the queue filtered to {k.status}.</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="card dist-panel" aria-labelledby="dist-h" data-testid="distribution">
        <div className="panel-title">
          <h2 id="dist-h">Ticket distribution</h2>
          <span className="dist-total" data-testid="dist-total">
            {dist.total} ticket{dist.total === 1 ? '' : 's'}
          </span>
        </div>
        {dist.total === 0 ? (
          <EmptyState icon="list" title="All clear at the door. No tickets to chart." />
        ) : (
          <>
            <p className="small muted">Select a bar to open the queue with that filter.</p>
            <div className="dist-grid-2">
              <DistributionChart
                caption="By status (workflow order)"
                dimension="Status"
                testId="chart-status"
                buckets={dist.byStatus}
                activeKey=""
                actionHint={HINT}
                onToggle={(k) => navigate(queueLink({ status: k }))}
                marker={(k) => (k === 'Waiting on client team' ? { tone: 'attention', icon: 'clock' } : k === 'Closed incomplete' ? { tone: 'warning', icon: 'x' } : undefined)}
              />
              <DistributionChart
                caption="By request type (largest first)"
                dimension="Request type"
                testId="chart-type"
                buckets={dist.byType}
                activeKey=""
                actionHint={HINT}
                onToggle={(k) => navigate(queueLink({ type: k }))}
              />
            </div>
          </>
        )}
      </section>

      <div className="dash-grid">
        <section className="card" aria-labelledby="reasons-h" data-testid="close-reasons">
          <h2 id="reasons-h">Why tickets close incomplete</h2>
          {kpis.closedIncompleteTotal === 0 ? (
            <EmptyState icon="check" title="Nobody has been turned away yet." />
          ) : (
            <DistributionChart
              caption={`Reasons across ${kpis.closedIncompleteTotal} closed-incomplete tickets (largest first)`}
              dimension="Reason"
              testId="chart-reasons"
              buckets={reasons}
              activeKey=""
              actionHint={HINT}
              onToggle={(k) => navigate(queueLink({ status: 'Closed incomplete', reason: k }))}
            />
          )}
        </section>

        <section className="card" aria-labelledby="pending-h" data-testid="pending-list">
          <div className="panel-title">
            <h2 id="pending-h">Waiting on the client team</h2>
            <Link to="/approvals">All approvals</Link>
          </div>
          {pending.length === 0 ? (
            <EmptyState icon="inbox" title="Nothing waiting on the client team." />
          ) : (
            <ol className="pending-list">
              {pending.map(({ item, ticket, ageHours }) => (
                <li key={item.id}>
                  <Link to={`/approvals/${item.id}`} data-testid={`pending-${item.id}`}>
                    {item.id} · {ticket.id} · {ticket.requester.name}
                  </Link>
                  <span className="muted small">
                    {item.what} · waiting {formatAge(item.createdAt, now.getTime())}
                    <span className="visually-hidden"> ({Math.round(ageHours)} hours)</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="checks-h" data-testid="rule-checks">
        <h2 id="checks-h">Rule checks</h2>
        <p className="small muted" id="checks-desc">
          Every rule across all {tickets.length} tickets, for the stages each ticket has reached. R1 runs on every ticket; later rules only on tickets that got that far. Most failures first.
        </p>
        <dl className="legend small" data-testid="rule-checks-legend">
          <div><dt>Checked</dt><dd>{RULE_CHECK_COLUMNS.checked}</dd></div>
          <div><dt>Passed</dt><dd>{RULE_CHECK_COLUMNS.passed}</dd></div>
          <div><dt>Failed</dt><dd>{RULE_CHECK_COLUMNS.failed}</dd></div>
          <div><dt>Pending</dt><dd>{RULE_CHECK_COLUMNS.pending}</dd></div>
          <div><dt>Fired</dt><dd>{RULE_CHECK_COLUMNS.fired}</dd></div>
        </dl>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="checks-h" aria-describedby="checks-desc">
          <table>
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col" className="num-cell">Checked</th>
                <th scope="col" className="num-cell">Passed</th>
                <th scope="col" className="num-cell" aria-sort="descending">Failed</th>
                <th scope="col" className="num-cell">Pending</th>
                <th scope="col" className="num-cell">Fired</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((r) => (
                <tr key={r.id} data-testid={`check-${r.id}`}>
                  <th scope="row">
                    <Link to={`/reference/rules?rule=${r.id}`}>
                      {r.id} · {getDefinition(r.id).name}
                    </Link>
                  </th>
                  <td className="num-cell" data-col="checked">{r.checked}</td>
                  <td className="num-cell" data-col="passed">{r.passed}</td>
                  <td className="num-cell" data-col="failed">{r.failed}</td>
                  <td className="num-cell" data-col="pending">{r.pending}</td>
                  <td className="num-cell" data-col="fired">{r.id === 'R5' ? r.fired : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
