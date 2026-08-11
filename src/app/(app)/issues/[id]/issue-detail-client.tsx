"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  Lock,
  UserRound,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { IssueChat } from "@/components/issue-chat";
import { StatusBadge } from "@/components/status-badge";
import { ScopeBadge } from "@/components/scope-badge";
import {
  MediaUrlsField,
  cleanMediaUrls,
} from "@/components/media-urls-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  formatIssueStatusLabel,
  getStatusMeta,
  ISSUE_SCOPES,
  type AppIssueScope,
  type AppIssueStatus,
  type AppRole,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type IssueDetail = {
  id: string;
  title: string;
  description: string;
  mediaUrls: string[];
  scope: AppIssueScope;
  status: AppIssueStatus;
  acknowledgedAt: string | null;
  createdById: string;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string; username: string; role: AppRole };
  assignee: { id: string; name: string; username: string; role: AppRole } | null;
  statusHistory: Array<{
    id: string;
    fromStatus: AppIssueStatus | null;
    toStatus: AppIssueStatus;
    note: string | null;
    createdAt: string;
    changedBy: { id: string; name: string };
  }>;
  messages: Array<{
    id: string;
    body: string;
    createdAt: string;
    author: { id: string; name: string; role: AppRole };
  }>;
};

type Developer = { id: string; name: string; username: string };

const selectClass =
  "flex h-9 w-full rounded-md border border-[var(--border-strong)] bg-white px-3 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]";

