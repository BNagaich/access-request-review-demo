import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ReferenceTable } from '../components/ReferenceTable';
import { Tabs } from '../components/Tabs';
import { usePageTitle } from '../components/usePageTitle';
import { SCENARIOS } from '../fixtures/scenarios';
import { RULE_DEFINITIONS } from '../rules/definitions';
import { REFERENCE_TABLES, REFERENCE_TABS } from '../rules/reference';
import type { ReferenceTab } from '../rules/types';

function RulesTab({ focus }: { focus: string | null }) {
  const [query, setQuery] = useState('');
  const searchId = useId();
  const cards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? RULE_DEFINITIONS.filter((r) => [r.id, r.name, r.kind, r.description, ...r.inputs, ...r.outputs].join(' ').toLowerCase().includes(q)) : RULE_DEFINITIONS;
  }, [query]);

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
    <section aria-labelledby="rules-h">
      <h2 id="rules-h">Rules</h2>
      <p className="muted">
        Every decision is either a rule (runs automatically) or a human step (a person decides). There is no AI model in this app. Each ticket's “Why?” text comes
        from these same definitions.
      </p>
      <div className="filters">
        <div className="field">
          <label htmlFor={searchId}>Search rules</label>
          <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="ref-search" />
        </div>
        <p className="small muted" role="status" style={{ margin: 0 }} data-testid="ref-count">
          Showing {cards.length} of {RULE_DEFINITIONS.length} rules
        </p>
      </div>
      <div className="rule-grid">
        {cards.map((r) => (
          <article key={r.id} id={`rule-${r.id}`} className={`card rule-card ${focus === r.id ? 'highlight' : ''}`} data-testid={`rule-card-${r.id}`} aria-current={focus === r.id ? 'true' : undefined}>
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
            </dl>
            {r.scenarios.length > 0 && (
              <details className="rule-scenarios" data-testid={`rule-scenarios-${r.id}`}>
                <summary>
                  Used in {r.scenarios.length} scenario{r.scenarios.length === 1 ? '' : 's'}
                </summary>
                <ul>
                  {r.scenarios.map((id) => {
                    const s = SCENARIOS.find((x) => x.id === id)!;
                    return (
                      <li key={id}>
                        {s.number}. {s.title}
                      </li>
                    );
                  })}
                </ul>
              </details>
            )}
            <Link to={`/ticket/${r.exampleTicketId}`}>
              Example ticket where {r.id} fires: {r.exampleTicketId}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ReferenceScreen() {
  const { tab = 'rules' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const selected = (REFERENCE_TABS.some((t) => t.id === tab) ? tab : 'rules') as ReferenceTab;
  const label = REFERENCE_TABS.find((t) => t.id === selected)!.label;
  usePageTitle(`Reference: ${label}`);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reference</h1>
          <p className="muted">Read-only. Every table here is rendered from the same data files the rules engine reads, so the numbers can't drift apart.</p>
        </div>
      </div>
      <Tabs label="Reference tables" tabs={REFERENCE_TABS} selected={selected} onSelect={(id) => navigate(`/reference/${id}`, { replace: true, state: { keepFocus: true } })} testId="reference-tabs">
        {selected === 'rules' ? (
          <RulesTab focus={params.get('rule')} />
        ) : (
          <ReferenceTable key={selected} table={REFERENCE_TABLES[selected]} highlight={params.get('row') ?? undefined} />
        )}
      </Tabs>
    </>
  );
}
