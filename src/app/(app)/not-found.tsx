"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/i18n/locale-provider";

export default function AppNotFound() {
  const t = useT();
  return (
    <div className="max-w-md py-8">
      <h1 className="text-[15px] font-semibold text-[var(--ink)]">
        {t("errors.notFoundTitle")}
      </h1>
      <p className="mt-1 text-[13px] text-[var(--muted)]">
        {t("errors.notFoundBody")}
      </p>
      <Link href="/" className={buttonVariants({ className: "mt-4 w-fit" })}>
        {t("errors.goHome")}
      </Link>
    </div>
  );
}
