"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MediaUrlsField,
  cleanMediaUrls,
} from "@/components/media-urls-field";
import { useT } from "@/i18n/locale-provider";
import {
  featureRequestStatusLabel,
  localizedIssueScopes,
  mapApiError,
} from "@/i18n/labels";
import { type AppIssueScope } from "@/lib/types";
import { cn } from "@/lib/utils";

type FeatureRequestOption = {
  id: string;
  title: string;
  status: string;
};

export default function NewIssueForm({
  mediaHint,
  requireMedia,
  featureRequests,
}: {
  mediaHint: string;
  requireMedia: boolean;
  featureRequests: FeatureRequestOption[];
}) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const [title, setTitle] = useState("");
  const [reproductionSteps, setReproductionSteps] = useState("");
  const [scope, setScope] = useState<AppIssueScope | "">("");
  const [expectedResult, setExpectedResult] = useState("");
  const [actualResult, setActualResult] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([""]);
  const [featureRequestId, setFeatureRequestId] = useState(
    () => searchParams.get("featureRequestId") ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const scopes = localizedIssueScopes(t);

  useEffect(() => {
    if (status === "authenticated") {
      const role = session?.user?.role;
      if (role && role !== "QA") {
        router.replace("/issues");
      }
    }
  }, [status, session, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!scope) {
      setError(t("errors.chooseScope"));
      return;
    }
    const cleaned = cleanMediaUrls(mediaUrls);
    if (requireMedia && cleaned.length === 0) {
      setError(t("errors.addMediaUrl"));
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetch("/api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        expectedResult,
        actualResult,
        reproductionSteps,
        mediaUrls: cleaned,
        scope,
        featureRequestId: featureRequestId || null,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(
        mapApiError(
          typeof data.error === "string" ? data.error : "Could not create issue",
          t,
        ),
      );
      return;
    }
    const data = await res.json();
    router.push(`/issues/${data.issue.id}`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
          {t("issues.createTitle")}
        </h1>
        <p className="text-sm text-[var(--muted)]">
          {t("issues.createSubtitle", {
            mediaPolicy: requireMedia
              ? t("issues.mediaRequired")
              : t("issues.mediaOptional"),
          })}
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-5"
      >
        {featureRequests.length > 0 ? (
          <div className="space-y-1.5">
            <Label htmlFor="featureRequestId">
              {t("issues.relatedFeatureRequest")}{" "}
              <span className="font-normal text-[var(--muted)]">
                ({t("common.optional")})
              </span>
            </Label>
            <select
              id="featureRequestId"
              value={featureRequestId}
              onChange={(e) => setFeatureRequestId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
            >
              <option value="">{t("issues.noFeatureRequest")}</option>
              {featureRequests.map((fr) => (
                <option key={fr.id} value={fr.id}>
                  {fr.title} ({featureRequestStatusLabel(fr.status, t)})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <fieldset className="space-y-2">
          <legend className="inline-flex flex-wrap items-center gap-1.5 text-sm font-medium text-[var(--ink)]">
            <span>{t("issues.scope")}</span>
            <span className="rounded bg-[var(--danger-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--danger)]">
              {t("common.required")}
            </span>
          </legend>
          <p className="text-xs text-[var(--muted)]">{t("issues.scopeHint")}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {scopes.map((option) => {
              const selected = scope === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setScope(option.value)}
                  className={cn(
                    "rounded-lg border px-3 py-3 text-left transition-colors duration-150",
                    selected
                      ? "border-[var(--primary)] bg-[var(--selected)] ring-1 ring-[var(--primary)]"
                      : "border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface)]",
                  )}
                >
                  <span className="block text-sm font-medium text-[var(--ink)]">
                    {option.label}
                  </span>
                  <span className="mt-1 block text-xs text-[var(--muted)]">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="title" required>
            {t("issues.titleLabel")}
          </Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={3}
            placeholder={t("issues.titlePlaceholder")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="expectedResult" required>
            {t("issues.expectedResult")}
          </Label>
          <Textarea
            id="expectedResult"
            value={expectedResult}
            onChange={(e) => setExpectedResult(e.target.value)}
            required
            minLength={3}
            rows={3}
            placeholder={t("issues.expectedResultPlaceholder")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="actualResult" required>
            {t("issues.actualResult")}
          </Label>
          <Textarea
            id="actualResult"
            value={actualResult}
            onChange={(e) => setActualResult(e.target.value)}
            required
            minLength={3}
            rows={3}
            placeholder={t("issues.actualResultPlaceholder")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reproductionSteps" required>
            {t("issues.howToRecreate")}
          </Label>
          <p className="text-xs text-[var(--muted)]">
            {t("issues.howToRecreateHint")}
          </p>
          <Textarea
            id="reproductionSteps"
            value={reproductionSteps}
            onChange={(e) => setReproductionSteps(e.target.value)}
            required
            minLength={10}
            rows={6}
            placeholder={t("issues.howToRecreatePlaceholder")}
          />
        </div>

        <MediaUrlsField
          urls={mediaUrls}
          onChange={setMediaUrls}
          required={requireMedia}
          hint={mediaHint}
        />

        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <Button type="submit" className="w-full sm:w-auto" disabled={loading || !scope}>
          {loading ? t("common.creating") : t("issues.submit")}
        </Button>
      </form>
    </div>
  );
}
