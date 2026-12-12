import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { usePicker, useStore } from '../state/store';
import { Dialog } from './Dialog';
import { Icon, type IconName } from './Icon';
import { useNavState, type NavState } from './useNavState';
import { LogoMark } from './Logo';
import { ScenarioPicker } from './ScenarioPicker';
import { ActionToasts } from './Toasts';

function TopBar({ nav }: { nav: NavState }) {
  const { state, dispatch } = useStore();
  const picker = usePicker();
  const [confirmReset, setConfirmReset] = useState(false);
  const resetBtn = useRef<HTMLButtonElement>(null);
  return (
    <header className="topbar">
      <div className="brand">
        {nav.drawer && (
          <button
            ref={nav.menuButtonRef}
            type="button"
            className="btn btn-small nav-menu-btn"
            aria-expanded={nav.expanded}
            aria-controls="main-nav"
            data-testid="nav-menu"
            onClick={nav.toggle}
          >
            <Icon name="menu" />
            <span className="visually-hidden">{nav.expanded ? 'Collapse navigation' : 'Expand navigation'}</span>
          </button>
        )}
        {!nav.expanded || nav.drawer ? (
          <NavLink to="/" className="brand-name" data-testid="header-brand">
            <LogoMark size={26} />
            The Doorman
          </NavLink>
        ) : null}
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
        <p>This removes every ticket you created, every decision and every log entry, then puts the starting tickets and their two-week history back. Pause processing is turned off.</p>
        <p className="muted">All data is fictional and stored only in this browser.</p>
      </Dialog>
    </header>
  );
}

interface NavItem {
  to: string;
  icon: IconName;
  label: string;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', icon: 'home', label: 'Dashboard', end: true },
  { to: '/queue', icon: 'list', label: 'Queue' },
  { to: '/approvals', icon: 'inbox', label: 'Approvals' },
  { to: '/log', icon: 'log', label: 'Activity log' },
  { to: '/reference', icon: 'book', label: 'Reference' },
  { to: '/assistant', icon: 'chat', label: 'Assistant' },
];

function Sidebar({ nav }: { nav: NavState }) {
  const { state } = useStore();
  const [tipsOff, setTipsOff] = useState(false);
  const pending = Object.values(state.tickets).reduce((n, t) => n + t.approvals.filter((a) => a.status === 'pending').length, 0);
  const collapsed = !nav.expanded && !nav.drawer;
  const navRef = useRef<HTMLElement>(null);

  // Drawer: focus the first control on open, keep Tab inside, close on Escape.
  useEffect(() => {
    if (nav.drawer && nav.expanded) navRef.current?.querySelector<HTMLElement>('.nav-toggle')?.focus();
  }, [nav.drawer, nav.expanded]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      // The drawer's own Escape handling lives in useNavState (window-level).
      if (collapsed) setTipsOff(true);
    }
    if (e.key === 'Tab' && nav.drawer && nav.expanded) {
      const items = Array.from(navRef.current?.querySelectorAll<HTMLElement>('button, a') ?? []);
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  if (nav.drawer && !nav.expanded) return null;

  return (
    <>
      {nav.drawer && <div className="nav-backdrop" onClick={() => nav.close(true)} aria-hidden="true" data-testid="nav-backdrop" />}
      <nav
        ref={navRef}
        id="main-nav"
        className={`sidebar ${collapsed ? 'is-collapsed' : ''} ${nav.drawer ? 'is-drawer' : ''} ${tipsOff ? 'tips-off' : ''}`}
        aria-label="Main"
        data-testid="sidebar"
        data-state={nav.drawer ? 'drawer' : collapsed ? 'collapsed' : 'expanded'}
        onKeyDown={onKeyDown}
        onFocus={() => setTipsOff(false)}
        onMouseOver={() => setTipsOff(false)}
      >
        <div className="sidebar-head">
          {!collapsed && (
            <NavLink to="/" className="brand-name sidebar-brand" onClick={() => nav.drawer && nav.close(false)}>
              <LogoMark size={30} />
              The Doorman
            </NavLink>
          )}
          <button
            ref={nav.sidebarToggleRef}
            type="button"
            className="btn btn-small nav-toggle"
            aria-expanded={nav.expanded}
            aria-controls="main-nav"
            data-testid="nav-toggle"
            onClick={nav.drawer ? () => nav.close(true) : nav.toggle}
          >
            <Icon name={nav.expanded ? 'chevronLeft' : 'chevronRight'} />
            <span className="visually-hidden">{nav.expanded ? 'Collapse navigation' : 'Expand navigation'}</span>
          </button>
        </div>
        {!collapsed && <p className="tagline">Checks the list before anyone gets in.</p>}
        <ul>
          {NAV_ITEMS.map((item) => {
            const isApprovals = item.to === '/approvals';
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className="nav-link"
                  data-testid={`nav-${item.label.toLowerCase().replace(/\s/g, '-')}`}
                  onClick={() => nav.drawer && nav.close(false)}
                >
                  <Icon name={item.icon} />
                  <span className={collapsed ? 'visually-hidden' : 'nav-label'}>{item.label}</span>
                  {isApprovals && (
                    <span className={`count-badge ${collapsed ? 'is-dot' : ''}`} data-testid="approvals-count">
                      {pending}
                      <span className="visually-hidden"> waiting</span>
                    </span>
                  )}
                  {collapsed && (
                    <span className="nav-tip" aria-hidden="true">
                      {item.label}
                      {isApprovals ? ` (${pending} waiting)` : ''}
                    </span>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

function Banners() {
  const { state, dispatch } = useStore();
  return (
    <>
      {state.paused && (
        <div className="banner banner-paused" role="status" data-testid="paused-banner">
          <Icon name="pause" />
          <span>Processing is paused. The rules still show their results, but nothing changes until you resume.</span>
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
  const nav = useNavState();
  const prevPath = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevPath.current;
    prevPath.current = location.pathname;
    // Skip the first render (so the skip link stays first) and in-page tab switches,
    // which keep focus on the tab the person is using.
    if (prev === null || prev === location.pathname) return;
    if ((location.state as { keepFocus?: boolean } | null)?.keepFocus) return;
    // Move focus to the new page heading on route change.
    const t = window.setTimeout(() => {
      const h1 = document.querySelector<HTMLElement>('main h1');
      if (h1 && !document.querySelector('dialog[open]') && !document.querySelector('#main-nav.is-drawer')) {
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
      <TopBar nav={nav} />
      <Banners />
      <div className={`shell ${nav.drawer ? 'is-drawer' : nav.expanded ? 'nav-expanded' : 'nav-collapsed'}`}>
        <Sidebar nav={nav} />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
      <ScenarioPicker />
      <ActionToasts />
    </>
  );
}
