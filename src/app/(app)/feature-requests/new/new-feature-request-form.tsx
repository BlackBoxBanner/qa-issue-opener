"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/locale-provider";
import { mapApiError } from "@/i18n/labels";

export default function NewFeatureRequestForm() {
  const t = useT();
  const router = useRouter();
  const { data: session, status } = useSession();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === "authenticated") {
      const role = session?.user?.role;
      if (role && role !== "DEVELOPER" && role !== "ADMIN") {
        router.replace("/feature-requests");
      }
    }
  }, [status, session, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/feature-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : "Could not create feature request",
          t,
        ),
      );
      return;
    }
    const data = await res.json();
    router.push(`/feature-requests/${data.featureRequest.id}`);
    router.refresh();
  }

  return (
    <div className="min-w-0 w-full max-w-none space-y-5">
      <div>
        <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-[var(--muted)] uppercase">
          {t("nav.newFeatureRequest")}
        </p>
        <h1 className="mt-1 text-[1.75rem] font-semibold tracking-tight text-[var(--ink)] sm:text-[2rem]">
          {t("featureRequests.createTitle")}
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t("featureRequests.createSubtitle")}
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-6"
      >
        <div className="space-y-2">
          <Label htmlFor="fr-title">
            {t("featureRequests.titleLabel")}{" "}
            <span className="text-[var(--muted)]">
              ({t("common.required")})
            </span>
          </Label>
          <Input
            id="fr-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("featureRequests.titlePlaceholder")}
            required
            minLength={3}
            maxLength={160}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="fr-description">
            {t("featureRequests.descriptionLabel")}{" "}
            <span className="text-[var(--muted)]">
              ({t("common.required")})
            </span>
          </Label>
          <Textarea
            id="fr-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("featureRequests.descriptionPlaceholder")}
            required
            minLength={3}
            rows={8}
          />
        </div>

        {error ? <p className="text-sm text-[var(--ink)]">{error}</p> : null}

        <Button type="submit" disabled={loading}>
          {loading ? t("common.creating") : t("featureRequests.submit")}
        </Button>
      </form>
    </div>
  );
}
