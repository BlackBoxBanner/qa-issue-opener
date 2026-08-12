"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

type NavigationPendingContextValue = {
  pendingHref: string | null;
  setPendingHref: (href: string | null) => void;
  isPending: (href: string) => boolean;
};

const NavigationPendingContext =
  createContext<NavigationPendingContextValue | null>(null);

function normalizePath(href: string) {
  try {
    if (href.startsWith("http")) {
      return new URL(href).pathname;
    }
  } catch {
    /* ignore */
  }
  const path = href.split("?")[0] ?? href;
  return path.endsWith("/") && path.length > 1 ? path.slice(0, -1) : path;
}

export function NavigationPendingProvider({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const isPending = useCallback(
    (href: string) => {
      if (!pendingHref) return false;
      const target = normalizePath(pendingHref);
      // Arrived at destination — no longer pending
      if (target === normalizePath(pathname)) return false;
      return target === normalizePath(href);
    },
    [pendingHref, pathname],
  );

  const value = useMemo(
    () => ({ pendingHref, setPendingHref, isPending }),
    [pendingHref, isPending],
  );

  return (
    <NavigationPendingContext.Provider value={value}>
      {children}
    </NavigationPendingContext.Provider>
  );
}

export function useNavigationPending() {
  const ctx = useContext(NavigationPendingContext);
  if (!ctx) {
    return {
      pendingHref: null as string | null,
      setPendingHref: () => {},
      isPending: () => false,
    };
  }
  return ctx;
}
