import { createContext, useContext, useEffect, type ReactNode } from 'react';

interface HeaderActionsContextValue {
  setActions: (actions: ReactNode | null) => void;
}

export const HeaderActionsContext = createContext<HeaderActionsContextValue>({
  setActions: () => {},
});

export function useHeaderActions(): HeaderActionsContextValue {
  return useContext(HeaderActionsContext);
}

export function useSetHeaderActions(actions: ReactNode, deps: unknown[]): void {
  const { setActions } = useHeaderActions();
  useEffect(() => {
    setActions(actions);
    return () => setActions(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
