"use client";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/locale-provider";

export default function RootError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4">
      <h1 className="text-[15px] font-semibold text-[var(--ink)]">
        {t("errors.pageTitle")}
      </h1>
      <p className="mt-1 text-[13px] text-[var(--muted)]">
        {t("errors.pageBody")}
      </p>
      <Button type="button" className="mt-4 w-fit" onClick={() => reset()}>
        {t("errors.tryAgain")}
      </Button>
    </div>
  );
}
