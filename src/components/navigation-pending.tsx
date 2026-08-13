"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  const [seenPathname, setSeenPathname] = useState(pathname);

  // Shared layout keeps this provider mounted. Clear pending on any route
  // change (arrival, back, or diverted nav) during render to avoid a flash.
  if (pathname !== seenPathname) {
    setSeenPathname(pathname);
    if (pendingHref !== null) setPendingHref(null);
  }

  // Back/forward can abort an in-flight navigation without a pathname change.
  useEffect(() => {
    const clearPending = () => setPendingHref(null);
    window.addEventListener("popstate", clearPending);
    return () => window.removeEventListener("popstate", clearPending);
  }, []);

  const isPending = useCallback(
    (href: string) => {
      if (!pendingHref) return false;
      const target = normalizePath(pendingHref);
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
