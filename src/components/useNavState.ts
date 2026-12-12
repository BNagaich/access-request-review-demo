import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'the-doorman:nav';
type Pref = 'expanded' | 'collapsed';

function useMedia(query: string): boolean {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}

function readPref(): Pref | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === 'expanded' || v === 'collapsed' ? v : null;
  } catch {
    return null;
  }
}

export interface NavState {
  /** Below 640 px the navigation is an overlay drawer. */
  drawer: boolean;
  expanded: boolean;
  toggle: () => void;
  close: (returnFocus: boolean) => void;
  menuButtonRef: React.RefObject<HTMLButtonElement>;
  sidebarToggleRef: React.RefObject<HTMLButtonElement>;
}

/** Expanded on desktop, collapsed rail below 1024 px, drawer below 640 px.
 * A choice made with the toggle is remembered per browser (docked modes only). */
export function useNavState(): NavState {
  const drawer = useMedia('(max-width: 639.98px)');
  const narrow = useMedia('(max-width: 1023.98px)');
  const [pref, setPref] = useState<Pref | null>(readPref);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawer) setDrawerOpen(false);
  }, [drawer]);

  const expanded = drawer ? drawerOpen : (pref ?? (narrow ? 'collapsed' : 'expanded')) === 'expanded';

  const toggle = useCallback(() => {
    if (drawer) {
      setDrawerOpen((o) => !o);
      return;
    }
    const next: Pref = expanded ? 'collapsed' : 'expanded';
    setPref(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      /* storage blocked: the choice lasts for this page only */
    }
    // Keep focus on the toggle, which re-renders in place.
    window.setTimeout(() => sidebarToggleRef.current?.focus(), 0);
  }, [drawer, expanded]);

  const close = useCallback((returnFocus: boolean) => {
    setDrawerOpen(false);
    if (returnFocus) window.setTimeout(() => menuButtonRef.current?.focus(), 0);
  }, []);

  return { drawer, expanded, toggle, close, menuButtonRef, sidebarToggleRef };
}
