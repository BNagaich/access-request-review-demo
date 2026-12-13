import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { ImportedBadge } from '../components/ImportedBadge';
import { StatusPill } from '../components/Status';
import { TimeAgo } from '../components/TimeAgo';
import { WorkNextButton } from '../components/WorkNext';
import { usePageTitle } from '../components/usePageTitle';
import { useMedia } from '../components/useNavState';
import { CLOSE_REASONS, type CloseReason } from '../rules/closeReasons';
import { STAGES, currentStage, isClosed } from '../rules/process';
import { effectiveType } from '../rules/rules';
import { REQUEST_TYPE_NAMES, REQUEST_TYPES, type RequestType, type Ticket } from '../rules/types';
import { hiddenClosedCount, matchesFilter, queueLink, queueSummary, type QueueFilter } from '../state/metrics';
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
    closed: p.get('closed') === 'show',
  };
}

export function describeFilter(f: QueueFilter): string {
  return [f.status || (f.closed ? 'all statuses' : 'open work'), f.type ? REQUEST_TYPE_NAMES[f.type] : '', f.reason ? CLOSE_REASONS.find((r) => r.key === f.reason)!.label.toLowerCase() : '']
    .filter(Boolean)
    .join(', ');
}

const stageTitle = (t: Ticket) => STAGES.find((s) => s.id === currentStage(t))!.title;

/** "Account setup" while open; "Finished" or "Stopped at Identity checks" once closed. */
export function stageText(t: Ticket): string {
  if (t.state === 'closed_complete') return 'Finished';
  if (t.state === 'closed_incomplete') return `Stopped at ${stageTitle(t)}`;
  return stageTitle(t);
}

/** Age while open; "Closed 3 d ago" once closed. */
export function AgeCell({ t, now }: { t: Ticket; now: number }) {
  return isClosed(t) ? <TimeAgo iso={t.closedAt ?? t.updatedAt} now={now} before="Closed " after=" ago" /> : <TimeAgo iso={t.createdAt} now={now} />;
}

export function AssigneeCell({ t }: { t: Ticket }) {
  const { state, dispatch } = useStore();
  if (t.assignee) return <span className="nowrap">{t.assignee}</span>;
  if (isClosed(t) || t.state === 'awaiting_approval') return <span className="muted">—</span>;
  if (state.paused) return <span className="muted">Unassigned</span>;
  return (
    <button type="button" className="btn btn-small" data-testid={`pick-up-${t.id}`} onClick={() => dispatch({ type: 'PICK_UP', ticketId: t.id })}>
      <Icon name="person" />
      Pick up<span className="visually-hidden"> {t.id}</span>
    </button>
  );
}

