import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { RefTable } from '../rules/reference';
import { Icon } from './Icon';

/** A searchable, sortable reference table. `highlight` marks one row (linked from a ticket). */
export function ReferenceTable({ table, highlight }: { table: RefTable; highlight?: string }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 'ascending' | 'descending' } | null>(null);
  const searchId = useId();
  const captionId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? table.rows.filter((r) => Object.values(r.cells).some((v) => String(v).toLowerCase().includes(q))) : table.rows;
    if (!sort) return filtered;
    const col = table.columns.find((c) => c.key === sort.key)!;
    return [...filtered].sort((a, b) => {
      const x = a.cells[sort.key];
      const y = b.cells[sort.key];
      const cmp = col.numeric ? Number(x) - Number(y) : String(x).localeCompare(String(y));
      return sort.dir === 'ascending' ? cmp : -cmp;
    });
  }, [table, query, sort]);

  useEffect(() => {
    if (!highlight) return;
    const t = window.setTimeout(() => {
      const row = wrapRef.current?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(highlight)}"]`);
      row?.scrollIntoView({ block: 'center' });
    }, 50);
    return () => window.clearTimeout(t);
  }, [highlight]);

  const toggle = (key: string) =>
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'ascending' ? 'descending' : 'ascending' } : { key, dir: 'ascending' }));

  return (
    <section aria-labelledby={captionId} data-testid={`ref-table-${table.id}`}>
      <h2 id={captionId}>{table.title}</h2>
      <p className="muted">{table.description}</p>
      {table.note && (
        <p className="ref-note" data-testid="ref-note">
          <Icon name="info" />
          {table.note}
        </p>
      )}
      <div className="filters">
        <div className="field">
          <label htmlFor={searchId}>Search {table.title.toLowerCase()}</label>
          <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="ref-search" />
        </div>
        <p className="small muted" role="status" style={{ margin: 0 }} data-testid="ref-count">
          Showing {rows.length} of {table.rows.length} rows
        </p>
      </div>
      <div ref={wrapRef} className="table-wrap" tabIndex={0} role="region" aria-labelledby={captionId}>
        <table>
          <thead>
            <tr>
              {table.columns.map((c) => (
                <th key={c.key} scope="col" aria-sort={sort?.key === c.key ? sort.dir : 'none'} className={c.numeric ? 'num-cell' : undefined}>
                  <button type="button" className="sort-btn" onClick={() => toggle(c.key)} data-testid={`sort-${c.key}`}>
                    {c.label} <Icon name="sort" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={table.columns.length} className="muted">
                  Nothing matches “{query}”.
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const hit = r.id === highlight;
              return (
                <tr key={r.id} data-row-id={r.id} className={hit ? 'row-highlight' : undefined} aria-current={hit ? 'true' : undefined} data-testid={`ref-row-${r.id}`}>
                  {table.columns.map((c, i) => {
                    const v = c.numeric ? Number(r.cells[c.key]).toLocaleString('en-US') : String(r.cells[c.key]);
                    return i === 0 ? (
                      <th key={c.key} scope="row">
                        {v}
                        {hit && <span className="row-flag"> (linked from the ticket)</span>}
                      </th>
                    ) : (
                      <td key={c.key} className={c.numeric ? 'num-cell' : undefined}>
                        {v}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
