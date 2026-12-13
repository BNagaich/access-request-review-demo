import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { usePicker, useStore } from '../state/store';
import { Dialog } from './Dialog';
import { Icon, type IconName } from './Icon';
import { useNavState, type NavState } from './useNavState';
import { LogoMark } from './Logo';
import { ScenarioPicker } from './ScenarioPicker';
import { ActionToasts } from './Toasts';

/** The demo controls live in one small menu: start a scenario, pause processing, reset. */
function DemoMenu() {
  const { state, dispatch } = useStore();
  const picker = usePicker();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) toggleRef.current?.focus();
  };

  return (
    <div
      className="demo-menu"
      ref={wrapRef}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          close(true);
        }
      }}
      onBlur={(e) => {
        if (open && !wrapRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        className="btn btn-small"
        aria-expanded={open}
        aria-controls={listId}
        data-testid="demo-menu"
        onClick={() => setOpen(!open)}
      >
        <Icon name="compass" />
        Demo
        {state.paused && <span className="menu-flag">Paused</span>}
        <Icon name={open ? 'chevronUp' : 'chevronDown'} />
      </button>
      <ul id={listId} className="demo-menu-list" hidden={!open} aria-label="Demo controls">
        <li>
          <button
            type="button"
            className="menu-item"
            data-testid="start-guided-demo"
            onClick={() => {
              close(false);
              picker.open(toggleRef.current);
            }}
          >
            <Icon name="compass" />
            Start guided demo
          </button>
        </li>
        <li>
          <button
            type="button"
            className="menu-item"
            aria-pressed={state.paused}
            data-testid="pause-toggle"
            onClick={() => {
              dispatch({ type: 'TOGGLE_PAUSE' });
              close(true);
            }}
          >
            <Icon name={state.paused ? 'play' : 'pause'} />
            Pause processing{state.paused ? ': on' : ': off'}
          </button>
        </li>
        <li>
          <button
            type="button"
            className="menu-item"
            data-testid="reset-demo"
            onClick={() => {
              close(false);
              setConfirmReset(true);
            }}
          >
            <Icon name="reset" />
            Reset demo…
          </button>
        </li>
      </ul>
      <Dialog
        open={confirmReset}
        title="Reset the demo?"
        onClose={() => setConfirmReset(false)}
        returnFocusTo={toggleRef.current}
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
        <p>This removes every ticket you created, every decision and every log entry, then puts the starting tickets and their history back. Pause processing is turned off.</p>
        <p className="muted">All data is fictional and stored only in this browser.</p>
      </Dialog>
    </div>
  );
}

function TopBar({ nav }: { nav: NavState }) {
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
            <span className="brand-text">The Doorman</span>
          </NavLink>
        ) : null}
        <span className="badge-demo" data-testid="demo-badge">
          <Icon name="info" />
          <span className="wide-only">Demo — fictional data</span>
          <span className="narrow-only">Fictional data</span>
        </span>
      </div>
      <div className="topbar-actions">
        <DemoMenu />
      </div>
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
