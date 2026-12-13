import { formatAge, formatExact } from './format';

/** A relative time ("2 h", "3 d") with the exact timestamp in the title tooltip and for screen readers. */
export function TimeAgo({ iso, now, before = '', after = '', testId }: { iso: string; now?: number; before?: string; after?: string; testId?: string }) {
  const exact = formatExact(iso);
  const age = formatAge(iso, now);
  return (
    <time dateTime={iso} title={exact} className="time-ago" data-testid={testId}>
      {before}
      {age}
      {age === 'just now' ? '' : after}
      <span className="visually-hidden"> ({exact})</span>
    </time>
  );
}
