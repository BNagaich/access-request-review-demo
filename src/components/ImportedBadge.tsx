import { useId, useState } from 'react';
import { Link } from 'react-router-dom';

export const IMPORTED_EXPLANATION = "Imported from an older system, before The Doorman's guards existed. The assistant flags its inconsistencies.";

/** "Imported record" badge: explains itself on hover and focus (Escape hides it), and opens the Assistant check. */
export function ImportedBadge({ ticketId }: { ticketId: string }) {
  const id = useId();
  const [hidden, setHidden] = useState(false);
  return (
    <span className={`imported-badge ${hidden ? 'tip-hidden' : ''}`} onMouseLeave={() => setHidden(false)} onBlur={() => setHidden(false)}>
      <Link
        to={`/assistant/check?ticket=${ticketId}`}
        className="tag imported-tag"
        aria-describedby={id}
        data-testid={`imported-badge-${ticketId}`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setHidden(true);
        }}
      >
        Imported record
      </Link>
      <span role="tooltip" id={id} className="imported-tip">
        {IMPORTED_EXPLANATION} Select the badge to see the assistant’s check.
      </span>
    </span>
  );
}
