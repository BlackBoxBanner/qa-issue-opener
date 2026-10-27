"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { ChoiceTile, ChoiceTileGroup } from "@/components/ui/choice-tile";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MediaUrlsField, cleanMediaUrls } from "@/components/media-urls-field";
import { useT } from "@/i18n/locale-provider";
import {
  featureRequestStatusLabel,
  localizedIssueScopes,
  mapApiError,
} from "@/i18n/labels";
import { type AppIssueScope } from "@/lib/types";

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
          typeof data.error === "string"
            ? data.error
            : "Could not create issue",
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
    <div className="min-w-0 w-full max-w-none space-y-5">
      <PageHeader
        eyebrow={t("nav.newIssue")}
        title={t("issues.createTitle")}
        description={t("issues.createSubtitle", {
          mediaPolicy: requireMedia
            ? t("issues.mediaRequired")
            : t("issues.mediaOptional"),
        })}
      />

      <form
        onSubmit={onSubmit}
        className="w-full max-w-none space-y-5 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] p-4 sm:p-6"
      >
        {featureRequests.length > 0 ? (
          <div className="space-y-1.5">
            <Label htmlFor="featureRequestId">
              {t("issues.relatedFeatureRequest")}{" "}
              <span className="font-normal text-[var(--muted)]">
                ({t("common.optional")})
              </span>
            </Label>
            <Select
              value={featureRequestId || "__none__"}
              onValueChange={(value) =>
                setFeatureRequestId(value === "__none__" ? "" : value)
              }
            >
              <SelectTrigger id="featureRequestId">
                <SelectValue placeholder={t("issues.noFeatureRequest")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  {t("issues.noFeatureRequest")}
                </SelectItem>
                {featureRequests.map((fr) => (
                  <SelectItem key={fr.id} value={fr.id}>
                    {fr.title} ({featureRequestStatusLabel(fr.status, t)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <fieldset className="space-y-2">
          <legend className="inline-flex flex-wrap items-center gap-1.5 text-sm font-medium text-[var(--ink)]">
            <span>{t("issues.scope")}</span>
            <span className="rounded bg-[var(--danger-soft)] px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[var(--danger)] uppercase">
              {t("common.required")}
            </span>
          </legend>
          <p className="text-xs text-[var(--muted)]">{t("issues.scopeHint")}</p>
          <ChoiceTileGroup
            value={scope}
            onValueChange={(value) => setScope(value as AppIssueScope)}
            aria-label={t("issues.scope")}
          >
            {scopes.map((option) => (
              <ChoiceTile
                key={option.value}
                value={option.value}
                title={option.label}
                description={option.description}
              />
            ))}
          </ChoiceTileGroup>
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
        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={loading || !scope}
        >
          {loading ? t("common.creating") : t("issues.submit")}
        </Button>
      </form>
    </div>
  );
}
