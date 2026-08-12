"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MediaUrlsField,
  cleanMediaUrls,
} from "@/components/media-urls-field";
import { ISSUE_SCOPES, type AppIssueScope } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function NewIssueForm({
  mediaHint,
  requireMedia,
}: {
  mediaHint: string;
  requireMedia: boolean;
}) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<AppIssueScope | "">("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([""]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
      setError("Choose a scope for this issue");
      return;
    }
    const cleaned = cleanMediaUrls(mediaUrls);
    if (requireMedia && cleaned.length === 0) {
      setError("Add at least one media URL");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetch("/api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        mediaUrls: cleaned,
        scope,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(typeof data.error === "string" ? data.error : "Could not create issue");
      return;
    }
    const data = await res.json();
    router.push(`/issues/${data.issue.id}`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
          Create issue
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Pick where the bug lives, then add title, description, and one or more
          media URLs (video preferred).
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-5"
      >
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-[var(--ink)]">Scope</legend>
          <p className="text-xs text-[var(--muted)]">
            Backend, storefront, vendor, admin, or other
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ISSUE_SCOPES.map((option) => {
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
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={3}
            placeholder="Short reproducible summary"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            minLength={10}
            rows={6}
            placeholder="Steps to reproduce, expected vs actual, environment…"
          />
        </div>

        <MediaUrlsField
          urls={mediaUrls}
          onChange={setMediaUrls}
          required={requireMedia}
          hint={mediaHint}
        />

        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        <Button type="submit" disabled={loading || !scope}>
          {loading ? "Creating…" : "Create issue"}
        </Button>
      </form>
    </div>
  );
}
