"use client";

import type { ReactNode } from "react";

/** Hover label without an extra dependency. The text is also the accessible name when the child has none. */
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex" title={label}>
      {children}
    </span>
  );
}
