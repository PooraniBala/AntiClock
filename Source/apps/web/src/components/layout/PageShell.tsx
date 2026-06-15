import React, { type ReactNode, useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { HeaderActionsContext } from '../../hooks/useHeaderActions';

interface PageShellProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
}

export function PageShell({ title, subtitle, children }: PageShellProps): React.ReactElement {
  const [actions, setActions] = useState<ReactNode>(null);

  return (
    <HeaderActionsContext.Provider value={{ setActions }}>
      <div className="flex w-screen overflow-x-hidden bg-[#f4f5f0] min-h-screen">
        <Sidebar />
        <div
          className="flex-1 ml-[230px] flex flex-col min-h-screen min-w-0 overflow-x-hidden"
          style={{ maxWidth: 'calc(100vw - 230px)' }}
        >
          <Header title={title} subtitle={subtitle} actions={actions} />
          <main className="flex-1 p-6">{children}</main>
        </div>
      </div>
    </HeaderActionsContext.Provider>
  );
}