function QueueTable({ rows, sort, toggleSort, now }: { rows: Ticket[]; sort: { key: SortKey; dir: 'ascending' | 'descending' }; toggleSort: (k: SortKey) => void; now: number }) {
  const ariaSort = (key: SortKey) => (sort.key === key ? sort.dir : 'none');
  return (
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
            <th scope="col">Stage</th>
            <th scope="col">Status</th>
            <th scope="col">Assignee</th>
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
              <th scope="row" className="nowrap">
                <Link to={`/ticket/${t.id}`}>{t.id}</Link>
                {t.imported && <ImportedBadge ticketId={t.id} />}
              </th>
              <td>{t.requester.name}</td>
              <td>{REQUEST_TYPE_NAMES[effectiveType(t)]}</td>
              <td data-testid="queue-stage">{stageText(t)}</td>
              <td>
                <StatusPill status={queueStatus(t)} />
              </td>
              <td>
                <AssigneeCell t={t} />
              </td>
              <td className="nowrap" data-testid="queue-age">
                <AgeCell t={t} now={now} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function QueueScreen() {
  usePageTitle('Queue');
  const { state } = useStore();
  const picker = usePicker();
  const [params, setParams] = useSearchParams();
  const filter = useMemo(() => readFilter(params), [params]);
  const { status, type, reason } = filter;
  const [sort, setSort] = useState<{ key: SortKey; dir: 'ascending' | 'descending' }>({ key: 'age', dir: 'descending' });
  const narrow = useMedia('(max-width: 639.98px)');

  const tickets = useMemo(() => state.order.map((id) => state.tickets[id]), [state]);
  const announce = useAnnounce();
  const focusTickets = () => window.setTimeout(() => document.getElementById('tickets-h')?.focus(), 0);
  const count = (f: QueueFilter) => tickets.filter((t) => matchesFilter(t, f)).length;
  const announceFilter = (f: QueueFilter) => {
    const n = count(f);
    announce(`Queue showing ${describeFilter(f)}, ${n} ticket${n === 1 ? '' : 's'}.`);
  };
  const applyFilter = (f: QueueFilter) => {
    const q = queueLink(f).split('?')[1] ?? '';
    setParams(new URLSearchParams(q), { replace: true });
    announceFilter(f);
  };

  // Arriving with a filter (from the Dashboard): announce it once.
  const announced = useRef(false);
  useEffect(() => {
    if (!announced.current && (status || type || reason || filter.closed)) announceFilter(filter);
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
  const hidden = hiddenClosedCount(tickets, filter);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'ascending' ? 'descending' : 'ascending' } : { key, dir: key === 'age' ? 'descending' : 'ascending' }));
  const now = Date.now();

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Queue</h1>
          <p className="muted">
            Open work, oldest first. The rules check each request automatically; anything a person decides needs your click, and it’s all logged.
          </p>
        </div>
        <WorkNextButton tickets={tickets} testId="work-next" />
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
              <option value="">Open work</option>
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
                  {REQUEST_TYPE_NAMES[t]}
                </option>
              ))}
            </select>
          </div>
          <p className="small muted" role="status" style={{ margin: 0 }} data-testid="queue-count">
            Showing {rows.length} of {tickets.length} tickets
          </p>
        </div>

        {!status && (
          <p className="closed-toggle small" data-testid="closed-toggle">
            {filter.closed ? (
              <>
                Closed tickets are shown.{' '}
                <button type="button" className="btn-link" onClick={() => applyFilter({ ...filter, closed: false })} data-testid="hide-closed">
                  Hide closed
                </button>
              </>
            ) : hidden > 0 ? (
              <>
                {hidden} closed ticket{hidden === 1 ? '' : 's'} hidden —{' '}
                <button type="button" className="btn-link" onClick={() => applyFilter({ ...filter, closed: true })} data-testid="show-closed">
                  Show<span className="visually-hidden"> {hidden} closed tickets</span>
                </button>
              </>
            ) : null}
          </p>
        )}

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
                <button type="button" className="chip" onClick={() => { applyFilter({ ...filter, type: '' }); focusTickets(); }} aria-label={`Remove filter: request type ${REQUEST_TYPE_NAMES[type]}`} data-testid="chip-type">
                  Type: {REQUEST_TYPE_NAMES[type]}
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
          <EmptyState title={tickets.length === 0 ? 'All clear at the door. No tickets waiting.' : status || type || reason ? 'No tickets match these filters.' : 'No open work right now.'}>
            <p>{tickets.length === 0 ? 'Put the kettle on, or run a guided scenario.' : hidden ? 'Show closed tickets, or run a guided scenario.' : 'Remove a filter chip to see more tickets.'}</p>
            <button type="button" className="btn btn-primary" onClick={(e) => picker.open(e.currentTarget)}>
              Start guided demo
            </button>
          </EmptyState>
        ) : narrow ? (
          <QueueCards rows={rows} now={now} />
        ) : (
          <QueueTable rows={rows} sort={sort} toggleSort={toggleSort} now={now} />
        )}
      </section>
    </>
  );
}

/** Below 640 px: one card per ticket (filled in by the mobile layout). */
function QueueCards({ rows, now }: { rows: Ticket[]; now: number }) {
  return (
    <ol className="card-list" aria-labelledby="tickets-h" data-testid="queue-cards">
      {rows.map((t) => (
        <li key={t.id} className="list-card" data-testid={`queue-card-${t.id}`}>
          <div className="list-card-line">
            <Link to={`/ticket/${t.id}`} className="list-card-title">
              {t.id}
            </Link>
            <StatusPill status={queueStatus(t)} />
          </div>
          <div className="list-card-line">
            <span>{t.requester.name}</span>
            <span className="muted">{REQUEST_TYPE_NAMES[effectiveType(t)]}</span>
          </div>
          <div className="list-card-line muted small">
            <span>{stageText(t)}</span>
            <AgeCell t={t} now={now} />
          </div>
          {(t.imported || !t.assignee) && (
            <div className="list-card-line">
              {t.imported && <ImportedBadge ticketId={t.id} />}
              {!t.imported && <AssigneeCell t={t} />}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
