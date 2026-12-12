import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usePageTitle } from '../components/usePageTitle';
import { SCENARIOS } from '../fixtures/scenarios';
import { RULE_DEFINITIONS } from '../rules/definitions';
import { APPROVAL_LIMITS, CONTENT_GROUPS, COUNTRY_GROUPS, GENERIC_DEFAULT_ROLE, REGION_DEFAULTS, ROLE_TABLE, UNKNOWN_TITLE_LIMIT } from '../rules/tables';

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

      <section aria-labelledby="t-roles">
        <h2 id="t-roles">Role table (R8)</h2>
        <p className="muted">Every new account starts with {GENERIC_DEFAULT_ROLE}, which R8 removes. Any role outside the standard role needs an approved H1 item.</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="t-roles">
          <table>
            <thead>
              <tr>
                <th scope="col">Company</th>
                <th scope="col">Standard role (granted)</th>
                <th scope="col">Other roles (need H1)</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(ROLE_TABLE).map(([c, v]) => (
                <tr key={c}>
                  <th scope="row">{c}</th>
                  <td className="mono">{v.standardRole}</td>
                  <td className="mono">{v.optionalRoles.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="t-limits" style={{ marginTop: 32 }}>
        <h2 id="t-limits">Approval limits by title (R7)</h2>
        <p className="muted">A title missing from this table gets {UNKNOWN_TITLE_LIMIT}. The limit can never exceed the table value.</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="t-limits">
          <table>
            <thead>
              <tr>
                <th scope="col">HR title</th>
                <th scope="col">Approval limit (USD)</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(APPROVAL_LIMITS).map(([t, v]) => (
                <tr key={t}>
                  <th scope="row">{t}</th>
                  <td>{v.toLocaleString('en-US')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="t-region" style={{ marginTop: 32 }}>
        <h2 id="t-region">Default license and access scope by region (R9, R10)</h2>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="t-region">
          <table>
            <thead>
              <tr>
                <th scope="col">Region</th>
                <th scope="col">License (R9)</th>
                <th scope="col">Access restriction (R9)</th>
                <th scope="col">Content group / billing scope (R10)</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(REGION_DEFAULTS).map(([r, v]) => (
                <tr key={r}>
                  <th scope="row">{r}</th>
                  <td>{v.license}</td>
                  <td>{v.accessRestriction}</td>
                  <td>{v.scopeLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="t-cg" style={{ marginTop: 32 }}>
        <h2 id="t-cg">Content groups (EMEA) and country groups (APAC) used by R10</h2>
        <p className="muted">A department or country missing here is a setup problem the client team must fix (H5).</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="t-cg">
          <table>
            <thead>
              <tr>
                <th scope="col">Company</th>
                <th scope="col">EMEA content groups by department</th>
                <th scope="col">APAC security groups by country</th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(CONTENT_GROUPS).map((c) => (
                <tr key={c}>
                  <th scope="row">{c}</th>
                  <td className="mono">{Object.entries(CONTENT_GROUPS[c]).map(([d, g]) => `${d}: ${g}`).join('; ')}</td>
                  <td className="mono">{Object.entries(COUNTRY_GROUPS[c] ?? {}).map(([d, g]) => `${d}: ${g}`).join('; ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
