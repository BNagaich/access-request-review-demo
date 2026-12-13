import type { StageId } from '../../rules/types';
import { isReachedStatus, stageStatusText, type StageStatus } from '../../rules/process';
import { Icon, type IconName } from '../Icon';

export const STAGE_ICON: Record<StageStatus, IconName> = {
  not_started: 'circle',
  ready: 'arrowRight',
  needs_action: 'alert',
  waiting: 'clock',
  blocked: 'x',
  passed: 'check',
  stopped: 'x',
  not_reached: 'circle',
  not_needed: 'skip',
};

interface Props {
  stages: { id: StageId; title: string; summary: string }[];
  statuses: Record<StageId, StageStatus>;
  /** The stage the ticket is in; undefined once the ticket is closed (nothing is current). */
  current: StageId | undefined;
  viewing: StageId;
  onView: (id: StageId) => void;
}

export function Stepper({ stages, statuses, current, viewing, onView }: Props) {
  return (
    <nav className="stepper" aria-label="Stages" data-testid="stepper">
      <ol>
        {stages.map((s, i) => {
          const status = statuses[s.id];
          const label = (
            <>
              <span className="step-num">Stage {i + 1} of {stages.length}</span>
              <span className="step-name">{s.title}</span>
              <span className={`step-state s-${status}`} data-testid={`step-status-${s.id}`}>
                <Icon name={STAGE_ICON[status]} />
                {stageStatusText(s.id, status)}
              </span>
            </>
          );
          const reachable = isReachedStatus(status);
          return (
            <li key={s.id} className={`step is-${status}`} aria-current={s.id === current ? 'step' : undefined} data-testid={`step-${s.id}`} data-status={status}>
              {reachable ? (
                <button type="button" className={`step-inner ${viewing === s.id ? 'viewing' : ''}`} onClick={() => onView(s.id)} aria-pressed={viewing === s.id}>
                  {label}
                  <span className="visually-hidden">{viewing === s.id ? ' (shown)' : s.id === current ? ' (show current stage)' : ' (view read-only)'}</span>
                </button>
              ) : (
                <div className="step-inner" aria-disabled="true">
                  {label}
                  <span className="visually-hidden">{status === 'not_needed' ? ' (skipped automatically)' : ' (not reached)'}</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
