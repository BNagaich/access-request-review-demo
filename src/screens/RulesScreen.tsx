import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usePageTitle } from '../components/usePageTitle';
import { SCENARIOS } from '../fixtures/scenarios';
import { RULE_DEFINITIONS } from '../rules/definitions';
import { APPROVAL_LIMIT_ROWS, UNKNOWN_TITLE_LIMIT } from '../rules/data/approvalLimits';
import { ENTITIES, SCOPE_METHOD_LABELS } from '../rules/data/entities';

export function RulesScreen() {
  usePageTitle('Rules');
  const [params] = useSearchParams();
  const focus = params.get('rule');

  useEffect(() => {
    if (!focus) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(`rule-${focus}`);
      el?.scrollIntoView({ block: 'start' });
      el?.querySelector<HTMLElement>('h3')?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [focus]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Rules</h1>
          <p className="muted">
            Read-only reference. Every decision is either a rule (runs automatically) or a human step (a person decides). There is no AI model in this
            app. The ticket workspace reads its “Why?” text from the same source as this page.
          </p>
        </div>
      </div>

      <h2>Decisions ({RULE_DEFINITIONS.length})</h2>
      <div className="rule-grid">
        {RULE_DEFINITIONS.map((r) => (
          <article key={r.id} id={`rule-${r.id}`} className={`card rule-card ${focus === r.id ? 'highlight' : ''}`} data-testid={`rule-card-${r.id}`}>
            <h3 tabIndex={-1}>
              {r.id} · {r.name}
              <span className={`tag ${r.kind === 'Human' ? 'tag-human' : ''}`}>{r.kind}</span>
            </h3>
            <p>{r.description}</p>
            <dl>
              <dt>Inputs</dt>
              <dd>{r.inputs.join(', ')}</dd>
              <dt>Outputs</dt>
              <dd>{r.outputs.join(', ')}</dd>
              <dt>Exercised by scenarios</dt>
              <dd>
                {r.scenarios.map((id) => {
                  const s = SCENARIOS.find((x) => x.id === id)!;
                  return `${s.number}. ${s.title}`;
                }).join('; ')}
              </dd>
            </dl>
            <Link to={`/ticket/${r.exampleTicketId}`}>
              Example ticket where {r.id} fires: {r.exampleTicketId}
            </Link>
          </article>
        ))}
      </div>

      <section aria-labelledby="t-limits">
        <h2 id="t-limits">Approval limits by region and title (R7)</h2>
        <p className="muted">A title missing from this table gets {UNKNOWN_TITLE_LIMIT}.</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="t-limits">
          <table>
            <thead>
              <tr>
                <th scope="col">Region</th>
                <th scope="col">Title</th>
                <th scope="col">Limit</th>
                <th scope="col">Currency</th>
              </tr>
            </thead>
            <tbody>
              {APPROVAL_LIMIT_ROWS.map((r) => (
                <tr key={r.id}>
                  <td>{r.region}</td>
                  <th scope="row">{r.title}</th>
                  <td>{r.limit.toLocaleString('en-US')}</td>
                  <td>{r.currency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="t-ent" style={{ marginTop: 32 }}>
        <h2 id="t-ent">Entities (R9, R10)</h2>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="t-ent">
          <table>
            <thead>
              <tr>
                <th scope="col">Entity</th>
                <th scope="col">Code</th>
                <th scope="col">Region</th>
                <th scope="col">Currency</th>
                <th scope="col">Access scope (R10)</th>
              </tr>
            </thead>
            <tbody>
              {ENTITIES.map((e) => (
                <tr key={e.code}>
                  <th scope="row">{e.name}</th>
                  <td>{e.code}</td>
                  <td>{e.region}</td>
                  <td>{e.currency}</td>
                  <td>{SCOPE_METHOD_LABELS[e.scopeMethod]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
