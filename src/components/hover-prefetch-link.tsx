"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { useNavigationPending } from "@/components/navigation-pending";
import { cn } from "@/lib/utils";

type HoverPrefetchLinkProps = Omit<ComponentProps<typeof Link>, "prefetch"> & {
  children: ReactNode;
};

function hrefToString(href: ComponentProps<typeof Link>["href"]) {
  return typeof href === "string" ? href : (href.pathname ?? "");
}

/**
 * Defers prefetch until the user shows intent (hover/focus/touch).
 * Shows pending opacity while the next route loads.
 */
export function HoverPrefetchLink({
  href,
  children,
  className,
  onMouseEnter,
  onFocus,
  onTouchStart,
  onClick,
  ...rest
}: HoverPrefetchLinkProps) {
  const router = useRouter();
  const armed = useRef(false);
  const { setPendingHref, isPending } = useNavigationPending();
  const url = hrefToString(href);
  const pending = url ? isPending(url) : false;

  function warm() {
    if (armed.current) return;
    armed.current = true;
    if (url) router.prefetch(url);
  }

  return (
    <Link
      {...rest}
      href={href}
      prefetch={false}
      aria-busy={pending || undefined}
      className={cn(
        className,
        pending && "cursor-wait opacity-60 transition-opacity",
      )}
      onMouseEnter={(e) => {
        warm();
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        warm();
        onFocus?.(e);
      }}
      onTouchStart={(e) => {
        warm();
        onTouchStart?.(e);
      }}
      onClick={(e) => {
        if (url && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
          setPendingHref(url);
        }
        onClick?.(e);
      }}
    >
      {children}
    </Link>
  );
}

/** Warm a set of routes once after the browser is idle. */
export function PrefetchRoutes({ hrefs }: { hrefs: readonly string[] }) {
  const router = useRouter();
  const key = hrefs.join("|");

  useEffect(() => {
    if (!hrefs.length) return;

    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      for (const href of hrefs) {
        router.prefetch(href);
      }
    };

    let idleId: number | undefined;
    let timeoutId: number | undefined;

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(run, { timeout: 2000 });
    } else {
      timeoutId = window.setTimeout(run, 1200);
    }

    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
    // key captures hrefs identity without unstable array refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, router]);

  return null;
}

/** Nav link with eager prefetch + pending click feedback. */
export function PendingNavLink({
  href,
  children,
  className,
  onClick,
  ...rest
}: Omit<ComponentProps<typeof Link>, "prefetch"> & { children: ReactNode }) {
  const { setPendingHref, isPending } = useNavigationPending();
  const url = hrefToString(href);
  const pending = url ? isPending(url) : false;

  return (
    <Link
      {...rest}
      href={href}
      prefetch
      aria-busy={pending || undefined}
      className={cn(
        className,
        pending && "cursor-wait opacity-70 transition-opacity",
      )}
      onClick={(e) => {
        if (url && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
          setPendingHref(url);
        }
        onClick?.(e);
      }}
    >
      {children}
    </Link>
  );
}
