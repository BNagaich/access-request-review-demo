import { Link } from 'react-router-dom';
import type { Scenario } from '../../fixtures/scenarios';
import type { Ticket } from '../../rules/types';
import { queueStatus } from '../../state/machine';
import { usePicker, useStore } from '../../state/store';
import { Icon } from '../Icon';
import { StatusPill } from '../Status';

export function ScenarioSummary({ ticket, scenario }: { ticket: Ticket; scenario?: Scenario }) {
  const { state } = useStore();
  const picker = usePicker();
  const entries = state.log.filter((l) => l.ticketId === ticket.id);
  const fired = entries.filter((l) => l.actor === 'Rule engine' && l.ruleId);
  const firedIds = Array.from(new Set(fired.map((l) => l.ruleId!)));
  const human = entries.filter((l) => l.actor !== 'Rule engine');
  return (
    <section className="card" aria-labelledby="sum-h" data-testid="scenario-summary">
      <h2 id="sum-h">{scenario ? `Summary · Scenario ${scenario.number}: ${scenario.title}` : 'Summary'}</h2>
      <p>
        Final status: <StatusPill status={queueStatus(ticket.state)} />
      </p>
      <h3>Rules that fired ({firedIds.length})</h3>
      <p data-testid="summary-rules">{firedIds.join(', ')}</p>
      <h3>Human decisions ({human.length})</h3>
      <ol className="summary-list" data-testid="summary-decisions">
        {human.map((l) => (
          <li key={l.id}>
            <strong>{l.actor}:</strong> {l.action}
            {l.result && !l.transition ? ` — ${l.result}` : ''}
          </li>
        ))}
      </ol>
      <div className="row" style={{ marginTop: 16 }}>
        <Link className="btn" to={`/log?ticket=${ticket.id}`} data-testid="summary-log-link">
          <Icon name="log" />
          Activity log for {ticket.id}
        </Link>
        <button type="button" className="btn btn-primary" onClick={(e) => picker.open(e.currentTarget)} data-testid="run-another">
          <Icon name="compass" />
          Run another scenario
        </button>
      </div>
    </section>
  );
}
