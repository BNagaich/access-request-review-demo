import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { StatusPill } from '../components/Status';
import { formatAge } from '../components/format';
import { usePageTitle } from '../components/usePageTitle';
import { CLOSE_REASONS, type CloseReason } from '../rules/closeReasons';
import { STAGES, currentStage } from '../rules/process';
import { effectiveType } from '../rules/rules';
import { REQUEST_LABELS, REQUEST_TYPES, type RequestType } from '../rules/types';
import { matchesFilter, nextTicketToWork, queueLink, queueSummary, type QueueFilter } from '../state/metrics';
import { QUEUE_STATUSES, queueStatus, type QueueStatus } from '../state/machine';
import { useAnnounce, usePicker, useStore } from '../state/store';

const STATUSES = QUEUE_STATUSES;
type SortKey = 'age' | 'id';

function readFilter(p: URLSearchParams): QueueFilter {
  const status = p.get('status') as QueueStatus | null;
  const type = p.get('type') as RequestType | null;
  const reason = p.get('reason') as CloseReason | null;
  return {
    status: status && (STATUSES as readonly string[]).includes(status) ? status : '',
    type: type && REQUEST_TYPES.includes(type) ? type : '',
    reason: reason && CLOSE_REASONS.some((r) => r.key === reason) ? reason : '',
  };
}

export function describeFilter(f: QueueFilter): string {
  return [f.status, f.type ? REQUEST_LABELS[f.type] : '', f.reason ? CLOSE_REASONS.find((r) => r.key === f.reason)!.label.toLowerCase() : '']
    .filter(Boolean)
    .join(', ');
}

export function QueueScreen() {
  usePageTitle('Queue');
  const { state } = useStore();
  const picker = usePicker();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = useMemo(() => readFilter(params), [params]);
  const { status, type, reason } = filter;
  const [sort, setSort] = useState<{ key: SortKey; dir: 'ascending' | 'descending' }>({ key: 'age', dir: 'descending' });

  const tickets = useMemo(() => state.order.map((id) => state.tickets[id]), [state]);
  const announce = useAnnounce();
  const focusTickets = () => window.setTimeout(() => document.getElementById('tickets-h')?.focus(), 0);
  const count = (f: QueueFilter) => tickets.filter((t) => matchesFilter(t, f)).length;
  const announceFilter = (f: QueueFilter) => {
    const n = count(f);
    announce(f.status || f.type || f.reason ? `Queue filtered to ${describeFilter(f)}, ${n} ticket${n === 1 ? '' : 's'}.` : `Filter cleared. Showing all ${n} tickets.`);
  };
  const applyFilter = (f: QueueFilter) => {
    const q = queueLink(f).split('?')[1] ?? '';
    setParams(new URLSearchParams(q), { replace: true });
    announceFilter(f);
  };

  // Arriving with a filter (from the Dashboard): announce it once.
  const announced = useRef(false);
  useEffect(() => {
    if (!announced.current && (status || type || reason)) announceFilter(filter);
    announced.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => {
    const filtered = tickets.filter((t) => matchesFilter(t, filter));
    return [...filtered].sort((a, b) => {
      // "age descending" = oldest first
      const cmp = sort.key === 'age' ? a.createdAt.localeCompare(b.createdAt) : a.id.localeCompare(b.id, undefined, { numeric: true });
      const asc = sort.key === 'age' ? sort.dir === 'descending' : sort.dir === 'ascending';
      return asc ? cmp : -cmp;
    });
  }, [tickets, filter, sort]);

  const nextTicket = useMemo(() => nextTicketToWork(tickets), [tickets]);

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
            Everyone who wants in. The rules check each request automatically; anything a person decides needs your click, and it’s all logged. New
            here? Try <strong>Start guided demo</strong> in the top bar.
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

      <p className="queue-summary" data-testid="queue-summary">
        <strong>{queueSummary(tickets)}</strong> · <Link to="/">See charts on the Dashboard</Link>
      </p>

      <section aria-labelledby="tickets-h">
        <h2 id="tickets-h" tabIndex={-1}>Tickets</h2>
        <div className="filters">
          <div className="field">
            <label htmlFor="f-status">Status</label>
            <select id="f-status" value={status} onChange={(e) => applyFilter({ ...filter, status: e.target.value as QueueStatus | '' })} data-testid="filter-status">
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-type">Request type</label>
            <select id="f-type" value={type} onChange={(e) => applyFilter({ ...filter, type: e.target.value as RequestType | '' })} data-testid="filter-type">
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

        {(status || type || reason) && (
          <ul className="chips" aria-label="Active filters" data-testid="filter-chips">
            {status && (
              <li>
                <button type="button" className="chip" onClick={() => { applyFilter({ ...filter, status: '' }); focusTickets(); }} aria-label={`Remove filter: status ${status}`} data-testid="chip-status">
                  Status: {status}
                  <Icon name="x" />
                </button>
              </li>
            )}
            {type && (
              <li>
                <button type="button" className="chip" onClick={() => { applyFilter({ ...filter, type: '' }); focusTickets(); }} aria-label={`Remove filter: request type ${REQUEST_LABELS[type]}`} data-testid="chip-type">
                  Type: {REQUEST_LABELS[type]}
                  <Icon name="x" />
                </button>
              </li>
            )}
            {reason && (
              <li>
                <button type="button" className="chip" onClick={() => { applyFilter({ ...filter, reason: '' }); focusTickets(); }} aria-label={`Remove filter: closed because ${CLOSE_REASONS.find((r) => r.key === reason)!.label}`} data-testid="chip-reason">
                  Reason: {CLOSE_REASONS.find((r) => r.key === reason)!.label}
                  <Icon name="x" />
                </button>
              </li>
            )}
          </ul>
        )}
        {tickets.length === 0 || rows.length === 0 ? (
          <EmptyState title={tickets.length === 0 ? 'All clear at the door. No tickets waiting.' : 'No tickets match these filters.'}>
            <p>{tickets.length === 0 ? 'Put the kettle on, or run a guided scenario.' : 'Remove a filter chip to see more tickets.'}</p>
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
                      {t.imported && <span className="tag imported-tag">Imported record</span>}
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
