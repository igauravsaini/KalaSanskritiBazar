import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type BuyMode = 'retail' | 'bulk';

const STORAGE_KEY = 'ksb_buy_mode_v1';

interface BuyModeContextValue {
  mode: BuyMode;
  setMode: (next: BuyMode) => void;
  toggleMode: () => void;
}

const BuyModeContext = createContext<BuyModeContextValue | null>(null);

function readInitialMode(): BuyMode {
  if (typeof window === 'undefined') return 'retail';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'bulk' ? 'bulk' : 'retail';
  } catch {
    return 'retail';
  }
}

export function BuyModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<BuyMode>(readInitialMode);

  const setMode = useCallback((next: BuyMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'retail' ? 'bulk' : 'retail');
  }, [mode, setMode]);

  const value = useMemo<BuyModeContextValue>(
    () => ({ mode, setMode, toggleMode }),
    [mode, setMode, toggleMode],
  );

  return <BuyModeContext.Provider value={value}>{children}</BuyModeContext.Provider>;
}

export function useBuyMode(): BuyModeContextValue {
  const ctx = useContext(BuyModeContext);
  if (!ctx) {
    throw new Error('useBuyMode must be used within BuyModeProvider');
  }
  return ctx;
}
