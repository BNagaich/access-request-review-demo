import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { TimeAgo } from '../components/TimeAgo';
import { formatTime } from '../components/format';
import { usePageTitle } from '../components/usePageTitle';
import { humanize } from '../rules/data/names';
import { REQUEST_TYPE_NAMES, REQUEST_TYPES, type Actor } from '../rules/types';
import { LOG_RANGES, RESULT_KINDS, filterLog, groupLog, paginate, type LogFilter, type LogRange, type ResultKind } from '../state/log';
import { useStore } from '../state/store';
import type { LogEntry } from '../state/types';

const ACTORS: Actor[] = ['Rule engine', 'Specialist', 'Client team'];

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(rows: LogEntry[]): string {
  const head = ['time', 'request', 'request_type', 'decision_or_action', 'actor', 'result'];
  return [head.join(','), ...rows.map((r) => [r.at, r.ticketId ?? '', r.label, r.action, r.actor, r.result].map(csvCell).join(','))].join('\n');
}

export function ActivityLogScreen() {
  usePageTitle('Activity log');
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const ticket = params.get('ticket') ?? '';
  const rangeParam = params.get('range') as LogRange | null;
  // Picking one ticket shows its whole history unless a range is chosen.
  const range: LogRange = rangeParam && LOG_RANGES.some((r) => r.id === rangeParam) ? rangeParam : ticket ? 'all' : '7d';
  const filter: LogFilter = {
    ticket,
    actor: params.get('actor') ?? '',
    label: params.get('label') ?? '',
    result: (params.get('result') as ResultKind | null) ?? '',
    range,
  };
  const pageParam = Number(params.get('page') ?? '1');

  const entries = useMemo(() => filterLog(state.log, filter, new Date()), [state.log, filter.ticket, filter.actor, filter.label, filter.result, filter.range]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => groupLog(entries), [entries]);
  const page = paginate(groups, pageParam);
  const now = Date.now();

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const exportCsv = () => {
    const blob = new Blob([toCsv(entries)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-log${ticket ? `-${ticket}` : ''}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Activity log</h1>
          <p className="muted">Every rule result, decision and state change, grouped by ticket. The ticket with the newest activity comes first.</p>
        </div>
        <button type="button" className="btn" onClick={exportCsv} data-testid="export-csv">
          <Icon name="download" />
          Export CSV ({entries.length} entries)
        </button>
      </div>
      <div className="filters">
        <div className="field">
          <label htmlFor="lf-range">Time</label>
          <select id="lf-range" value={range} onChange={(e) => set('range', e.target.value)} data-testid="log-filter-range">
            {LOG_RANGES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="lf-ticket">Ticket</label>
          <select id="lf-ticket" value={ticket} onChange={(e) => set('ticket', e.target.value)} data-testid="log-filter-ticket">
            <option value="">All tickets</option>
            {state.order.map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="lf-actor">Actor</label>
          <select id="lf-actor" value={filter.actor} onChange={(e) => set('actor', e.target.value)} data-testid="log-filter-actor">
            <option value="">All actors</option>
            {ACTORS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="lf-label">Request type</label>
          <select id="lf-label" value={filter.label} onChange={(e) => set('label', e.target.value)} data-testid="log-filter-label">
            <option value="">All types</option>
            {REQUEST_TYPES.map((t) => (
              <option key={t}>{REQUEST_TYPE_NAMES[t]}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="lf-result">Result</label>
          <select id="lf-result" value={filter.result} onChange={(e) => set('result', e.target.value)} data-testid="log-filter-result">
            <option value="">All results</option>
            {RESULT_KINDS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <p className="small muted" role="status" style={{ margin: 0 }} data-testid="log-count">
          {entries.length} entries in {groups.length} group{groups.length === 1 ? '' : 's'}
          {page.pages > 1 ? ` · page ${page.page} of ${page.pages}` : ''}
        </p>
      </div>
      {groups.length === 0 ? (
        <EmptyState icon="log" title="No log entries match">
          <p>{range !== 'all' ? 'Try a longer time range, or change the filters.' : 'Change the filters, or work a ticket to create entries.'}</p>
        </EmptyState>
      ) : (
        <>
          <ol className="log-groups" data-testid="log-groups">
            {page.items.map((g) => {
              const t = g.ticketId ? state.tickets[g.ticketId] : undefined;
              return (
                <li key={g.key} data-testid={`log-group-${g.key}`}>
                  <details className="log-group" open={!!ticket || groups.length === 1}>
                    <summary>
                      <Icon name="chevronDown" className="icon log-chevron" />
                      <span className="log-group-title">
                        <strong className="nowrap">{g.ticketId ?? 'App events'}</strong>
                        {t && (
                          <span>
                            {REQUEST_TYPE_NAMES[t.correctedType ?? t.selectedType]} · {t.requester.name}
                          </span>
                        )}
                      </span>
                      <span className="log-group-meta muted small">
                        {g.entries.length} entr{g.entries.length === 1 ? 'y' : 'ies'} · latest <TimeAgo iso={g.latest} now={now} after=" ago" />
                      </span>
                    </summary>
                    <div className="log-group-body">
                      {g.ticketId && (
                        <p className="small">
                          <Link to={`/ticket/${g.ticketId}`} className="target-link">
                            Open {g.ticketId}
                          </Link>
                        </p>
                      )}
                      <div className="table-wrap" tabIndex={0} role="region" aria-label={`Log entries for ${g.ticketId ?? 'app events'}`}>
                        <table data-testid="log-table">
                          <thead>
                            <tr>
                              <th scope="col">Time</th>
                              <th scope="col">Request</th>
                              <th scope="col">Decision or action</th>
                              <th scope="col">Actor</th>
                              <th scope="col">Result</th>
                            </tr>
                          </thead>
                          <tbody>
                            {g.entries.map((l) => (
                              <tr key={l.id} data-testid="log-row">
                                <td className="nowrap">{formatTime(l.at)}</td>
                                <td className="nowrap">{l.ticketId ?? '—'}</td>
                                <th scope="row" style={{ fontWeight: 600 }}>
                                  {humanize(l.action)}
                                </th>
                                <td className="nowrap">{l.actor}</td>
                                <td>{humanize(l.result)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ol>
          {page.pages > 1 && (
            <nav className="pager" aria-label="Log pages" data-testid="log-pager">
              <button type="button" className="btn btn-small" disabled={page.page <= 1} onClick={() => set('page', String(page.page - 1))}>
                <Icon name="chevronLeft" />
                Previous
              </button>
              <span>
                Page {page.page} of {page.pages}
              </span>
              <button type="button" className="btn btn-small" disabled={page.page >= page.pages} onClick={() => set('page', String(page.page + 1))}>
                Next
                <Icon name="chevronRight" />
              </button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
