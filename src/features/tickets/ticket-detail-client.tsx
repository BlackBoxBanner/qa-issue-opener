"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronDown,
  Clock,
  Copy,
  FileText,
  HelpCircle,
  ImageIcon,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { ProjectContextSync } from "@/components/layout/active-project-context";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { MediaUrlsField } from "@/components/media-urls-field";
import { SeverityBadge } from "@/components/severity-badge";
import { StatusBadge } from "@/components/status-badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChoiceTile, ChoiceTileGroup } from "@/components/ui/choice-tile";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DetailCard,
  DetailLayout,
  DetailRow,
} from "@/components/ui/detail-layout";
import {
  FormCardBody,
  FormCardFooter,
  FormCardHeader,
  formCardClassName,
} from "@/components/ui/form-card";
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
import { useT } from "@/i18n/locale-provider";
import { mapApiError, ticketTypeLabel } from "@/i18n/labels";
import {
  canBeginAcknowledging,
  canCancelTicket,
  canReleaseAcknowledging,
  canRequestTicketInfo,
  canRespondToTicketInfo,
  canTriageTicket,
  isTicketAcknowledgingClaimant,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { STORY_POINT_VALUES } from "@/lib/backlog-rank";
import { WORK_SEVERITY_VALUES, type WorkSeverity } from "@/lib/severity";
import { suggestSeverityFromIntake } from "@/lib/ticket-intake";
import type { TicketType } from "@/lib/ticket-workflow";
import type { AppRole } from "@/lib/types";
import type { TicketUserOption } from "@/lib/services/ticket-users";
import {
  TicketIntakeImpactFields,
  TicketIntakeMediaFields,
  TicketIntakeUserPickers,
  intakeUrlsFromTicket,
  ticketIntakePayloadFromState,
  type TicketIntakeFormState,
} from "./ticket-intake-fields";
import { TicketIntakeReadonly } from "./ticket-intake-readonly";
import type { TicketDetail } from "./ticket-types";

const LAST_INCIDENT_SCOPE_KEY = "relay:lastIncidentScope";
const INCIDENT_SCOPES = [
  "BACKEND",
  "STOREFRONT",
  "VENDOR",
  "ADMIN",
  "OTHER",
] as const;

function readLastIncidentScope(): string {
  if (typeof window === "undefined") return "OTHER";
  try {
    const saved = window.localStorage.getItem(LAST_INCIDENT_SCOPE_KEY);
    if (saved && (INCIDENT_SCOPES as readonly string[]).includes(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors.
  }
  return "OTHER";
}

function sameStringArray(a: string[], b: string[]): boolean {
  const cleanA = a.map((s) => s.trim()).filter(Boolean);
  const cleanB = b.map((s) => s.trim()).filter(Boolean);
  return cleanA.length === cleanB.length && cleanA.every((v, i) => v === cleanB[i]);
}

function formatElapsedSince(iso: string | null): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0) return "0m";
  const totalMinutes = Math.floor(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

function intakeStateFromTicket(ticket: TicketDetail): TicketIntakeFormState {
  return {
    requestById: ticket.requestById,
    recordById: ticket.recordById,
    affectedAudience: ticket.affectedAudience,
    affectedAudienceOther: ticket.affectedAudienceOther,
    affectedReach: ticket.affectedReach,
    affectedEmotion: ticket.affectedEmotion,
    ...intakeUrlsFromTicket(ticket),
    issueNotes: ticket.issueNotes,
  };
}

export function TicketDetailClient({
  ticket,
  users,
  userId,
  userRole,
  requireMedia = false,
  mediaHint = "",
}: {
  ticket: TicketDetail;
  users: TicketUserOption[];
  userId: string;
  userRole: AppRole;
  requireMedia?: boolean;
  mediaHint?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const [infoMessage, setInfoMessage] = useState("");
  const [responseBody, setResponseBody] = useState(ticket.description);
  const [editTitle, setEditTitle] = useState(ticket.title);
  const [editDescription, setEditDescription] = useState(ticket.description);
  const [, setTick] = useState(0);
  const [ticketType, setTicketType] = useState<TicketType | "">(
    ticket.ticketType ?? "",
  );
  const suggestedSeverity = !ticket.severity
    ? suggestSeverityFromIntake(ticket)
    : "";
  const [severity, setSeverity] = useState(
    ticket.severity ?? suggestedSeverity,
  );
  const [severitySuggested, setSeveritySuggested] = useState(
    Boolean(!ticket.severity && suggestedSeverity),
  );
  const [analysisNotes, setAnalysisNotes] = useState(ticket.analysisNotes);
  const [userStories, setUserStories] = useState<string[]>([""]);
  const [functionalRequirements, setFunctionalRequirements] = useState("");
  const [storyPoints, setStoryPoints] = useState("");
  const [effortEstimateMinutes, setEffortEstimateMinutes] = useState("");
  const [reproductionSteps, setReproductionSteps] = useState("");
  const [expectedResult, setExpectedResult] = useState("");
  const [actualResult, setActualResult] = useState("");
  const [findings, setFindings] = useState("");
  const [incidentScope, setIncidentScope] = useState("OTHER");
  const [incidentScopeTouched, setIncidentScopeTouched] = useState(false);
  const [incidentMediaUrls, setIncidentMediaUrls] = useState<string[]>([""]);
  const [intake, setIntake] = useState<TicketIntakeFormState>(() =>
    intakeStateFromTicket(ticket),
  );
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const attachedMediaCount =
    ticket.screenshotUrls.filter((u) => u.trim()).length +
    ticket.wireframeUrls.filter((u) => u.trim()).length +
    ticket.videoUrls.filter((u) => u.trim()).length;
  const [mediaOpen, setMediaOpen] = useState(
    () => attachedMediaCount > 0 || ticket.issueNotes.trim().length > 0,
  );
  const currentMediaCount =
    intake.screenshotUrls.filter((u) => u.trim()).length +
    intake.wireframeUrls.filter((u) => u.trim()).length +
    intake.videoUrls.filter((u) => u.trim()).length;
  const [extraMediaOpen, setExtraMediaOpen] = useState(false);
  const hasDetailsEdits =
    editTitle !== ticket.title ||
    editDescription !== ticket.description ||
    intake.requestById !== ticket.requestById ||
    intake.recordById !== ticket.recordById ||
    intake.affectedAudience !== ticket.affectedAudience ||
    intake.affectedAudienceOther !== ticket.affectedAudienceOther ||
    intake.affectedReach !== ticket.affectedReach ||
    intake.affectedEmotion !== ticket.affectedEmotion ||
    intake.issueNotes !== ticket.issueNotes ||
    !sameStringArray(intake.screenshotUrls, ticket.screenshotUrls) ||
    !sameStringArray(intake.wireframeUrls, ticket.wireframeUrls) ||
    !sameStringArray(intake.videoUrls, ticket.videoUrls);

  const canTriage = canTriageTicket(userRole);
  const canRequest = canRequestTicketInfo(userRole);
  const canRespond = canRespondToTicketInfo(userId, ticket.openedById);
  const canCancel = canCancelTicket(
    userRole,
    userId,
    ticket.openedById,
    ticket.status,
  );
  const isClaimant = isTicketAcknowledgingClaimant(ticket, userId);
  const canForceRelease =
    ticket.status === "ACKNOWLEDGING" &&
    !isClaimant &&
    canReleaseAcknowledging(ticket, userId, userRole);
  const showStartAcknowledging =
    canBeginAcknowledging(userRole, ticket, userId) &&
    (ticket.status === "OPEN" || ticket.status === "NEEDS_INFO");
  const showAcknowledgingClaimant = isClaimant;
  const showAcknowledgingBanner =
    ticket.status === "ACKNOWLEDGING" && ticket.acknowledgingBy && !isClaimant;

  const showRequest =
    canRequest &&
    (ticket.status === "OPEN" ||
      ticket.status === "NEEDS_INFO" ||
      (ticket.status === "ACKNOWLEDGING" && isClaimant));
  const showTriage =
    canTriage &&
    (ticket.status === "ACKNOWLEDGED" ||
      ticket.status === "TRIAGED" ||
      showAcknowledgingClaimant);
  const showRespond = canRespond && ticket.status === "NEEDS_INFO";
  const intakeClosed =
    ticket.status === "SENT_TO_BACKLOG" || ticket.status === "CANCELLED";

  useEffect(() => {
    if (ticket.status !== "ACKNOWLEDGING" || !isClaimant) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, [ticket.status, isClaimant]);

  function onIncidentScopeChange(nextScope: string) {
    setIncidentScopeTouched(true);
    setIncidentScope(nextScope);
    try {
      window.localStorage.setItem(LAST_INCIDENT_SCOPE_KEY, nextScope);
    } catch {
      // Ignore storage errors.
    }
  }

  function appendInfoPreset(text: string) {
    setInfoMessage((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
  }

  async function postJson(
    url: string,
    body: unknown,
    successKey: string,
    fallback: string,
  ) {
    setPending(true);
    setError(null);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      setError(
        mapApiError(typeof data.error === "string" ? data.error : fallback, t),
      );
      return;
    }
    toast.success(t(successKey));
    router.refresh();
  }

  async function onRequestInfo(e: FormEvent) {
    e.preventDefault();
    await postJson(
      `/api/tickets/${ticket.id}/request-info`,
      { message: infoMessage },
      "toasts.ticketInfoRequested",
      t("errors.failedToRequestInfo"),
    );
    setInfoMessage("");
  }

  async function onBeginAcknowledging() {
    await postJson(
      `/api/tickets/${ticket.id}/begin-acknowledging`,
      {},
      "toasts.ticketAcknowledgingStarted",
      t("errors.failedToBeginAcknowledging"),
    );
    router.refresh();
  }

  async function patchAcknowledgingEdits(): Promise<boolean> {
    const res = await fetch(`/api/tickets/${ticket.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        description: editDescription,
        analysisNotes,
        ...ticketIntakePayloadFromState(intake),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.couldNotUpdateTicket"),
          t,
        ),
      );
      return false;
    }
    return true;
  }

  async function onReleaseAcknowledging() {
    await postJson(
      `/api/tickets/${ticket.id}/release-acknowledging`,
      {},
      "toasts.ticketAcknowledgingReleased",
      t("errors.failedToReleaseAcknowledging"),
    );
  }

  async function onTriage(e: FormEvent) {
    e.preventDefault();
    if (!ticketType) {
      setError(t("errors.chooseTicketType"));
      return;
    }
    if (!severity) {
      setError(t("errors.chooseWorkSeverity"));
      return;
    }
    if (showAcknowledgingClaimant && hasDetailsEdits) {
      setPending(true);
      setError(null);
      const ok = await patchAcknowledgingEdits();
      if (!ok) {
        setPending(false);
        return;
      }
    }
    await postJson(
      `/api/tickets/${ticket.id}/triage`,
      {
        ticketType,
        severity,
        analysisNotes,
        ...(ticketType === "REQUEST"
          ? {
              userStory: userStories
                .map((s) => s.trim())
                .filter(Boolean)
                .join("\n"),
              functionalRequirements,
              storyPoints: storyPoints ? Number(storyPoints) : undefined,
              effortEstimateHours: effortEstimateMinutes
                ? Number(effortEstimateMinutes) / 60
                : undefined,
            }
          : {
              reproductionSteps,
              expectedResult,
              actualResult,
              findings,
              scope: incidentScope,
              mediaUrls: incidentMediaUrls
                .map((u) => u.trim())
                .filter(Boolean),
            }),
      },
      "toasts.ticketTriaged",
      t("errors.failedToTriage"),
    );
  }

  async function onRespond(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await fetch(`/api/tickets/${ticket.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "OPEN", description: responseBody }),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.failedToRespondInfo"),
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.ticketInfoSent"));
    router.refresh();
  }

  async function onCancel() {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/tickets/${ticket.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    setCancelOpen(false);
    if (!res.ok) {
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.failedToCancelTicket"),
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.ticketCancelled"));
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <ProjectContextSync projectId={ticket.project.id} />
      <Breadcrumbs
        items={[
          { href: "/tickets", label: t("nav.tickets") },
          { label: ticket.title },
        ]}
      />
      <PageHeader
        eyebrow={ticket.project.key}
        title={ticket.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={ticket.status} kind="ticket" />
            {ticket.severity ? (
              <SeverityBadge severity={ticket.severity} />
            ) : null}
            {ticket.ticketType ? (
              <span className="text-[12px] text-[var(--muted)]">
                {ticketTypeLabel(ticket.ticketType, t)}
              </span>
            ) : null}
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {showStartAcknowledging ? (
              <Button
                type="button"
                disabled={pending}
                onClick={onBeginAcknowledging}
              >
                {pending ? t("common.saving") : t("tickets.startAcknowledging")}
              </Button>
            ) : null}
            {canCancel ? (
              <Button
                type="button"
                variant="danger"
                onClick={() => setCancelOpen(true)}
                disabled={pending}
              >
                {t("tickets.cancelTicket")}
              </Button>
            ) : null}
          </div>
        }
      />

      <DetailLayout
        sidebar={
          <DetailCard title={t("common.details")}>
            <DetailRow label={t("tickets.colStatus")}>
              <StatusBadge status={ticket.status} kind="ticket" />
            </DetailRow>
            <DetailRow label={t("tickets.project")}>
              <HoverPrefetchLink
                href={`/projects/${ticket.project.id}`}
                className="font-medium text-[var(--primary)] hover:underline"
              >
                {ticket.project.key} · {ticket.project.name}
              </HoverPrefetchLink>
            </DetailRow>
            {ticket.ticketType ? (
              <DetailRow label={t("tickets.ticketType")}>
                {ticketTypeLabel(ticket.ticketType, t)}
              </DetailRow>
            ) : null}
            {ticket.severity ? (
              <DetailRow label={t("tickets.severity")}>
                <SeverityBadge severity={ticket.severity} />
              </DetailRow>
            ) : null}
            <DetailRow label={t("tickets.openedBy")}>
              {ticket.openedBy.name}
            </DetailRow>
            {ticket.acknowledgedBy ? (
              <DetailRow label={t("tickets.acknowledgedBy")}>
                {ticket.acknowledgedBy.name}
              </DetailRow>
            ) : null}
            {ticket.acknowledgementEffort != null ? (
              <DetailRow label={t("tickets.acknowledgementEffort")}>
                {t("tickets.effortMinutes", {
                  minutes: ticket.acknowledgementEffort,
                })}
              </DetailRow>
            ) : null}
            {ticket.backlogItem ? (
              <DetailRow label={t("tickets.backlogCodeCol")}>
                <HoverPrefetchLink
                  href={`/backlog/${ticket.backlogItem.id}`}
                  className="font-mono text-[12px] font-medium text-[var(--primary)] hover:underline"
                >
                  {ticket.backlogItem.code}
                </HoverPrefetchLink>
              </DetailRow>
            ) : null}
          </DetailCard>
        }
        main={
          <>
      {intakeClosed ? (
        <section className="max-w-3xl rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[13px]">
          <h2 className="font-semibold text-[var(--ink)]">
            {t("tickets.intakeClosedTitle")}
          </h2>
          <p className="mt-1 text-[var(--muted)]">
            {t("tickets.intakeClosedDescription")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <HoverPrefetchLink
              href="/tickets/new"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("tickets.newTicket")}
            </HoverPrefetchLink>
            <HoverPrefetchLink
              href="/tickets?status=OPEN,NEEDS_INFO,ACKNOWLEDGING"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              {t("tickets.filterInbox")}
            </HoverPrefetchLink>
          </div>
        </section>
      ) : null}

      {showAcknowledgingBanner ? (
        <section className="flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[13px] text-[var(--muted)]">
          <span>
            {t("tickets.acknowledgingInProgress", {
              name: ticket.acknowledgingBy?.name ?? "",
            })}
          </span>
          {canForceRelease ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={onReleaseAcknowledging}
            >
              {t("tickets.forceReleaseAcknowledging")}
            </Button>
          ) : null}
        </section>
      ) : null}

      <ol
        aria-label="Ticket workflow progress"
        className="flex max-w-3xl flex-wrap items-center gap-2 text-[12px]"
      >
        {(
          [
            { key: "OPEN", label: t("tickets.stepOpen") },
            { key: "ACKNOWLEDGING", label: t("tickets.stepAcknowledging") },
            { key: "ACKNOWLEDGED", label: t("tickets.stepAcknowledged") },
            { key: "SENT_TO_BACKLOG", label: t("tickets.stepTriaged") },
          ] as const
        ).map((step, idx, arr) => {
          const order = [
            "OPEN",
            "NEEDS_INFO",
            "ACKNOWLEDGING",
            "ACKNOWLEDGED",
            "TRIAGED",
            "SENT_TO_BACKLOG",
          ];
          const currentIdx = order.indexOf(ticket.status);
          const stepIdx = order.indexOf(step.key);
          const isCurrent =
            ticket.status === step.key ||
            (step.key === "OPEN" && ticket.status === "NEEDS_INFO") ||
            (step.key === "ACKNOWLEDGED" && ticket.status === "TRIAGED");
          const isDone =
            ticket.status !== "CANCELLED" &&
            currentIdx > stepIdx &&
            !isCurrent;
          return (
            <li key={step.key} className="flex items-center gap-2">
              <span
                className={cn(
                  "rounded-[var(--radius-chip)] border px-2 py-0.5",
                  isCurrent
                    ? "border-[var(--primary)] bg-[var(--primary-soft)] font-medium text-[var(--primary)]"
                    : isDone
                      ? "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
                      : "border-[var(--border)] text-[var(--muted)]",
                )}
              >
                {idx + 1}. {step.label}
              </span>
              {idx < arr.length - 1 ? (
                <span aria-hidden className="text-[var(--muted)]">
                  →
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>

      {error ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex max-w-3xl items-start gap-2 rounded-[var(--radius-panel)] border border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_8%,var(--panel))] px-3.5 py-2.5 text-[13px] text-[var(--danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {showAcknowledgingClaimant ? (
        <div className="max-w-3xl space-y-5">
          <section
            aria-label={t("tickets.acknowledgingSectionTitle")}
            className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_6%,var(--panel))] px-4 py-3"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-[var(--ink)]">
                  {t("tickets.acknowledgingSectionTitle")}
                </span>
                <span className="inline-flex items-center gap-1 rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--panel)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink)]">
                  <Clock className="h-3 w-3 text-[var(--primary)]" aria-hidden="true" />
                  {t("tickets.acknowledgingElapsed")}:{" "}
                  {formatElapsedSince(ticket.acknowledgingStartedAt)}
                </span>
              </div>
              <p className="text-[12px] text-[var(--muted)]">
                {t("tickets.acknowledgingEffortAuto")}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={onReleaseAcknowledging}
            >
              {t("tickets.releaseAcknowledging")}
            </Button>
          </section>

          <section className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                    {t("tickets.acknowledgingStepLabel", { step: "1" })}
                  </span>
                  <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                    {t("tickets.acknowledgingReviewTitle")}
                  </h2>
                  {hasDetailsEdits ? (
                    <span className="rounded-[var(--radius-chip)] border border-[var(--primary)] bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--primary)]">
                      {t("tickets.editedUnsavedBadge")}
                    </span>
                  ) : null}
                </div>
                <p className="text-[12px] text-[var(--muted)]">
                  {t("tickets.acknowledgingReviewHint")}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditDetailsOpen((open) => !open)}
              >
                <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                {editDetailsOpen
                  ? t("tickets.doneEditingDetails")
                  : t("tickets.editDetails")}
              </Button>
            </div>

            {editDetailsOpen ? (
              <form onSubmit={(e) => e.preventDefault()} className="space-y-5 p-5">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--ink)]">
                    <FileText
                      className="h-3.5 w-3.5 text-[var(--primary)]"
                      aria-hidden="true"
                    />
                    <span>{t("tickets.fieldDescription")}</span>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editTitle" required>
                      {t("tickets.fieldTitle")}
                    </Label>
                    <Input
                      id="editTitle"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      required
                      minLength={3}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editDescription" required>
                      {t("tickets.fieldDescription")}
                    </Label>
                    <Textarea
                      id="editDescription"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      rows={5}
                      required
                      minLength={10}
                    />
                  </div>
                </div>

                <div className="space-y-4 border-t border-[var(--border)] pt-5">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--ink)]">
                    <Users
                      className="h-3.5 w-3.5 text-[var(--primary)]"
                      aria-hidden="true"
                    />
                    <span>{t("tickets.intake.sectionTitle")}</span>
                  </div>
                  <TicketIntakeUserPickers
                    users={users}
                    idPrefix="claim-"
                    requestById={intake.requestById}
                    recordById={intake.recordById}
                    onRequestByIdChange={(id) =>
                      setIntake((prev) => ({ ...prev, requestById: id }))
                    }
                    onRecordByIdChange={(id) =>
                      setIntake((prev) => ({ ...prev, recordById: id }))
                    }
                  />
                  <TicketIntakeImpactFields
                    idPrefix="claim-"
                    state={intake}
                    onChange={(patch) =>
                      setIntake((prev) => ({ ...prev, ...patch }))
                    }
                  />
                </div>

                <div className="border-t border-[var(--border)] pt-4">
                  <button
                    type="button"
                    onClick={() => setMediaOpen((open) => !open)}
                    aria-expanded={mediaOpen}
                    className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-control)] py-1 text-left text-[12px] font-semibold text-[var(--ink)] transition-colors hover:text-[var(--primary)]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ImageIcon
                        className="h-3.5 w-3.5 text-[var(--primary)]"
                        aria-hidden="true"
                      />
                      <span>{t("tickets.acknowledgingMediaToggle")}</span>
                      {currentMediaCount > 0 ? (
                        <span className="rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-normal text-[var(--muted)]">
                          {t("tickets.acknowledgingMediaCount", {
                            count: currentMediaCount,
                          })}
                        </span>
                      ) : null}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 text-[var(--muted)] transition-transform duration-150",
                        mediaOpen && "rotate-180",
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  {mediaOpen ? (
                    <div className="space-y-4 pt-4">
                      <TicketIntakeMediaFields
                        idPrefix="claim-"
                        state={intake}
                        onChange={(patch) =>
                          setIntake((prev) => ({ ...prev, ...patch }))
                        }
                      />
                    </div>
                  ) : null}
                </div>
              </form>
            ) : (
              <div className="space-y-4 p-5">
                <div className="space-y-1.5">
                  <h3 className="text-[12px] font-semibold text-[var(--ink)]">
                    {t("tickets.fieldDescription")}
                  </h3>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
                    {editDescription}
                  </p>
                </div>
                <div className="border-t border-[var(--border)] pt-4">
                  <TicketIntakeReadonly
                    ticket={{
                      ...ticket,
                      screenshotUrls: intake.screenshotUrls,
                      wireframeUrls: intake.wireframeUrls,
                      videoUrls: intake.videoUrls,
                      issueNotes: intake.issueNotes,
                      affectedAudience:
                        intake.affectedAudience || ticket.affectedAudience,
                      affectedAudienceOther: intake.affectedAudienceOther,
                      affectedReach:
                        intake.affectedReach || ticket.affectedReach,
                      affectedEmotion:
                        intake.affectedEmotion || ticket.affectedEmotion,
                    }}
                  />
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="max-w-3xl space-y-2">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("tickets.fieldDescription")}
          </h2>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)] [overflow-wrap:anywhere]">
            {ticket.description}
          </p>
          <h3 className="pt-4 text-[13px] font-semibold text-[var(--ink)]">
            {t("tickets.intake.sectionTitle")}
          </h3>
          <TicketIntakeReadonly ticket={ticket} />
          <dl className="grid gap-2 pt-4 text-[12px] text-[var(--muted)] sm:grid-cols-2">
            <div>
              <dt>{t("tickets.openedBy")}</dt>
              <dd className="text-[var(--ink)]">{ticket.openedBy.name}</dd>
            </div>
            <div>
              <dt>{t("tickets.project")}</dt>
              <dd className="text-[var(--ink)]">
                {ticket.project.key} · {ticket.project.name}
              </dd>
            </div>
            {ticket.acknowledgedBy ? (
              <div>
                <dt>{t("tickets.acknowledgedBy")}</dt>
                <dd className="text-[var(--ink)]">
                  {ticket.acknowledgedBy.name}
                </dd>
              </div>
            ) : null}
            {ticket.acknowledgementEffort != null ? (
              <div>
                <dt>{t("tickets.acknowledgementEffort")}</dt>
                <dd className="text-[var(--ink)]">
                  {t("tickets.effortMinutes", {
                    minutes: ticket.acknowledgementEffort,
                  })}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>
      )}

      {ticket.status === "NEEDS_INFO" && ticket.infoRequestNote ? (
        <section className="max-w-3xl rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-3 py-3">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("tickets.infoRequest")}
          </h2>
          <p className="mt-1 whitespace-pre-wrap text-[13px] text-[var(--ink)] [overflow-wrap:anywhere]">
            {ticket.infoRequestNote}
          </p>
        </section>
      ) : null}

      {ticket.analysisNotes ? (
        <section className="max-w-3xl">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("tickets.analysisNotes")}
          </h2>
          <p className="mt-1 whitespace-pre-wrap text-[13px] text-[var(--ink)] [overflow-wrap:anywhere]">
            {ticket.analysisNotes}
          </p>
        </section>
      ) : null}

      {ticket.backlogItem ? (
        <p className="text-[13px] text-[var(--muted)]">
          {t("tickets.sentToBacklog", {
            kind:
              ticket.backlogItem.kind === "PBI"
                ? t("tickets.backlogKindPbi")
                : t("tickets.backlogKindBug"),
            code: "",
          }).trim()}{" "}
          <HoverPrefetchLink
            href={`/backlog/${ticket.backlogItem.id}`}
            className="text-[var(--ink)] hover:underline"
          >
            {ticket.backlogItem.code}
          </HoverPrefetchLink>
        </p>
      ) : null}

      {showRespond ? (
        <form
          onSubmit={onRespond}
          className={formCardClassName("max-w-3xl")}
        >
          <FormCardHeader
            icon={<FileText className="h-3.5 w-3.5" />}
            title={t("tickets.respondInfo")}
            description={t("tickets.respondInfoHint")}
          />
          <FormCardBody>
            <div className="space-y-1.5">
              <Label htmlFor="response" required>
                {t("tickets.fieldDescription")}
              </Label>
              <Textarea
                id="response"
                value={responseBody}
                onChange={(e) => setResponseBody(e.target.value)}
                rows={6}
                required
                minLength={10}
                placeholder={t("tickets.respondPlaceholder")}
              />
            </div>
          </FormCardBody>
          <FormCardFooter>
            <Button type="submit" disabled={pending}>
              {pending ? t("common.saving") : t("tickets.respondInfo")}
            </Button>
          </FormCardFooter>
        </form>
      ) : null}

      {showTriage ? (
        <form
          onSubmit={onTriage}
          className="max-w-3xl overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)]"
        >
          <div className="border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
            <div className="flex items-center gap-2">
              {showAcknowledgingClaimant ? (
                <span className="inline-flex items-center rounded-[var(--radius-chip)] bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                  {t("tickets.acknowledgingStepLabel", { step: "2" })}
                </span>
              ) : (
                <Layers
                  className="h-3.5 w-3.5 text-[var(--primary)]"
                  aria-hidden="true"
                />
              )}
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("tickets.triageSectionTitle")}
              </h2>
            </div>
            <p className="mt-0.5 text-[12px] text-[var(--muted)]">
              {t("tickets.triageSectionHint")}
            </p>
          </div>

          <div className="space-y-5 p-5">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-[var(--ink)]">
                {t("tickets.ticketType")}
              </legend>
              <p className="text-xs text-[var(--muted)]">
                {t("tickets.ticketTypeHint")}
              </p>
              <ChoiceTileGroup
                value={ticketType}
                onValueChange={(value) => {
                  const next = value as TicketType;
                  setTicketType(next);
                  if (next === "INCIDENT" && !incidentScopeTouched) {
                    const saved = readLastIncidentScope();
                    if (saved !== "OTHER") setIncidentScope(saved);
                  }
                }}
                aria-label={t("tickets.ticketType")}
              >
                <ChoiceTile
                  value="INCIDENT"
                  title={t("ticketType.INCIDENT_label")}
                  description={t("ticketType.INCIDENT_description")}
                />
                <ChoiceTile
                  value="REQUEST"
                  title={t("ticketType.REQUEST_label")}
                  description={t("ticketType.REQUEST_description")}
                />
              </ChoiceTileGroup>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-[var(--ink)]">
                {t("tickets.severity")}
              </legend>
              {severitySuggested ? (
                <p className="text-xs text-[var(--muted)]">
                  {t("tickets.severitySuggestedHint")}
                </p>
              ) : null}
              <ChoiceTileGroup
                value={severity}
                onValueChange={(value) => {
                  setSeverity(value as WorkSeverity);
                  setSeveritySuggested(false);
                }}
                aria-label={t("tickets.severity")}
                className="lg:grid-cols-5"
              >
                {WORK_SEVERITY_VALUES.map((value) => (
                  <ChoiceTile
                    key={value}
                    value={value}
                    title={t(`severity.${value}_label`)}
                    description={t(`severity.${value}_description`)}
                  />
                ))}
              </ChoiceTileGroup>
            </fieldset>

            <div className="space-y-1.5">
              <Label htmlFor="analysisNotes">
                {t("tickets.analysisNotes")}
              </Label>
              <Textarea
                id="analysisNotes"
                value={analysisNotes}
                onChange={(e) => setAnalysisNotes(e.target.value)}
                rows={3}
                placeholder={t("tickets.analysisPlaceholder")}
              />
            </div>

            {ticketType === "REQUEST" ? (
              <div className="space-y-4 border-t border-[var(--border)] pt-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="userStory-0">{t("tickets.userStory")}</Label>
                    <div className="flex items-center gap-1.5">
                      {!userStories[0]?.trim() && editDescription.trim() ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[12px] text-[var(--muted)] hover:text-[var(--ink)]"
                          onClick={() =>
                            setUserStories((prev) => [
                              editDescription.trim(),
                              ...prev.slice(1),
                            ])
                          }
                        >
                          <Copy className="mr-1 h-3 w-3" aria-hidden="true" />
                          {t("tickets.copyFromDescription")}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-7 px-2.5 text-[12px]"
                        onClick={() =>
                          setUserStories((prev) => [...prev, ""])
                        }
                      >
                        <Plus className="mr-1 h-3 w-3" aria-hidden="true" />
                        {t("tickets.addUserStory")}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {userStories.map((story, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <Textarea
                          id={`userStory-${idx}`}
                          value={story}
                          onChange={(e) =>
                            setUserStories((prev) =>
                              prev.map((item, i) =>
                                i === idx ? e.target.value : item,
                              ),
                            )
                          }
                          rows={2}
                          placeholder={t("tickets.userStoryPlaceholder")}
                        />
                        {userStories.length > 1 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={t("tickets.removeUserStory")}
                            className="mt-0.5 h-8 w-8 shrink-0 p-0 text-[var(--muted)] hover:text-[var(--danger)]"
                            onClick={() =>
                              setUserStories((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="functionalRequirements">
                    {t("tickets.functionalRequirements")}
                  </Label>
                  <Textarea
                    id="functionalRequirements"
                    value={functionalRequirements}
                    onChange={(e) => setFunctionalRequirements(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="storyPoints">
                      {t("tickets.storyPoints")}
                    </Label>
                    <Input
                      id="storyPoints"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={55}
                      step={1}
                      list="storyPointSuggestions"
                      value={storyPoints}
                      onChange={(e) => setStoryPoints(e.target.value)}
                      placeholder="1–55"
                    />
                    <datalist id="storyPointSuggestions">
                      {STORY_POINT_VALUES.map((pts) => (
                        <option key={pts} value={pts} />
                      ))}
                    </datalist>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="effortEstimate">
                      {t("tickets.effortEstimate")}
                    </Label>
                    <Input
                      id="effortEstimate"
                      type="number"
                      min={1}
                      max={10080}
                      step={1}
                      value={effortEstimateMinutes}
                      onChange={(e) => setEffortEstimateMinutes(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {ticketType === "INCIDENT" ? (
              <div className="space-y-4 border-t border-[var(--border)] pt-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="reproductionSteps">
                      {t("tickets.reproductionSteps")}
                    </Label>
                    {!reproductionSteps.trim() && editDescription.trim() ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[12px] text-[var(--muted)] hover:text-[var(--ink)]"
                        onClick={() =>
                          setReproductionSteps(editDescription.trim())
                        }
                      >
                        <Copy className="mr-1 h-3 w-3" aria-hidden="true" />
                        {t("tickets.copyFromDescription")}
                      </Button>
                    ) : null}
                  </div>
                  <Textarea
                    id="reproductionSteps"
                    value={reproductionSteps}
                    onChange={(e) => setReproductionSteps(e.target.value)}
                    rows={3}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="expectedResult">
                    {t("tickets.expectedResult")}
                  </Label>
                  <Textarea
                    id="expectedResult"
                    value={expectedResult}
                    onChange={(e) => setExpectedResult(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="actualResult">
                    {t("tickets.actualResult")}
                  </Label>
                  <Textarea
                    id="actualResult"
                    value={actualResult}
                    onChange={(e) => setActualResult(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="findings">{t("tickets.findings")}</Label>
                  <Textarea
                    id="findings"
                    value={findings}
                    onChange={(e) => setFindings(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="incidentScope">{t("issues.colScope")}</Label>
                  <Select
                    value={incidentScope}
                    onValueChange={onIncidentScopeChange}
                  >
                    <SelectTrigger id="incidentScope">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INCIDENT_SCOPES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {t(`scope.${s}_label`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {currentMediaCount > 0 ? (
                  <div className="space-y-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                        <ImageIcon
                          className="h-3.5 w-3.5 text-[var(--primary)]"
                          aria-hidden="true"
                        />
                        {t("tickets.intakeMediaCarriedOver", {
                          count: currentMediaCount,
                        })}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[12px]"
                        onClick={() => setExtraMediaOpen((open) => !open)}
                      >
                        <Plus className="mr-1 h-3 w-3" aria-hidden="true" />
                        {t("tickets.addMoreMediaLinks")}
                      </Button>
                    </div>
                    {extraMediaOpen ? (
                      <div className="pt-2">
                        <MediaUrlsField
                          label={t("tickets.additionalMediaLinks")}
                          urls={incidentMediaUrls}
                          onChange={setIncidentMediaUrls}
                          required={false}
                          hint={mediaHint || undefined}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <MediaUrlsField
                    urls={incidentMediaUrls}
                    onChange={setIncidentMediaUrls}
                    required={requireMedia}
                    hint={mediaHint || undefined}
                  />
                )}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3">
            <p className="text-[12px] text-[var(--muted)]">
              {showAcknowledgingClaimant
                ? t("tickets.acknowledgingEffortAuto")
                : t("tickets.ticketTypeHint")}
            </p>
            <Button type="submit" disabled={pending}>
              {pending ? t("common.saving") : t("tickets.triage")}
            </Button>
          </div>
        </form>
      ) : null}

      {showRequest ? (
        <form
          onSubmit={onRequestInfo}
          className="max-w-3xl space-y-3 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5"
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <HelpCircle
                className="h-4 w-4 text-[var(--muted)]"
                aria-hidden="true"
              />
              <Label htmlFor="infoMessage" required className="text-[13px] font-semibold">
                {t("tickets.requestInfo")}
              </Label>
            </div>
            <p className="text-[12px] text-[var(--muted)]">
              {t("tickets.requestInfoHint")}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                t("tickets.infoPresetScreenshot"),
                t("tickets.infoPresetSteps"),
                t("tickets.infoPresetContext"),
              ] as const
            ).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => appendInfoPreset(preset)}
                className="rounded-[var(--radius-chip)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--ink)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
              >
                + {preset}
              </button>
            ))}
          </div>
          <Textarea
            id="infoMessage"
            value={infoMessage}
            onChange={(e) => setInfoMessage(e.target.value)}
            rows={3}
            required
            placeholder={t("tickets.infoRequestPlaceholder")}
          />
          <div>
            <Button type="submit" variant="secondary" disabled={pending}>
              {pending ? t("common.saving") : t("tickets.requestInfo")}
            </Button>
          </div>
        </form>
      ) : null}
          </>
        }
      />

      <ConfirmDialog
        open={cancelOpen}
        title={t("tickets.cancelConfirmTitle")}
        description={t("tickets.cancelConfirmBody")}
        confirmLabel={t("tickets.cancelTicket")}
        cancelLabel={t("common.discard")}
        danger
        pending={pending}
        onOpenChange={setCancelOpen}
        onConfirm={onCancel}
      />
    </div>
  );
}
