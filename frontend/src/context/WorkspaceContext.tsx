import React, { createContext, useContext, ReactNode } from 'react';
import { useAppState } from '../hooks/useAppState';

type WorkspaceState = ReturnType<typeof useAppState>;

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export const WorkspaceProvider = ({ children }: { children: ReactNode }) => {
  const state = useAppState();
  return (
    <WorkspaceContext.Provider value={state}>
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};
