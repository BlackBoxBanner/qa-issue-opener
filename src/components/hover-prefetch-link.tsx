"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";

type HoverPrefetchLinkProps = Omit<ComponentProps<typeof Link>, "prefetch"> & {
  children: ReactNode;
};

/**
 * Defers prefetch until the user shows intent (hover/focus/touch).
 * Avoids flooding the network from large lists while still warming the
 * destination before click for faster navigation.
 */
export function HoverPrefetchLink({
  href,
  children,
  onMouseEnter,
  onFocus,
  onTouchStart,
  ...rest
}: HoverPrefetchLinkProps) {
  const router = useRouter();
  const armed = useRef(false);

  function warm() {
    if (armed.current) return;
    armed.current = true;
    const url = typeof href === "string" ? href : (href.pathname ?? "");
    if (url) router.prefetch(url);
  }

  return (
    <Link
      {...rest}
      href={href}
      prefetch={false}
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
    >
      {children}
    </Link>
  );
}

/** Warm a set of routes once after mount (e.g. primary nav). */
export function PrefetchRoutes({ hrefs }: { hrefs: readonly string[] }) {
  const router = useRouter();
  const key = hrefs.join("|");

  useEffect(() => {
    for (const href of hrefs) {
      router.prefetch(href);
    }
    // key captures hrefs identity without unstable array refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, router]);

  return null;
}
