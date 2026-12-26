"use client";

import { createContext, useContext, useEffect } from "react";

type SetActiveProject = (projectId: string | null) => void;

const ActiveProjectContext = createContext<SetActiveProject | null>(null);

export const ActiveProjectProvider = ActiveProjectContext.Provider;

/** Registers the active project with AppShell for routes without `/projects/[id]`. */
export function ProjectContextSync({ projectId }: { projectId: string }) {
  const setProjectId = useContext(ActiveProjectContext);
  useEffect(() => {
    if (!setProjectId) return;
    setProjectId(projectId);
    return () => setProjectId(null);
  }, [projectId, setProjectId]);
  return null;
}
