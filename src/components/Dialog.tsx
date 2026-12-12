import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** Element to return focus to; defaults to whatever had focus when the dialog opened. */
  returnFocusTo?: HTMLElement | null;
  testId?: string;
}

/** Modal dialog on the native <dialog> element: focus stays inside, Escape closes,
 * and focus returns to the trigger. */
export function Dialog({ open, title, onClose, children, footer, wide, returnFocusTo, testId }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const headingId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      opener.current = returnFocusTo ?? (document.activeElement as HTMLElement | null);
      el.showModal();
      const first = el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('h2');
      first?.focus();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open, returnFocusTo]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleClose = () => {
      const target = opener.current;
      if (target && document.contains(target)) target.focus();
    };
    el.addEventListener('close', handleClose);
    return () => el.removeEventListener('close', handleClose);
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={headingId}
      className={wide ? 'dialog-wide' : undefined}
      data-testid={testId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {open && (
        <>
          <div className="dialog-head">
            <h2 id={headingId} tabIndex={-1}>
              {title}
            </h2>
            <button type="button" className="btn btn-small" onClick={onClose} aria-label="Close dialog">
              <Icon name="x" />
            </button>
          </div>
          <div className="dialog-body">{children}</div>
          {footer && <div className="dialog-foot">{footer}</div>}
        </>
      )}
    </dialog>
  );
}
