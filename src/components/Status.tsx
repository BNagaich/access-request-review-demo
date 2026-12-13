import type { DecisionStatus } from '../rules/types';
import type { QueueStatus } from '../state/machine';
import { Icon, type IconName } from './Icon';

const DECISION: Record<DecisionStatus, { text: string; icon: IconName; tone: string }> = {
  pass: { text: 'Pass', icon: 'check', tone: 'tone-pass' },
  fail: { text: 'Fail', icon: 'x', tone: 'tone-fail' },
  needs_action: { text: 'Needs action', icon: 'alert', tone: 'tone-action' },
  waiting: { text: 'Waiting on client team', icon: 'clock', tone: 'tone-wait' },
  blocked: { text: 'Blocked', icon: 'lock', tone: 'tone-blocked' },
  not_applicable: { text: 'Not needed', icon: 'skip', tone: 'tone-neutral' },
  fired: { text: 'Done — closed incomplete', icon: 'check', tone: 'tone-neutral' },
  not_done: { text: 'Not done', icon: 'alert', tone: 'tone-fail' },
};

export function DecisionPill({ status }: { status: DecisionStatus }) {
  const d = DECISION[status];
  return (
    <span className={`pill ${d.tone}`} data-status={status}>
      <Icon name={d.icon} />
      {d.text}
    </span>
  );
}

const QUEUE: Record<QueueStatus, { icon: IconName; tone: string }> = {
  Unassigned: { icon: 'circle', tone: 'tone-neutral' },
  'In progress': { icon: 'play', tone: 'tone-action' },
  'Waiting on client team': { icon: 'clock', tone: 'tone-wait' },
  'Closed complete': { icon: 'check', tone: 'tone-pass' },
  'Closed incomplete': { icon: 'x', tone: 'tone-fail' },
};

export function StatusPill({ status }: { status: QueueStatus }) {
  const q = QUEUE[status];
  return (
    <span className={`pill ${q.tone}`} data-testid="status-pill">
      <Icon name={q.icon} />
      {status}
    </span>
  );
}

export const QUEUE_ICONS = QUEUE;
