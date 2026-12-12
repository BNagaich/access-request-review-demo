import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { formatTime } from '../components/format';
import { usePageTitle } from '../components/usePageTitle';
import type { Actor } from '../rules/types';
import { useStore } from '../state/store';
import type { LogEntry } from '../state/types';

const ACTORS: Actor[] = ['Rule engine', 'Specialist', 'Client team'];

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(rows: LogEntry[]): string {
  const head = ['time', 'request', 'label', 'decision_or_action', 'actor', 'result'];
  return [head.join(','), ...rows.map((r) => [r.at, r.ticketId ?? '', r.label, r.action, r.actor, r.result].map(csvCell).join(','))].join('\n');
}

export function ActivityLogScreen() {
  usePageTitle('Activity log');
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const ticket = params.get('ticket') ?? '';
  const actor = params.get('actor') ?? '';

  const rows = useMemo(
    () => [...state.log].reverse().filter((l) => (!ticket || l.ticketId === ticket) && (!actor || l.actor === actor)),
    [state.log, ticket, actor],
  );

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const exportCsv = () => {
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' });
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
          <p className="muted">Every rule result, decision and state change, newest first.</p>
        </div>
        <button type="button" className="btn" onClick={exportCsv} data-testid="export-csv">
          <Icon name="download" />
          Export CSV ({rows.length} rows)
        </button>
      </div>
      <div className="filters">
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
          <select id="lf-actor" value={actor} onChange={(e) => set('actor', e.target.value)} data-testid="log-filter-actor">
            <option value="">All actors</option>
            {ACTORS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <p className="small muted" role="status" style={{ margin: 0 }}>
          {rows.length} entries
        </p>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon="log" title="No log entries match">
          <p>Change the filters, or work a ticket to create entries.</p>
        </EmptyState>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Activity log entries">
          <table data-testid="log-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Request</th>
                <th scope="col">Label</th>
                <th scope="col">Decision or action</th>
                <th scope="col">Actor</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} data-testid="log-row">
                  <td style={{ whiteSpace: 'nowrap' }}>{formatTime(l.at)}</td>
                  <td>{l.ticketId ? <Link to={`/ticket/${l.ticketId}`}>{l.ticketId}</Link> : '—'}</td>
                  <td>{l.label}</td>
                  <th scope="row" style={{ fontWeight: 600 }}>{l.action}</th>
                  <td>{l.actor}</td>
                  <td>{l.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