export function IssueDetailClient({
  issue: initial,
  user,
  developers,
  canEdit,
  canReopen,
  canUpdateStatus,
  statusOptions,
}: {
  issue: IssueDetail;
  user: { id: string; role: AppRole };
  developers: Developer[];
  canEdit: boolean;
  canReopen: boolean;
  canUpdateStatus: boolean;
  statusOptions: AppIssueStatus[];
}) {
  const router = useRouter();
  const [issue, setIssue] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [scope, setScope] = useState<AppIssueScope>(initial.scope);
  const [mediaUrls, setMediaUrls] = useState<string[]>(
    initial.mediaUrls.length ? initial.mediaUrls : [""],
  );
  const [status, setStatus] = useState<AppIssueStatus>(
    statusOptions[0] ?? initial.status,
  );
  const [assigneeId, setAssigneeId] = useState(initial.assigneeId ?? "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setIssue(initial);
    setTitle(initial.title);
    setDescription(initial.description);
    setScope(initial.scope);
    setMediaUrls(initial.mediaUrls.length ? initial.mediaUrls : [""]);
    setAssigneeId(initial.assigneeId ?? "");
  }, [initial]);

  useEffect(() => {
    setStatus(statusOptions[0] ?? issue.status);
  }, [statusOptions, issue.status]);

  async function saveEdits(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          mediaUrls: cleanMediaUrls(mediaUrls),
          scope,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          typeof data.error === "string" ? data.error : "Update failed",
        );
        return;
      }
      const data = await res.json();
      setIssue((prev) => ({ ...prev, ...data.issue }));
      setMediaUrls(data.issue.mediaUrls?.length ? data.issue.mediaUrls : [""]);
      setEditing(false);
      toast.success("Issue updated");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(next: AppIssueStatus) {
    setSaving(true);
    try {
      const res = await fetch(`/api/issues/${issue.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: next,
          note: note || undefined,
          assigneeId: assigneeId || null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(
          typeof data.error === "string" ? data.error : "Status update failed",
        );
        return;
      }
      toast.success(`Moved to ${formatIssueStatusLabel(next)}`);
      setNote("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const locked = Boolean(issue.acknowledgedAt) && !canEdit;
  const statusMeta = getStatusMeta(issue.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/issues"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Issues
        </Link>
        <span className="text-[var(--border-strong)]">/</span>
        <span className="truncate text-sm text-[var(--muted)]">
          {issue.id.slice(0, 8)}
        </span>
      </div>

      <header className="space-y-4 border-b border-[var(--border)] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={issue.status} />
              <ScopeBadge scope={issue.scope} />
              {locked ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--surface)] px-2 py-0.5 text-xs text-[var(--muted)]">
                  <Lock className="h-3 w-3" />
                  Locked for QA edits
                </span>
              ) : null}
            </div>
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-[var(--ink)]">
              {issue.title}
            </h1>
            <p className="max-w-2xl text-sm text-[var(--muted)]">
              {statusMeta?.description}
            </p>
          </div>
          {canEdit ? (
            <Button
              type="button"
              variant={editing ? "secondary" : "outline"}
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? "Cancel edit" : "Edit issue"}
            </Button>
          ) : null}
        </div>

        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetaItem label="Reporter" value={issue.createdBy.name} />
          <MetaItem
            label="Assignee"
            value={issue.assignee?.name ?? "Unassigned"}
          />
          <MetaItem
            label="Created"
            value={format(new Date(issue.createdAt), "MMM d, yyyy HH:mm")}
          />
          <MetaItem
            label="Updated"
            value={format(new Date(issue.updatedAt), "MMM d, yyyy HH:mm")}
          />
        </dl>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {editing && canEdit ? (
            <section className="rounded-xl border border-[var(--border)] bg-white p-5">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Edit details</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Editable until a developer moves this issue into In Progress.
              </p>
              <form onSubmit={saveEdits} className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label>Scope</Label>
                  <select
                    className={selectClass}
                    value={scope}
                    onChange={(e) => setScope(e.target.value as AppIssueScope)}
                  >
                    {ISSUE_SCOPES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Title</Label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    minLength={3}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Textarea
                    rows={8}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    minLength={10}
                  />
                </div>
                <MediaUrlsField urls={mediaUrls} onChange={setMediaUrls} />
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Save changes"}
                </Button>
              </form>
            </section>
          ) : (
            <section className="rounded-xl border border-[var(--border)] bg-white">
              <div className="border-b border-[var(--border)] px-5 py-3">
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  Description
                </h2>
              </div>
              <div className="space-y-5 px-5 py-5">
                <p className="whitespace-pre-wrap text-sm leading-6 text-[var(--ink)]">
                  {issue.description}
                </p>
                <div>
                  <h3 className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                    Media
                  </h3>
                  {issue.mediaUrls.length > 0 ? (
                    <ul className="mt-2 space-y-2">
                      {issue.mediaUrls.map((url, index) => (
                        <li key={`${url}-${index}`}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="group flex items-start gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm transition-colors hover:bg-[var(--surface)]"
                          >
                            <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                            <span className="break-all text-[var(--ink)] group-hover:underline">
                              {url}
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--muted)]">
                      No media links attached.
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          <section className="rounded-xl border border-[var(--border)] bg-white">
            <div className="border-b border-[var(--border)] px-5 py-3">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Activity
              </h2>
              <p className="text-xs text-[var(--muted)]">Status changes over time</p>
            </div>
            <ol className="relative space-y-0 px-5 py-4">
              {issue.statusHistory.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No status changes yet.</p>
              ) : (
                issue.statusHistory.map((h, index) => (
                  <li key={h.id} className="relative flex gap-3 pb-5 last:pb-0">
                    <div className="flex flex-col items-center">
                      <span
                        className={cn(
                          "mt-1 h-2.5 w-2.5 rounded-full",
                          index === issue.statusHistory.length - 1
                            ? "bg-[var(--primary)]"
                            : "bg-[var(--border-strong)]",
                        )}
                      />
                      {index < issue.statusHistory.length - 1 ? (
                        <span className="mt-1 w-px flex-1 bg-[var(--border)]" />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--ink)]">
                        {h.fromStatus
                          ? formatIssueStatusLabel(h.fromStatus)
                          : "Created"}{" "}
                        → {formatIssueStatusLabel(h.toStatus)}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        {h.changedBy.name} ·{" "}
                        {format(new Date(h.createdAt), "MMM d, HH:mm")}
                        {h.note ? ` · ${h.note}` : ""}
                      </p>
                    </div>
                  </li>
                ))
              )}
            </ol>
          </section>

          <div className="xl:hidden">
            <IssueChat
              issueId={issue.id}
              initialMessages={issue.messages}
              currentUserId={user.id}
            />
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-[4.5rem] xl:self-start">
          {(canUpdateStatus || canReopen) && (
            <section className="rounded-xl border border-[var(--border)] bg-white p-4">
              <div className="mb-3 flex items-start gap-2">
                <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-md bg-[var(--primary)] text-white">
                  <UserRound className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--ink)]">
                    Update workflow
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    Move this issue to the next delivery step
                  </p>
                </div>
              </div>

              <div className="mb-4 rounded-lg bg-[var(--surface)] px-3 py-2 text-xs leading-5 text-[var(--muted)]">
                Open → In Progress → Deploy Pending → Ready to Ship → Resolved →
                Closed
              </div>

              {canUpdateStatus ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Next status</Label>
                    <select
                      className={selectClass}
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as AppIssueStatus)
                      }
                      disabled={statusOptions.length === 0}
                    >
                      {statusOptions.length === 0 ? (
                        <option value={issue.status}>
                          {formatIssueStatusLabel(issue.status)} — no moves left
                        </option>
                      ) : (
                        statusOptions.map((s) => (
                          <option key={s} value={s}>
                            {formatIssueStatusLabel(s)}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Assignee</Label>
                    <select
                      className={selectClass}
                      value={assigneeId}
                      onChange={(e) => setAssigneeId(e.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {developers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Note</Label>
                    <Textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional note for this change"
                    />
                  </div>
                  <Button
                    type="button"
                    className="w-full"
                    disabled={saving || statusOptions.length === 0}
                    onClick={() => updateStatus(status)}
                  >
                    {saving ? "Updating…" : "Apply status"}
                  </Button>
                </div>
              ) : null}

              {canReopen ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-3 w-full"
                  disabled={saving}
                  onClick={() => updateStatus("REOPENED")}
                >
                  Reopen issue
                </Button>
              ) : null}
            </section>
          )}

          <div className="hidden xl:block">
            <IssueChat
              issueId={issue.id}
              initialMessages={issue.messages}
              currentUserId={user.id}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[var(--surface)] px-3 py-2">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-medium text-[var(--ink)]">
        {value}
      </dd>
    </div>
  );
}
