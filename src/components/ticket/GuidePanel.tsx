import { useId } from 'react';
import type { Scenario } from '../../fixtures/scenarios';
import type { Guide } from '../../state/guide';
import { useAnnounce, usePersistentFlag } from '../../state/store';
import { Icon } from '../Icon';

export function GuidePanel({ scenario, guide, stepLabel }: { scenario: Scenario; guide: Guide; stepLabel: string }) {
  const [open, setOpen] = usePersistentFlag('the-doorman:guide-open', true);
  const announce = useAnnounce();
  const bodyId = useId();
  return (
    <aside className="guide" aria-labelledby={`${bodyId}-h`} data-testid="guide-panel">
      <div className="panel-title">
        <h2 id={`${bodyId}-h`}>
          <Icon name="compass" /> Guide · Scenario {scenario.number}: {scenario.title}
        </h2>
        <button
          type="button"
          className="btn btn-small"
          aria-expanded={open}
          aria-controls={bodyId}
          data-testid="guide-toggle"
          onClick={() => {
            setOpen(!open);
            announce(open ? 'Guide collapsed.' : 'Guide expanded.');
          }}
        >
          <Icon name={open ? 'chevronUp' : 'chevronDown'} />
          {open ? 'Hide guide' : 'Show guide'}
        </button>
      </div>
      <div id={bodyId} hidden={!open} className="guide-body" data-testid="guide-body">
        <p className="guide-intro">I'll walk you through this one step at a time.</p>
        <p className="guide-progress">{stepLabel}</p>
        {guide.text.map((t) => (
          <p key={t}>{t}</p>
        ))}
        {guide.expect && (
          <p className="guide-expect" data-testid="guide-expect">
            <Icon name="arrowRight" />
            {guide.expect}
          </p>
        )}
      </div>
    </aside>
  );
}
