import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { reducer } from './reducer';
import { buildInitialState } from './seed';
import type { Action, AppState } from './types';

const STORAGE_KEY = 'the-doorman:v3';

function load(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && parsed.tickets && Array.isArray(parsed.order) && Array.isArray(parsed.log)) {
        return { ...parsed, lastError: undefined };
      }
    }
  } catch {
    /* storage unavailable or corrupt: fall back to the seed */
  }
  return buildInitialState();
}

function save(state: AppState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, lastError: undefined }));
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never;
export type ActionInput = DistributiveOmit<Action, 'at'>;

interface StoreValue {
  state: AppState;
  dispatch: (a: ActionInput) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(reducer, undefined, load);
  useEffect(() => save(state), [state]);
  const dispatch = useCallback((a: ActionInput) => {
    rawDispatch(a.type === 'CLEAR_ERROR' ? a : ({ ...a, at: new Date().toISOString() } as Action));
  }, []);
  const value = useMemo(() => ({ state, dispatch }), [state, dispatch]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

/** Reason every action is disabled, if processing is paused. */
export function usePauseReason(): string | undefined {
  const { state } = useStore();
  return state.paused ? 'Paused: select “Resume processing” in the banner (or Demo → Pause processing) to continue.' : undefined;
}

// ---------- Screen-reader announcements ----------

const AnnounceContext = createContext<(msg: string) => void>(() => {});

export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const timer = useRef<number>();
  const queue = useRef<string[]>([]);
  // Messages that arrive together (e.g. a toast and a stage change) are read as one.
  const announce = useCallback((msg: string) => {
    if (!queue.current.includes(msg)) queue.current.push(msg);
    setMessage('');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setMessage(queue.current.join(' '));
      queue.current = [];
    }, 80);
  }, []);
  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="live-region">
        {message}
      </div>
    </AnnounceContext.Provider>
  );
}

export function useAnnounce() {
  return useContext(AnnounceContext);
}

// ---------- Scenario picker (opened from the top bar and from other screens) ----------

interface PickerValue {
  open: (trigger?: HTMLElement | null) => void;
  close: () => void;
  isOpen: boolean;
  trigger: HTMLElement | null;
}
const PickerContext = createContext<PickerValue | null>(null);

export function PickerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const value = useMemo<PickerValue>(
    () => ({
      isOpen,
      trigger,
      open: (t) => {
        setTrigger(t ?? (document.activeElement as HTMLElement | null));
        setOpen(true);
      },
      close: () => setOpen(false),
    }),
    [isOpen, trigger],
  );
  return <PickerContext.Provider value={value}>{children}</PickerContext.Provider>;
}

export function usePicker(): PickerValue {
  const v = useContext(PickerContext);
  if (!v) throw new Error('usePicker outside PickerProvider');
  return v;
}

// ---------- Small persisted UI preference ----------

export function usePersistentFlag(key: string, initial: boolean): [boolean, (v: boolean) => void] {
  const [v, setV] = useState<boolean>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initial : raw === '1';
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (next: boolean) => {
      setV(next);
      try {
        window.localStorage.setItem(key, next ? '1' : '0');
      } catch {
        /* ignore */
      }
    },
    [key],
  );
  return [v, set];
}
