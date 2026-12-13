import type { StageId } from '../../rules/types';
import { isReachedStatus, stageStatusText, type StageStatus } from '../../rules/process';
import { Icon, type IconName } from '../Icon';
import { useMedia } from '../useNavState';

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

export function Stepper(props: Props) {
  const compact = useMedia('(max-width: 639.98px)');
  return compact ? <CompactStepper {...props} /> : <StepList {...props} />;
}

/** Below 640 px: "Stage 2 of 5 · Identity checks", a progress bar, and the full list behind "All stages". */
function CompactStepper(props: Props) {
  const { stages, statuses, viewing } = props;
  const i = Math.max(0, stages.findIndex((s) => s.id === viewing));
  const stage = stages[i];
  const status = statuses[stage.id];
  const { current } = props;
  // Stages behind the ticket: everything before the current stage; all of them once finished;
  // only the passed ones when it stopped early.
  const done = current
    ? stages.findIndex((s) => s.id === current)
    : statuses.finish === 'passed'
      ? stages.length
      : stages.filter((s) => statuses[s.id] === 'passed').length;
  return (
    <nav className="stepper stepper-compact" aria-label="Stages" data-testid="stepper">
      <p className="compact-step" data-testid="compact-step">
        <span className="compact-step-title">
          Stage {i + 1} of {stages.length} · {stage.title}
        </span>
        <span className={`step-state s-${status}`}>
          <Icon name={STAGE_ICON[status]} />
          {stageStatusText(stage.id, status)}
        </span>
      </p>
      <div
        className="compact-progress"
        role="progressbar"
        aria-label="Stages done"
        aria-valuemin={0}
        aria-valuemax={stages.length}
        aria-valuenow={done}
        aria-valuetext={`${done} of ${stages.length} stages done`}
        data-testid="compact-progress"
      >
        <span style={{ width: `${(done / stages.length) * 100}%` }} />
      </div>
      <details className="compact-all" data-testid="all-stages">
        <summary>All stages</summary>
        <StepList {...props} nested />
      </details>
    </nav>
  );
}

function StepList({ stages, statuses, current, viewing, onView, nested }: Props & { nested?: boolean }) {
  const list = (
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
  );
  return nested ? (
    list
  ) : (
    <nav className="stepper" aria-label="Stages" data-testid="stepper">
      {list}
    </nav>
  );
}
