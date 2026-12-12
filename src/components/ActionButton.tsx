import { useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { usePauseReason } from '../state/store';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'danger' | 'danger-solid';

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  variant?: Variant;
  icon?: IconName;
  /** When set the button is disabled and this text is shown next to it. */
  disabledReason?: string;
  /** Ignore the global pause (e.g. Cancel buttons, navigation). */
  ignorePause?: boolean;
  children: ReactNode;
}

/** A button that can never be silently disabled: it always says why. */
export function ActionButton({ variant = 'secondary', icon, disabledReason, ignorePause, children, onClick, className, ...rest }: Props) {
  const pause = usePauseReason();
  const reason = (!ignorePause && pause) || disabledReason;
  const id = useId();
  const cls = `btn ${variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : variant === 'danger-solid' ? 'btn-danger-solid' : ''} ${className ?? ''}`;
  return (
    <span className="action-block">
      <button
        type="button"
        {...rest}
        className={cls}
        aria-disabled={reason ? true : undefined}
        aria-describedby={reason ? `${id}-why` : rest['aria-describedby']}
        onClick={(e) => {
          if (reason) {
            e.preventDefault();
            return;
          }
          onClick?.(e);
        }}
      >
        {icon && <Icon name={icon} />}
        {children}
      </button>
      {reason && (
        <span className="disabled-reason" id={`${id}-why`} data-testid="disabled-reason">
          <Icon name="lock" />
          {reason}
        </span>
      )}
    </span>
  );
}
