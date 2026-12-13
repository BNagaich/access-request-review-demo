// Brief, non-blocking confirmations after each action. Driven by the activity log, so a toast
// only appears for an action the reducer actually applied. Announced through the shared live
// region; auto-dismiss after 5 s, paused while hovered or focused; each has a close button.
import { useEffect, useRef, useState } from 'react';
import type { LogEntry } from '../state/types';
import { useAnnounce, useStore } from '../state/store';
import { Icon } from './Icon';

interface Toast {
  id: number;
  message: string;
}

export function toastFor(entry: LogEntry, entries: LogEntry[]): string | undefined {
  const a = entry.action;
  if (a.startsWith('Ticket received') && entry.result.includes('guided demo')) return `Scenario ready: ${entry.ticketId} is open. I'll guide you through it.`;
  if (entry.actor === 'Rule engine') return undefined;
  // Only an explicit pick-up gets a toast; the automatic one before another action stays quiet.
  if (a === 'Picked up') return entries.length === 1 ? `Picked up ${entry.ticketId}. It's yours now.` : undefined;
  if (a === 'R1 Request type corrected') return 'Request type corrected. The ticket now follows the right path.';
  if (a.startsWith('Request type confirmed')) return 'Type confirmed. On to the identity checks.';
  if (a.startsWith('Identity checks passed')) return "Identity checks passed. Let's set up the account.";
  if (a.startsWith('Account setup confirmed')) return 'Account setup done. Just the finishing touches left.';
  if (a.startsWith('Closed as incomplete after')) return 'Ticket closed as incomplete. The user has been told why.';
  if (a.startsWith('Closed as incomplete')) return 'Ticket closed as incomplete. The user has been told what to fix.';
  if (a === 'H3 Access necessity recorded') return 'Project and reason recorded on the ticket.';
  if (a === 'Requested department checked') return 'Department checked against the HR record.';
  if (a.startsWith('Sent for client team approval')) return 'Request sent to the client team.';
  if (a.startsWith('Client team notified')) return 'Client team notified. The ticket will wait for them.';
  if (/ approved$/.test(a)) return entries.some((e) => e.transition?.to === 'account_setup') ? 'Approved. The ticket is back in Account setup.' : 'Approved.';
  if (/ rejected$/.test(a)) return 'Rejected. The ticket closes as incomplete.';
  if (a === 'F1 Request comment posted') return 'Request comment posted.';
  if (a === 'F2 Dashboard group add requested') return 'Group-add request recorded.';
  if (a === 'Closed as complete') return 'All done: ticket closed as complete. Welcome in!';
  if (a === 'Processing paused') return 'Processing paused. Nothing will change until you resume.';
  if (a === 'Processing resumed') return 'Processing resumed.';
  return undefined;
}

function ToastItem({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(5000);
  const started = useRef(Date.now());
  useEffect(() => {
    if (paused) return;
    started.current = Date.now();
    const t = window.setTimeout(onClose, remaining.current);
    return () => {
      window.clearTimeout(t);
      remaining.current -= Date.now() - started.current;
    };
  }, [paused, onClose]);
  return (
    <li
      className="toast"
      data-testid="toast"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Icon name="check" />
      <span>{toast.message}</span>
      <button type="button" className="toast-close" onClick={onClose} aria-label="Dismiss notification">
        <Icon name="x" />
      </button>
    </li>
  );
}

export function ActionToasts() {
  const { state } = useStore();
  const announce = useAnnounce();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seen = useRef(state.log.length);
  const nextId = useRef(1);

  useEffect(() => {
    const prev = seen.current;
    seen.current = state.log.length;
    let message: string | undefined;
    if (state.log.length < prev) message = 'Demo reset. Everything is back to the start.';
    else if (state.log.length > prev) {
      const fresh = state.log.slice(prev);
      for (const e of fresh) message = toastFor(e, fresh) ?? message;
    }
    if (!message) return;
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, message: message! }]);
    announce(message);
  }, [state.log, announce]);

  if (!toasts.length) return null;
  return (
    <section className="toasts" aria-label="Notifications">
      <ul>
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={() => setToasts((all) => all.filter((x) => x.id !== t.id))} />
        ))}
      </ul>
    </section>
  );
}
