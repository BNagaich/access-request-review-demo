import type { ReactNode } from 'react';
import type { IconName } from './Icon';
import { DoorIllustration } from './Illustration';

export function EmptyState({ title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty" data-testid="empty-state">
      <DoorIllustration size={88} />
      <h2>{title}</h2>
      {children}
    </div>
  );
}
