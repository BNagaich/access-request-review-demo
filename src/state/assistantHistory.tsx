// The Ask conversation lives for the browser session (memory + sessionStorage), never in the ticket store.
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { Answer } from '../rules/assistant/ask';

const KEY = 'the-doorman:assistant-history';
interface Entry extends Answer {
  id: number;
}
interface Value {
  history: Entry[];
  add: (a: Answer) => void;
  clear: () => void;
}
const Ctx = createContext<Value | null>(null);

function load(): Entry[] {
  try {
    return JSON.parse(window.sessionStorage.getItem(KEY) ?? '[]') as Entry[];
  } catch {
    return [];
  }
}
function save(h: Entry[]) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(h));
  } catch {
    /* session storage blocked: history stays in memory */
  }
}

export function AssistantHistoryProvider({ children }: { children: ReactNode }) {
  const [history, setHistory] = useState<Entry[]>(load);
  const add = useCallback((a: Answer) => {
    setHistory((h) => {
      const next = [...h, { ...a, id: (h[h.length - 1]?.id ?? 0) + 1 }];
      save(next);
      return next;
    });
  }, []);
  const clear = useCallback(() => {
    setHistory([]);
    save([]);
  }, []);
  return <Ctx.Provider value={{ history, add, clear }}>{children}</Ctx.Provider>;
}

export function useAssistantHistory(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAssistantHistory outside provider');
  return v;
}
