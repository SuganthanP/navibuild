import { createContext, useContext, useMemo, useReducer } from 'react';
import type { ReactNode } from 'react';
import { initialKioskState, kioskReducer } from './kioskMachine';
import type { KioskAction, KioskState } from './kioskMachine';

interface KioskContextValue extends KioskState {
  dispatch: (action: KioskAction) => void;
}

const KioskContext = createContext<KioskContextValue | null>(null);

export function KioskProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(kioskReducer, initialKioskState);
  const value = useMemo(() => ({ ...state, dispatch }), [state]);
  return <KioskContext.Provider value={value}>{children}</KioskContext.Provider>;
}

export function useKiosk(): KioskContextValue {
  const context = useContext(KioskContext);
  if (context === null) {
    throw new Error('useKiosk must be used inside <KioskProvider>');
  }
  return context;
}
