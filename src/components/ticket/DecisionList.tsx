import { Link } from 'react-router-dom';
import { getDefinition } from '../../rules/definitions';
import { humanize } from '../../rules/data/names';
import { referenceHref } from '../../rules/reference';
import type { DecisionRow } from '../../rules/process';
import type { InputValue } from '../../rules/types';
import { Icon } from '../Icon';
import { DecisionPill } from '../Status';

export function fmt(v: InputValue): string {
  if (v === null || v === undefined || v === '') return '—';
  if (Array.isArray(v)) return v.length ? humanize(v.join(', ')) : 'none';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  return humanize(String(v));
}

function Inputs({ inputs }: { inputs: Record<string, InputValue> }) {
  return (
    <dl className="inputs">
      {Object.entries(inputs).map(([k, v]) => (
        <div key={k}>
          <dt>{k}:</dt> <dd>{fmt(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Why({ row }: { row: DecisionRow }) {
  const def = getDefinition(row.id);
  return (
    <details className="why" data-testid={`why-${row.id}`}>
      <summary>
        <Icon name="info" />
        Why?<span className="visually-hidden"> {row.id} {row.name}</span>
      </summary>
      <div className="why-body">
        <p>
          <strong>Rule ID:</strong> {def.id} — {def.name} ({def.kind})
        </p>
        <p>{def.description}</p>
        <p>
          <strong>Exact inputs used:</strong>
        </p>
        <Inputs inputs={row.result.inputs} />
        <p style={{ marginTop: 8 }}>
          <strong>Result:</strong> {humanize(row.result.reason)}
        </p>
        <ul className="why-links">
          <li>
            <Link to={referenceHref('rules', def.id)}>See {def.id} in Reference</Link>
          </li>
          {(row.result.refs ?? []).map((r) => (
            <li key={`${r.table}-${r.rowId ?? ''}`}>
              <Link to={referenceHref(r.table, r.rowId)} data-testid={`why-ref-${r.table}`}>
                {r.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

export function DecisionList({ rows }: { rows: DecisionRow[] }) {
  if (!rows.length) return <p className="muted">No decisions at this stage.</p>;
  return (
    <div>
      {rows.map((r) => (
        <article key={`${r.id}-${String(r.result.inputs['Approval item'] ?? '')}`} className="decision" data-testid={`decision-${r.id}`} data-status={r.result.result}>
          <div className="decision-head">
            <h3>
              {r.id} · {r.name}
            </h3>
            <span className={`tag ${r.isHuman ? 'tag-human' : ''}`}>{r.isHuman ? 'Human' : 'Rule'}</span>
            <DecisionPill status={r.result.result} />
          </div>
          <p className="decision-reason">{humanize(r.result.reason)}</p>
          <Inputs inputs={r.result.inputs} />
          {!r.isHuman && <Why row={r} />}
          {r.isHuman && (
            <p className="small muted" style={{ marginTop: 8 }}>
              Human step: a person decides. <Link to={referenceHref('rules', r.id)}>About {r.id}</Link>
              {(r.result.refs ?? []).map((ref) => (
                <span key={`${ref.table}-${ref.rowId ?? ''}`}>
                  {' · '}
                  <Link to={referenceHref(ref.table, ref.rowId)}>{ref.label}</Link>
                </span>
              ))}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}
