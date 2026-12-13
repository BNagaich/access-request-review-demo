import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Tabs } from '../components/Tabs';
import { usePageTitle } from '../components/usePageTitle';
import { SUGGESTED_QUESTIONS, askRules, type Answer } from '../rules/assistant/ask';
import { checkTicket, type CheckLine } from '../rules/assistant/checkTicket';
import { REFERENCE_TABLES, referenceHref } from '../rules/reference';
import { humanize } from '../rules/data/names';
import type { RefLink } from '../rules/types';
import { useAssistantHistory } from '../state/assistantHistory';
import { ruleContext } from '../state/context';
import { queueStatus } from '../state/machine';
import { useAnnounce, useStore } from '../state/store';

const MODES = [
  { id: 'check' as const, label: 'Check a ticket' },
  { id: 'ask' as const, label: 'Ask about the rules' },
];

function Sources({ refs, label = 'Sources' }: { refs: RefLink[]; label?: string }) {
  if (!refs.length) return null;
  return (
    <div className="sources">
      <span className="sources-label">{label}:</span>
      <ul>
        {refs.map((r, i) => (
          <li key={`${r.table}-${r.rowId ?? ''}-${i}`}>
            <Link to={referenceHref(r.table, r.rowId)}>{r.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Lines({ title, lines, empty, testId, tone }: { title: string; lines: CheckLine[]; empty: string; testId: string; tone?: string }) {
  return (
    <section className={`check-section ${tone ?? ''}`} data-testid={testId}>
      <h3>
        {title} ({lines.length})
      </h3>
      {lines.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="check-lines">
          {lines.map((l, i) => (
            <li key={`${l.ruleId}-${i}`}>
              <Link to={referenceHref('rules', l.ruleId)} className="rule-id">
                {l.ruleId}
              </Link>{' '}
              {humanize(l.text)}
              {l.refs.length > 1 && <Sources refs={l.refs.slice(1)} label="Reference" />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CheckPanel() {
  const { state } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const selectId = useId();
  const id = params.get('ticket') ?? '';
  const ticket = state.tickets[id];
  const report = useMemo(() => {
    if (!ticket) return undefined;
    const { hr, dir } = ruleContext(ticket);
    return checkTicket(ticket, hr, dir);
  }, [ticket]);
  const announce = useAnnounce();
  useEffect(() => {
    if (report) announce(`Check finished. ${report.headline}`);
  }, [report, announce]);

  return (
    <section aria-labelledby="check-h">
      <h2 id="check-h">Check a ticket</h2>
      <p className="muted">I re-run every rule that applies to the ticket and tell you what passes, what fails, what still needs a person, and what to do next.</p>
      <div className="field" style={{ maxWidth: 520, marginBottom: 16 }}>
        <label htmlFor={selectId}>Ticket to check</label>
        <select
          id={selectId}
          value={id}
          data-testid="check-ticket-select"
          onChange={(e) => navigate(`/assistant/check${e.target.value ? `?ticket=${e.target.value}` : ''}`, { replace: true, state: { keepFocus: true } })}
        >
          <option value="">Choose a ticket…</option>
          {state.order.map((tid) => {
            const t = state.tickets[tid];
            return (
              <option key={tid} value={tid}>
                {tid} · {t.requester.name} · {queueStatus(t)}
                {t.imported ? ' · Imported record' : ''}
              </option>
            );
          })}
        </select>
      </div>
      {!ticket && <p>Pick a ticket above, or use “Check with assistant” on any ticket.</p>}
      {ticket && report && (
        <div className="check-report" data-testid="check-report">
          <p className="check-headline" data-testid="check-headline">
            <strong>{report.headline}</strong> <Link to={`/ticket/${ticket.id}`}>Open {ticket.id}</Link>
          </p>
          <section className="check-section next" data-testid="check-next">
            <h3>Next correct action</h3>
            <p>
              {report.next.ruleIds.map((r) => (
                <Link key={r} to={referenceHref('rules', r)} className="rule-id">
                  {r}
                </Link>
              ))}{' '}
              {humanize(report.next.text)}
            </p>
          </section>
          <Lines title="Inconsistencies" lines={report.inconsistencies} empty="None found." testId="check-inconsistencies" tone="warn" />
          <Lines title="Fails" lines={report.fails} empty="Nothing fails." testId="check-fails" />
          <Lines title="Needs a person" lines={report.human} empty="Nothing is waiting on a person." testId="check-human" />
          <Lines title="Passes" lines={report.passes} empty="No passing checks yet." testId="check-passes" />
        </div>
      )}
    </section>
  );
}

function AnswerRowsTable({ answer }: { answer: Answer }) {
  if (!answer.rows) return null;
  const table = REFERENCE_TABLES[answer.rows.table];
  const rows = table.rows.filter((r) => answer.rows!.rowIds.includes(r.id));
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={`${table.title}: matching rows`}>
      <table>
        <caption>
          {table.title}: {rows.length} matching row{rows.length === 1 ? '' : 's'}
        </caption>
        <thead>
          <tr>
            {table.columns.map((c) => (
              <th key={c.key} scope="col" className={c.numeric ? 'num-cell' : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {table.columns.map((c, i) => {
                const v = c.numeric ? Number(r.cells[c.key]).toLocaleString('en-US') : String(r.cells[c.key]);
                return i === 0 ? (
                  <th key={c.key} scope="row">
                    {v}
                  </th>
                ) : (
                  <td key={c.key} className={c.numeric ? 'num-cell' : undefined}>
                    {v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AskPanel() {
  const { history, add, clear } = useAssistantHistory();
  const [question, setQuestion] = useState('');
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const ask = (q: string) => {
    if (!q.trim()) return;
    add(askRules(q));
    setQuestion('');
    inputRef.current?.focus();
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(question);
  };

  return (
    <section aria-labelledby="ask-h">
      <h2 id="ask-h">Ask about the rules</h2>
      <p className="muted">I match your words against regions, titles, roles, entities and rule IDs. If nothing matches, I’ll say so rather than guess.</p>
      <form onSubmit={onSubmit} className="ask-form">
        <div className="field">
          <label htmlFor={inputId}>Your question</label>
          <input ref={inputRef} id={inputId} type="text" value={question} onChange={(e) => setQuestion(e.target.value)} data-testid="ask-input" autoComplete="off" />
        </div>
        <button type="submit" className="btn btn-primary" data-testid="ask-submit">
          <Icon name="search" />
          Ask
        </button>
      </form>
      <div className="suggestions">
        <span className="small muted" id="suggest-label">
          Try one of these:
        </span>
        <ul className="chips" aria-labelledby="suggest-label">
          {SUGGESTED_QUESTIONS.map((q, i) => (
            <li key={q}>
              <button type="button" className="chip chip-suggest" onClick={() => ask(q)} data-testid={`suggest-${i}`}>
                {q}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 16 }}>
        <h3 id="convo-h" style={{ margin: 0 }}>
          Conversation
        </h3>
        {history.length > 0 && (
          <button type="button" className="btn btn-small" onClick={clear} data-testid="ask-clear">
            Clear conversation
          </button>
        )}
      </div>
      <div role="log" aria-live="polite" aria-labelledby="convo-h" className="ask-log" data-testid="ask-log">
        {history.length === 0 && <p className="muted">No questions yet this session.</p>}
        {history.map((a) => (
          <article key={a.id} className={`ask-entry ${a.kind === 'no_match' ? 'is-nomatch' : ''}`} data-testid="ask-entry">
            <h4 className="ask-q">You asked: {a.question}</h4>
            <div className="ask-a">
              <h5>{a.heading}</h5>
              <p>{humanize(a.text)}</p>
              {a.kind === 'no_match' ? (
                <p>
                  <Link to="/reference/rules">Browse Reference</Link>
                </p>
              ) : (
                <>
                  <AnswerRowsTable answer={a} />
                  <Sources refs={a.sources} />
                </>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function AssistantScreen() {
  const { mode = 'check' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const selected = mode === 'ask' ? 'ask' : 'check';
  usePageTitle(`Assistant: ${MODES.find((m) => m.id === selected)!.label}`);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Assistant</h1>
          <p className="assistant-label" data-testid="assistant-label">
            <Icon name="info" />
            Rules assistant — answers come from the rules and reference tables, not from AI.
          </p>
          <p className="muted">Advisory only: it never changes a ticket or takes an action for you. Every answer lists the rule IDs and reference rows it used.</p>
        </div>
      </div>
      <Tabs
        label="Assistant modes"
        tabs={MODES}
        selected={selected}
        testId="assistant-tabs"
        onSelect={(id) => navigate(`/assistant/${id}${id === 'check' && params.get('ticket') ? `?ticket=${params.get('ticket')}` : ''}`, { replace: true, state: { keepFocus: true } })}
      >
        {selected === 'check' ? <CheckPanel /> : <AskPanel />}
      </Tabs>
    </>
  );
}
