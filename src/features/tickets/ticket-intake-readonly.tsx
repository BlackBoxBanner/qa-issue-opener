"use client";

import { useT } from "@/i18n/locale-provider";
import type { TicketDetail } from "./ticket-types";

function UrlLink({ href }: { href: string }) {
  if (!href.trim()) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-all text-[var(--ink)] underline [overflow-wrap:anywhere]"
    >
      {href}
    </a>
  );
}

function UrlList({ urls }: { urls: string[] }) {
  const cleaned = urls.filter((url) => url.trim().length > 0);
  if (cleaned.length === 0) return null;
  return (
    <ul className="min-w-0 list-inside list-disc space-y-1">
      {cleaned.map((url) => (
        <li key={url} className="min-w-0">
          <UrlLink href={url} />
        </li>
      ))}
    </ul>
  );
}

function IntakeUrlBlock({ label, urls }: { label: string; urls: string[] }) {
  if (urls.every((url) => !url.trim())) return null;
  return (
    <div className="min-w-0 sm:col-span-2">
      <dt className="text-[var(--muted)]">{label}</dt>
      <dd className="min-w-0">
        <UrlList urls={urls} />
      </dd>
    </div>
  );
}

export function TicketIntakeReadonly({ ticket }: { ticket: TicketDetail }) {
  const t = useT();
  return (
    <dl className="grid gap-3 text-[12px] sm:grid-cols-2">
      <div>
        <dt className="text-[var(--muted)]">{t("tickets.intake.requestBy")}</dt>
        <dd className="text-[var(--ink)]">{ticket.requestBy.name}</dd>
      </div>
      <div>
        <dt className="text-[var(--muted)]">{t("tickets.intake.recordBy")}</dt>
        <dd className="text-[var(--ink)]">{ticket.recordBy.name}</dd>
      </div>
      <div>
        <dt className="text-[var(--muted)]">
          {t("tickets.intake.affectedAudience")}
        </dt>
        <dd className="text-[var(--ink)]">
          {t(`tickets.affectedAudience.${ticket.affectedAudience}_label`)}
          {ticket.affectedAudience === "OTHER" && ticket.affectedAudienceOther
            ? ` — ${ticket.affectedAudienceOther}`
            : null}
        </dd>
      </div>
      <div>
        <dt className="text-[var(--muted)]">
          {t("tickets.intake.affectedReach")}
        </dt>
        <dd className="text-[var(--ink)]">
          {t(`tickets.affectedReach.${ticket.affectedReach}_label`)}
        </dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="text-[var(--muted)]">
          {t("tickets.intake.affectedEmotion")}
        </dt>
        <dd className="text-[var(--ink)]">
          {t(`tickets.affectedEmotion.${ticket.affectedEmotion}_label`)}
        </dd>
      </div>
      <IntakeUrlBlock
        label={t("tickets.intake.screenshotUrl")}
        urls={ticket.screenshotUrls}
      />
      <IntakeUrlBlock
        label={t("tickets.intake.wireframeUrl")}
        urls={ticket.wireframeUrls}
      />
      <IntakeUrlBlock
        label={t("tickets.intake.videoUrl")}
        urls={ticket.videoUrls}
      />
      {ticket.issueNotes ? (
        <div className="min-w-0 sm:col-span-2">
          <dt className="text-[var(--muted)]">
            {t("tickets.intake.issueNotes")}
          </dt>
          <dd className="whitespace-pre-wrap text-[var(--ink)] [overflow-wrap:anywhere]">
            {ticket.issueNotes}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}
