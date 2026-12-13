// Horizontal bar chart in plain SVG. Each bar is a keyboard-operable toggle that filters the queue.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { niceTicks, type Bucket } from '../state/distribution';
import { Icon, iconPath, type IconName } from './Icon';

export type BarTone = 'neutral' | 'primary' | 'attention' | 'warning';

interface Props<K extends string> {
  caption: string;
  testId: string;
  buckets: Bucket<K>[];
  activeKey: K | '';
  onToggle: (key: K) => void;
  /** Distinct color + icon only for the buckets that need attention. */
  marker?: (key: K) => { tone: BarTone; icon: IconName } | undefined;
  /** Header label for the first table column. */
  dimension: string;
  /** End of each bar's accessible name; says what activating it does. */
  actionHint?: string;
  /** Word for what is counted ("ticket"). */
  noun?: string;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Bar from the baseline with a 4px rounded data end and a square baseline end. */
function barPath(x: number, y: number, w: number, h: number) {
  if (w <= 0) return '';
  const r = Math.min(4, w, h / 2);
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
}

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

export function DistributionChart<K extends string>({ caption, testId, buckets, activeKey, onToggle, marker, dimension, actionHint = 'Activate to filter the queue.', noun = 'ticket' }: Props<K>) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [showTable, setShowTable] = useState(false);
  const captionId = useId();
  const tableId = useId();

  const stacked = width > 0 && width < 440; // label above bar on narrow screens
  const labelW = stacked ? 0 : Math.min(200, Math.round(width * 0.42));
  const x0 = labelW + (stacked ? 10 : 8);
  const valueW = 84;
  const rowH = stacked ? 52 : 36;
  const barH = 20;
  const top = 4;
  const axisH = 22;
  const plotW = Math.max(40, width - x0 - valueW);
  const ticks = niceTicks(Math.max(0, ...buckets.map((b) => b.count)));
  const maxTick = ticks[ticks.length - 1] || 1;
  const xFor = (v: number) => x0 + (v / maxTick) * plotW;
  const height = top + buckets.length * rowH + axisH;

  const onKey = (e: KeyboardEvent, key: K) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggle(key);
    }
  };

  return (
    <figure className="dist-figure" aria-labelledby={captionId} data-testid={testId}>
      <figcaption id={captionId} className="dist-caption">
        {caption}
      </figcaption>
      <div ref={wrapRef} className="dist-plot">
        {width > 0 && (
          <svg width={width} height={height} className="dist-svg">
            <g aria-hidden="true">
              {ticks.map((t) => (
                <g key={t}>
                  {stacked ? (
                    // Stacked layout: gridlines only beside the bars, never through the labels above them.
                    buckets.map((_, i) => (
                      <line key={i} x1={xFor(t)} x2={xFor(t)} y1={top + i * rowH + 21} y2={top + (i + 1) * rowH - 3} className={t === 0 ? 'dist-baseline' : 'dist-grid'} />
                    ))
                  ) : (
                    <line x1={xFor(t)} x2={xFor(t)} y1={top} y2={top + buckets.length * rowH} className={t === 0 ? 'dist-baseline' : 'dist-grid'} />
                  )}
                  <text x={xFor(t)} y={height - 6} textAnchor="middle" className="dist-tick">
                    {t}
                  </text>
                </g>
              ))}
            </g>
            {buckets.map((b, i) => {
              const m = marker?.(b.key);
              const y = top + i * rowH;
              const barY = stacked ? y + 24 : y + (rowH - barH) / 2;
              const end = xFor(b.count);
              const active = activeKey === b.key;
              const name = `${b.label}: ${plural(b.count, noun)}, ${b.percent} percent. ${active ? 'Filter active. Activate to clear the filter.' : actionHint}`;
              const labelY = stacked ? y + 15 : y + rowH / 2 + 5;
              const iconX = stacked ? 8 : labelW - 18;
              return (
                <g
                  key={b.key}
                  role="button"
                  tabIndex={0}
                  aria-label={name}
                  aria-pressed={active}
                  className={`dist-row ${active ? 'is-active' : ''}`}
                  data-testid={`bar-${b.key}`}
                  data-count={b.count}
                  onClick={() => onToggle(b.key)}
                  onKeyDown={(e) => onKey(e, b.key)}
                >
                  <rect className="dist-hit" x={0} y={y + 1} width={width} height={rowH - 2} rx={4} />
                  <rect className="dist-focus" x={1.5} y={y + 2.5} width={width - 3} height={rowH - 5} rx={4} />
                  {m && (
                    <svg x={iconX} y={labelY - 13} width={16} height={16} viewBox="0 0 24 24" fill="none" className={`dist-icon tone-${m.tone}`}>
                      <path d={iconPath(m.icon)} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  <text
                    x={stacked ? (m ? 30 : 8) : m ? labelW - 24 : labelW}
                    y={labelY}
                    textAnchor={stacked ? 'start' : 'end'}
                    className="dist-label"
                  >
                    {b.label}
                  </text>
                  <path d={barPath(x0, barY, end - x0, barH)} className={`dist-bar bar-${m?.tone ?? 'neutral'}`} />
                  <text x={end + 6} y={barY + barH / 2 + 5} className="dist-value">
                    {b.count} · {b.percent}%
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <button
        type="button"
        className="btn-link dist-toggle"
        aria-expanded={showTable}
        aria-controls={tableId}
        onClick={() => setShowTable(!showTable)}
        data-testid={`${testId}-table-toggle`}
      >
        <Icon name={showTable ? 'chevronUp' : 'chevronDown'} />
        {showTable ? 'Hide table' : 'Show as table'}
      </button>
      <div id={tableId} hidden={!showTable}>
        <div className="table-wrap" tabIndex={0} role="region" aria-label={`${caption}, table view`}>
          <table data-testid={`${testId}-table`}>
            <caption>{caption}</caption>
            <thead>
              <tr>
                <th scope="col">{dimension}</th>
                <th scope="col">Tickets</th>
                <th scope="col">Percent</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((b) => (
                <tr key={b.key}>
                  <th scope="row">{b.label}</th>
                  <td className="num-cell">{b.count}</td>
                  <td className="num-cell">{b.percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </figure>
  );
}
