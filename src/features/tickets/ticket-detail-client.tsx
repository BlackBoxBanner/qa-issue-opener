"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
import { WORK_SEVERITY_VALUES } from "@/lib/severity";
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

const STORY_POINTS = [1, 2, 3, 5, 8, 13] as const;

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
  const [severity, setSeverity] = useState(ticket.severity ?? "");
  const [analysisNotes, setAnalysisNotes] = useState(ticket.analysisNotes);
  const [userStory, setUserStory] = useState("");
  const [functionalRequirements, setFunctionalRequirements] = useState("");
  const [storyPoints, setStoryPoints] = useState("");
  const [effortEstimateHours, setEffortEstimateHours] = useState("");
  const [reproductionSteps, setReproductionSteps] = useState("");
  const [expectedResult, setExpectedResult] = useState("");
  const [actualResult, setActualResult] = useState("");
  const [findings, setFindings] = useState("");
  const [incidentScope, setIncidentScope] = useState("OTHER");
  const [incidentMediaUrls, setIncidentMediaUrls] = useState<string[]>([""]);
  const [intake, setIntake] = useState<TicketIntakeFormState>(() =>
    intakeStateFromTicket(ticket),
  );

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

  async function onSaveAcknowledgingEdits(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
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
    setPending(false);
    if (!res.ok) {
      setError(
        mapApiError(
          typeof data.error === "string"
            ? data.error
            : t("errors.couldNotUpdateTicket"),
          t,
        ),
      );
      return;
    }
    toast.success(t("toasts.ticketUpdated"));
    router.refresh();
  }

  async function onReleaseAcknowledging() {
    await postJson(
      `/api/tickets/${ticket.id}/release-acknowledging`,
      {},
      "toasts.ticketAcknowledgingReleased",
      t("errors.failedToReleaseAcknowledging"),
    );
  }

  async function onMarkAcknowledged() {
    await postJson(
      `/api/tickets/${ticket.id}/acknowledge`,
      {},
      "toasts.ticketAcknowledged",
      t("errors.failedToAcknowledge"),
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
    if (showAcknowledgingClaimant) {
      setPending(true);
      setError(null);
      const patchRes = await fetch(`/api/tickets/${ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          analysisNotes,
          ...ticketIntakePayloadFromState(intake),
        }),
      });
      if (!patchRes.ok) {
        const patchData = await patchRes.json().catch(() => ({}));
        setPending(false);
        setError(
          mapApiError(
            typeof patchData.error === "string"
              ? patchData.error
              : t("errors.couldNotUpdateTicket"),
            t,
          ),
        );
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
              userStory,
              functionalRequirements,
              storyPoints: storyPoints ? Number(storyPoints) : undefined,
              effortEstimateHours: effortEstimateHours
                ? Number(effortEstimateHours)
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
            {ticket.acknowledgementEffortHours != null ? (
              <DetailRow label={t("tickets.acknowledgementEffort")}>
                {ticket.acknowledgementEffortHours}{" "}
                {t("tickets.effortHours").toLowerCase()}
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

      {showAcknowledgingClaimant ? (
        <form
          onSubmit={onSaveAcknowledgingEdits}
          className="max-w-3xl space-y-4"
        >
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("tickets.acknowledgingSectionTitle")}
          </h2>
          <p className="text-[12px] text-[var(--muted)]">
            {t("tickets.acknowledgingEffortAuto")}
          </p>
          <p className="text-[12px] text-[var(--ink)]">
            {t("tickets.acknowledgingElapsed")}:{" "}
            {formatElapsedSince(ticket.acknowledgingStartedAt)}
          </p>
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
              rows={8}
              required
              minLength={10}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="claimAnalysis">{t("tickets.analysisNotes")}</Label>
            <Textarea
              id="claimAnalysis"
              value={analysisNotes}
              onChange={(e) => setAnalysisNotes(e.target.value)}
              rows={3}
              placeholder={t("tickets.analysisPlaceholder")}
            />
          </div>
          <h3 className="pt-2 text-[12px] font-semibold text-[var(--ink)]">
            {t("tickets.intake.sectionTitle")}
          </h3>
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
            onChange={(patch) => setIntake((prev) => ({ ...prev, ...patch }))}
          />
          <TicketIntakeMediaFields
            idPrefix="claim-"
            state={intake}
            onChange={(patch) => setIntake((prev) => ({ ...prev, ...patch }))}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {pending
                ? t("common.saving")
                : t("tickets.saveAcknowledgingEdits")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={onMarkAcknowledged}
            >
              {t("tickets.markAcknowledged")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={onReleaseAcknowledging}
            >
              {t("tickets.releaseAcknowledging")}
            </Button>
          </div>
        </form>
      ) : (
        <section className="max-w-3xl space-y-2">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("tickets.fieldDescription")}
          </h2>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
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
            {ticket.acknowledgementEffortHours != null ? (
              <div>
                <dt>{t("tickets.acknowledgementEffort")}</dt>
                <dd className="text-[var(--ink)]">
                  {ticket.acknowledgementEffortHours}{" "}
                  {t("tickets.effortHours").toLowerCase()}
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
          <p className="mt-1 whitespace-pre-wrap text-[13px] text-[var(--ink)]">
            {ticket.infoRequestNote}
          </p>
        </section>
      ) : null}

      {ticket.analysisNotes ? (
        <section className="max-w-3xl">
          <h2 className="text-[13px] font-semibold text-[var(--ink)]">
            {t("tickets.analysisNotes")}
          </h2>
          <p className="mt-1 whitespace-pre-wrap text-[13px] text-[var(--ink)]">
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
        <form onSubmit={onRespond} className="max-w-3xl space-y-3">
          <Label htmlFor="response" required>
            {t("tickets.respondInfo")}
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
          <Button type="submit" disabled={pending}>
            {pending ? t("common.saving") : t("tickets.respondInfo")}
          </Button>
        </form>
      ) : null}

      {showRequest ? (
        <form onSubmit={onRequestInfo} className="max-w-3xl space-y-3">
          <Label htmlFor="infoMessage" required>
            {t("tickets.requestInfo")}
          </Label>
          <Textarea
            id="infoMessage"
            value={infoMessage}
            onChange={(e) => setInfoMessage(e.target.value)}
            rows={3}
            required
            placeholder={t("tickets.infoRequestPlaceholder")}
          />
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? t("common.saving") : t("tickets.requestInfo")}
          </Button>
        </form>
      ) : null}

      {showTriage ? (
        <form onSubmit={onTriage} className="max-w-3xl space-y-5">
          {showAcknowledgingClaimant ? (
            <h2 className="text-[13px] font-semibold text-[var(--ink)]">
              {t("tickets.triageSectionTitle")}
            </h2>
          ) : null}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[var(--ink)]">
              {t("tickets.ticketType")}
            </legend>
            <p className="text-xs text-[var(--muted)]">
              {t("tickets.ticketTypeHint")}
            </p>
            <ChoiceTileGroup
              value={ticketType}
              onValueChange={(value) => setTicketType(value as TicketType)}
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
            <ChoiceTileGroup
              value={severity}
              onValueChange={setSeverity}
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

          {!showAcknowledgingClaimant ? (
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
          ) : null}

          {ticketType === "REQUEST" ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="userStory">{t("tickets.userStory")}</Label>
                <Textarea
                  id="userStory"
                  value={userStory}
                  onChange={(e) => setUserStory(e.target.value)}
                  rows={3}
                />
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
                  <Select
                    value={storyPoints || "__none__"}
                    onValueChange={(value) =>
                      setStoryPoints(value === "__none__" ? "" : value)
                    }
                  >
                    <SelectTrigger id="storyPoints">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">
                        {t("tickets.noStoryPoints")}
                      </SelectItem>
                      {STORY_POINTS.map((points) => (
                        <SelectItem key={points} value={String(points)}>
                          {points}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="effortEstimate">
                    {t("tickets.effortEstimate")}
                  </Label>
                  <Input
                    id="effortEstimate"
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={effortEstimateHours}
                    onChange={(e) => setEffortEstimateHours(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {ticketType === "INCIDENT" ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reproductionSteps">
                  {t("tickets.reproductionSteps")}
                </Label>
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
                <Select value={incidentScope} onValueChange={setIncidentScope}>
                  <SelectTrigger id="incidentScope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      ["BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"] as const
                    ).map((s) => (
                      <SelectItem key={s} value={s}>
                        {t(`scope.${s}_label`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <MediaUrlsField
                urls={incidentMediaUrls}
                onChange={setIncidentMediaUrls}
                required={requireMedia}
                hint={mediaHint || undefined}
              />
            </div>
          ) : null}

          <Button type="submit" disabled={pending}>
            {pending ? t("common.saving") : t("tickets.triage")}
          </Button>
        </form>
      ) : null}

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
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
