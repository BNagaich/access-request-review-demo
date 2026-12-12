import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { DistributionChart } from '../components/DistributionChart';
import { StatusPill } from '../components/Status';
import { formatAge } from '../components/format';
import { usePageTitle } from '../components/usePageTitle';
import { STAGES, currentStage, isClosed } from '../rules/process';
import { effectiveType } from '../rules/rules';
import { REQUEST_LABELS, REQUEST_TYPES, type RequestType } from '../rules/types';
import { computeDistribution } from '../state/distribution';
import { QUEUE_STATUSES, queueStatus, type QueueStatus } from '../state/machine';
import { useAnnounce, usePicker, useStore } from '../state/store';

const STATUSES = QUEUE_STATUSES;
type SortKey = 'age' | 'id';

export function QueueScreen() {
  usePageTitle('Queue');
  const { state } = useStore();
  const picker = usePicker();
  const navigate = useNavigate();
  const [status, setStatus] = useState<QueueStatus | ''>('');
  const [type, setType] = useState<RequestType | ''>('');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'ascending' | 'descending' }>({ key: 'age', dir: 'descending' });

  const tickets = useMemo(() => state.order.map((id) => state.tickets[id]), [state]);
  const dist = useMemo(() => computeDistribution(tickets), [tickets]);
  const announce = useAnnounce();
  const matching = (st: QueueStatus | '', ty: RequestType | '') =>
    tickets.filter((t) => (!st || queueStatus(t) === st) && (!ty || effectiveType(t) === ty)).length;
  const describe = (st: QueueStatus | '', ty: RequestType | '') =>
    [st, ty ? REQUEST_LABELS[ty] : ''].filter(Boolean).join(' and ');
  const focusTickets = () => window.setTimeout(() => document.getElementById('tickets-h')?.focus(), 0);
  const applyFilter = (st: QueueStatus | '', ty: RequestType | '') => {
    setStatus(st);
    setType(ty);
    const n = matching(st, ty);
    announce(st || ty ? `Queue filtered to ${describe(st, ty)}, ${n} ticket${n === 1 ? '' : 's'}.` : `Filter cleared. Showing all ${n} tickets.`);
  };

  const rows = useMemo(() => {
    const filtered = tickets.filter((t) => (!status || queueStatus(t) === status) && (!type || effectiveType(t) === type));
    const sorted = [...filtered].sort((a, b) => {
      // "age descending" = oldest first
      const cmp = sort.key === 'age' ? a.createdAt.localeCompare(b.createdAt) : a.id.localeCompare(b.id, undefined, { numeric: true });
      const asc = sort.key === 'age' ? sort.dir === 'descending' : sort.dir === 'ascending';
      return asc ? cmp : -cmp;
    });
    return sorted;
  }, [tickets, status, type, sort]);

  const nextTicket = useMemo(
    () => [...tickets].filter((t) => !isClosed(t) && t.state !== 'awaiting_approval').sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0],
    [tickets],
  );

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'ascending' ? 'descending' : 'ascending' } : { key, dir: key === 'age' ? 'descending' : 'ascending' }));
  const ariaSort = (key: SortKey) => (sort.key === key ? sort.dir : 'none');
  const now = Date.now();

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Queue</h1>
          <p className="muted">
            Fictional user-access requests waiting for review. Rules run automatically; every decision a person owns needs a click and is logged.
            New here? Use <strong>Start guided demo</strong> in the top bar.
          </p>
        </div>
        {nextTicket ? (
          <button type="button" className="btn btn-primary" data-testid="work-next" onClick={() => navigate(`/ticket/${nextTicket.id}`)}>
            Work next ticket ({nextTicket.id})
            <Icon name="arrowRight" />
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={(e) => picker.open(e.currentTarget)}>
            <Icon name="compass" />
            Start guided demo
          </button>
        )}
      </div>

      <section className="card dist-panel" aria-labelledby="dist-h" data-testid="distribution">
        <div className="panel-title">
          <h2 id="dist-h">Ticket distribution</h2>
          <span className="dist-total" data-testid="dist-total">
            {dist.total} ticket{dist.total === 1 ? '' : 's'}
          </span>
        </div>
        {dist.total === 0 ? (
          <EmptyState icon="list" title="No tickets to chart">
            <p>The distribution appears as soon as the queue has tickets.</p>
          </EmptyState>
        ) : (
          <>
            <p className="small muted">Select a bar to filter the queue table; select it again to clear the filter. Updates live as tickets move.</p>
            <div className="dist-grid-2">
              <DistributionChart
                caption="By status (workflow order)"
                dimension="Status"
                testId="chart-status"
                buckets={dist.byStatus}
                activeKey={status}
                onToggle={(k) => applyFilter(status === k ? '' : k, type)}
                marker={(k) =>
                  k === 'Waiting on client team' ? { tone: 'attention', icon: 'clock' } : k === 'Closed incomplete' ? { tone: 'warning', icon: 'x' } : undefined
                }
              />
              <DistributionChart
                caption="By request type (largest first)"
                dimension="Request type"
                testId="chart-type"
                buckets={dist.byType}
                activeKey={type}
                onToggle={(k) => applyFilter(status, type === k ? '' : k)}
              />
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="tickets-h">
        <h2 id="tickets-h" tabIndex={-1}>Tickets</h2>
        <div className="filters">
          <div className="field">
            <label htmlFor="f-status">Status</label>
            <select id="f-status" value={status} onChange={(e) => applyFilter(e.target.value as QueueStatus | '', type)} data-testid="filter-status">
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-type">Request type</label>
            <select id="f-type" value={type} onChange={(e) => applyFilter(status, e.target.value as RequestType | '')} data-testid="filter-type">
              <option value="">All types</option>
              {REQUEST_TYPES.map((t) => (
                <option key={t} value={t}>
                  {REQUEST_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <p className="small muted" role="status" style={{ margin: 0 }}>
            Showing {rows.length} of {tickets.length} tickets
          </p>
        </div>

        {(status || type) && (
          <ul className="chips" aria-label="Active filters" data-testid="filter-chips">
            {status && (
              <li>
                <button type="button" className="chip" onClick={() => { applyFilter('', type); focusTickets(); }} aria-label={`Remove filter: status ${status}`} data-testid="chip-status">
                  Status: {status}
                  <Icon name="x" />
                </button>
              </li>
            )}
            {type && (
              <li>
                <button type="button" className="chip" onClick={() => { applyFilter(status, ''); focusTickets(); }} aria-label={`Remove filter: request type ${REQUEST_LABELS[type]}`} data-testid="chip-type">
                  Type: {REQUEST_LABELS[type]}
                  <Icon name="x" />
                </button>
              </li>
            )}
          </ul>
        )}
        {tickets.length === 0 || rows.length === 0 ? (
          <EmptyState title={tickets.length === 0 ? 'The queue is clear' : 'No tickets match these filters'}>
            <p>{tickets.length === 0 ? 'There is nothing to review right now.' : 'Change the filters to see more tickets.'}</p>
            <button type="button" className="btn btn-primary" onClick={(e) => picker.open(e.currentTarget)}>
              Start guided demo
            </button>
          </EmptyState>
        ) : (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="tickets-h">
            <table data-testid="queue-table">
              <thead>
                <tr>
                  <th scope="col" aria-sort={ariaSort('id')}>
                    <button type="button" className="sort-btn" onClick={() => toggleSort('id')}>
                      Request <Icon name="sort" />
                    </button>
                  </th>
                  <th scope="col">Requester</th>
                  <th scope="col">Request type</th>
                  <th scope="col">Current stage</th>
                  <th scope="col">Status</th>
                  <th scope="col" aria-sort={ariaSort('age')}>
                    <button type="button" className="sort-btn" onClick={() => toggleSort('age')}>
                      Age <Icon name="sort" />
                      <span className="visually-hidden">{sort.key === 'age' && sort.dir === 'descending' ? '(oldest first)' : ''}</span>
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} data-testid={`queue-row-${t.id}`}>
                    <th scope="row">
                      <Link to={`/ticket/${t.id}`}>{t.id}</Link>
                    </th>
                    <td>{t.requester.name}</td>
                    <td>{REQUEST_LABELS[effectiveType(t)]}</td>
                    <td>{STAGES.find((s) => s.id === currentStage(t))?.title}</td>
                    <td>
                      <StatusPill status={queueStatus(t)} />
                    </td>
                    <td>{formatAge(t.createdAt, now)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
