import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { usePicker, useStore } from '../state/store';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { LogoMark } from './Logo';
import { ScenarioPicker } from './ScenarioPicker';

function TopBar() {
  const { state, dispatch } = useStore();
  const picker = usePicker();
  const [confirmReset, setConfirmReset] = useState(false);
  const resetBtn = useRef<HTMLButtonElement>(null);
  return (
    <header className="topbar">
      <div className="brand">
        <NavLink to="/queue" className="brand-name">
          <LogoMark size={26} />
          The Doorman
        </NavLink>
        <span className="badge-demo" data-testid="demo-badge">
          <Icon name="info" />
          Demo — fictional data
        </span>
      </div>
      <div className="topbar-actions">
        <button type="button" className="btn btn-small" data-testid="start-guided-demo" onClick={(e) => picker.open(e.currentTarget)}>
          <Icon name="compass" />
          Start guided demo
        </button>
        <button
          type="button"
          className="btn btn-small"
          aria-pressed={state.paused}
          data-testid="pause-toggle"
          onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}
        >
          <Icon name={state.paused ? 'play' : 'pause'} />
          Pause processing{state.paused ? ': on' : ': off'}
        </button>
        <button ref={resetBtn} type="button" className="btn btn-small" data-testid="reset-demo" onClick={() => setConfirmReset(true)}>
          <Icon name="reset" />
          Reset demo
        </button>
      </div>
      <Dialog
        open={confirmReset}
        title="Reset the demo?"
        onClose={() => setConfirmReset(false)}
        returnFocusTo={resetBtn.current}
        testId="reset-dialog"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setConfirmReset(false)} data-autofocus>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger-solid"
              data-testid="confirm-reset"
              onClick={() => {
                dispatch({ type: 'RESET' });
                setConfirmReset(false);
              }}
            >
              Reset demo
            </button>
          </>
        }
      >
        <p>This removes every ticket you created, every decision and every log entry, then restores the 12 seeded tickets. Pause processing is turned off.</p>
        <p className="muted">All data is fictional and stored only in this browser.</p>
      </Dialog>
    </header>
  );
}

function Sidebar() {
  const { state } = useStore();
  const pending = Object.values(state.tickets).reduce((n, t) => n + t.approvals.filter((a) => a.status === 'pending').length, 0);
  const link = (to: string, icon: Parameters<typeof Icon>[0]['name'], label: string, extra?: ReactNode) => (
    <li>
      <NavLink to={to} className="nav-link" data-testid={`nav-${label.toLowerCase().replace(/\s/g, '-')}`}>
        <Icon name={icon} />
        {label}
        {extra}
      </NavLink>
    </li>
  );
  return (
    <nav className="sidebar" aria-label="Main">
      <p className="tagline">Checks the list before anyone gets in.</p>
      <ul>
        {link('/queue', 'list', 'Queue')}
        {link(
          '/approvals',
          'inbox',
          'Approvals',
          <span className="count-badge" data-testid="approvals-count">
            {pending}
            <span className="visually-hidden"> waiting</span>
          </span>,
        )}
        {link('/log', 'log', 'Activity log')}
        {link('/rules', 'book', 'Rules')}
      </ul>
    </nav>
  );
}

function Banners() {
  const { state, dispatch } = useStore();
  return (
    <>
      {state.paused && (
        <div className="banner banner-paused" role="status" data-testid="paused-banner">
          <Icon name="pause" />
          <span>Processing is paused. Rules still show their results, but every action is disabled until you turn off “Pause processing”.</span>
          <button type="button" className="btn btn-small" onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}>
            Resume processing
          </button>
        </div>
      )}
      {!state.paused && state.lastError && (
        <div className="banner banner-error" role="alert" data-testid="error-banner" style={{ margin: 'var(--s-2) var(--s-3) 0' }}>
          <Icon name="alert" />
          <span>Action not applied: {state.lastError.message}</span>
          <button type="button" className="btn btn-small" onClick={() => dispatch({ type: 'CLEAR_ERROR' })}>
            Dismiss
          </button>
        </div>
      )}
    </>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const prevPath = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevPath.current;
    prevPath.current = location.pathname;
    // Skip the first render and the initial "/" → "/queue" redirect so the skip link stays first.
    if (prev === null || prev === '/') return;
    // Move focus to the new page heading on route change.
    const t = window.setTimeout(() => {
      const h1 = document.querySelector<HTMLElement>('main h1');
      if (h1 && !document.querySelector('dialog[open]')) {
        h1.setAttribute('tabindex', '-1');
        h1.focus();
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [location.pathname]);

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(e) => {
        e.preventDefault();
        document.getElementById('main-content')?.focus();
      }}>
        Skip to main content
      </a>
      <TopBar />
      <Banners />
      <div className="shell">
        <Sidebar />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
      <ScenarioPicker />
    </>
  );
}
