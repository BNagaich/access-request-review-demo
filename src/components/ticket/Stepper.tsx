import type { StageId } from '../../rules/types';
import { STAGE_STATUS_TEXT, type StageStatus } from '../../rules/process';
import { Icon, type IconName } from '../Icon';

const ICON: Record<StageStatus, IconName> = {
  not_started: 'circle',
  passed: 'check',
  needs_action: 'alert',
  blocked: 'x',
  skipped: 'skip',
};

interface Props {
  stages: { id: StageId; title: string; summary: string }[];
  statuses: Record<StageId, StageStatus>;
  current: StageId;
  viewing: StageId;
  reachedIndex: number;
  onView: (id: StageId) => void;
}

export function Stepper({ stages, statuses, current, viewing, reachedIndex, onView }: Props) {
  return (
    <nav className="stepper" aria-label="Stages" data-testid="stepper">
      <ol>
        {stages.map((s, i) => {
          const status = statuses[s.id];
          const label = (
            <>
              <span className="step-num">Stage {i + 1} of {stages.length}</span>
              <span className="step-name">{s.title}</span>
              <span className={`step-state s-${status}`}>
                <Icon name={ICON[status]} />
                {STAGE_STATUS_TEXT[status]}
              </span>
            </>
          );
          const reachable = i <= reachedIndex || (s.id === 'approvals' && statuses.approvals !== 'skipped' && statuses.approvals !== 'not_started');
          return (
            <li key={s.id} className="step" aria-current={s.id === current ? 'step' : undefined} data-testid={`step-${s.id}`} data-status={status}>
              {reachable ? (
                <button
                  type="button"
                  className={`step-inner ${viewing === s.id ? 'viewing' : ''}`}
                  onClick={() => onView(s.id)}
                  aria-pressed={viewing === s.id}
                >
                  {label}
                  <span className="visually-hidden">{viewing === s.id ? ' (shown)' : s.id === current ? ' (show current stage)' : ' (view read-only)'}</span>
                </button>
              ) : (
                <div className="step-inner" aria-disabled="true">
                  {label}
                  <span className="visually-hidden"> (not reached yet)</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
