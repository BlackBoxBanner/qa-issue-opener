"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ImageIcon, Layers, Sparkles, Users } from "lucide-react";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { useT } from "@/i18n/locale-provider";
import { mapApiError } from "@/i18n/labels";
import type { TicketUserOption } from "@/lib/services/ticket-users";
import {
  TicketIntakeImpactFields,
  TicketIntakeMediaFields,
  TicketIntakeUserPickers,
  ticketIntakePayloadFromState,
  validateIntakeClient,
  type TicketIntakeFormState,
} from "./ticket-intake-fields";

export function NewTicketForm({
  projects,
  defaultProjectId,
  users,
  currentUserId,
}: {
  projects: Array<{ id: string; key: string; name: string }>;
  defaultProjectId: string;
  users: TicketUserOption[];
  currentUserId: string;
}) {
  const t = useT();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [intake, setIntake] = useState<TicketIntakeFormState>({
    requestById: currentUserId,
    recordById: currentUserId,
    affectedAudience: "",
    affectedAudienceOther: "",
    affectedReach: "",
    affectedEmotion: "",
    screenshotUrls: [""],
    wireframeUrls: [""],
    videoUrls: [""],
    issueNotes: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function patchIntake(patch: Partial<TicketIntakeFormState>) {
    setIntake((prev) => ({ ...prev, ...patch }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validateIntakeClient(intake)) {
      setError(t("errors.ticketIntakeIncomplete"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          projectId,
          ...ticketIntakePayloadFromState(intake),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          mapApiError(
            typeof data.error === "string"
              ? data.error
              : t("errors.couldNotCreateTicket"),
            t,
          ),
        );
        return;
      }
      const createdId = data?.ticket?.id;
      if (typeof createdId !== "string" || !createdId) {
        setError(t("errors.couldNotCreateTicket"));
        return;
      }
      router.push(`/tickets/${createdId}`);
      router.refresh();
    } catch {
      setError(t("errors.couldNotCreateTicket"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-w-0 w-full max-w-none space-y-5">
      <Breadcrumbs
        items={[
          { href: "/tickets", label: t("nav.tickets") },
          { label: t("nav.newTicket") },
        ]}
      />
      <PageHeader
        eyebrow={t("nav.newTicket")}
        title={t("tickets.createTitle")}
        description={t("tickets.createSubtitle")}
      />

      <form
        onSubmit={onSubmit}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start"
      >
        <div className="space-y-5">
          <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
              <Sparkles
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("tickets.fieldDescription")}
              </h2>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="title" required>
                {t("tickets.fieldTitle")}
              </Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                minLength={3}
                maxLength={160}
                placeholder={t("tickets.titlePlaceholder")}
                className="text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description" required>
                {t("tickets.fieldDescription")}
              </Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                minLength={10}
                rows={7}
                placeholder={t("tickets.descriptionPlaceholder")}
              />
            </div>
          </section>

          <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
              <Users
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("tickets.intake.sectionTitle")}
              </h2>
            </div>
            <TicketIntakeImpactFields state={intake} onChange={patchIntake} />
          </section>

          <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
              <ImageIcon
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[13px] font-semibold text-[var(--ink)]">
                {t("tickets.intake.mediaTitle")}
              </h2>
            </div>
            <TicketIntakeMediaFields state={intake} onChange={patchIntake} />
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4">
          <section className="space-y-4 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--panel)] p-4">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2.5">
              <Layers
                className="h-4 w-4 text-[var(--primary)]"
                aria-hidden="true"
              />
              <h2 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                {t("tickets.project")}
              </h2>
            </div>
            {projects.length > 1 ? (
              <div className="space-y-1.5">
                <Label htmlFor="project">{t("tickets.project")}</Label>
                <Select value={projectId} onValueChange={setProjectId}>
                  <SelectTrigger id="project" aria-label={t("tickets.project")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.key} · {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-3 border-t border-[var(--border)] pt-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                {t("tickets.intake.sectionTitle")}
              </div>
              <TicketIntakeUserPickers
                users={users}
                requestById={intake.requestById}
                recordById={intake.recordById}
                onRequestByIdChange={(id) => patchIntake({ requestById: id })}
                onRecordByIdChange={(id) => patchIntake({ recordById: id })}
              />
            </div>
          </section>

          {error ? (
            <p
              role="alert"
              aria-live="polite"
              className="text-[13px] text-[var(--danger)]"
            >
              {error}
            </p>
          ) : null}

          <div className="space-y-2 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("common.creating") : t("tickets.submit")}
            </Button>
            <HoverPrefetchLink
              href="/tickets"
              className={buttonVariants({
                variant: "secondary",
                className: "w-full",
              })}
            >
              {t("common.cancel")}
            </HoverPrefetchLink>
          </div>
        </aside>
      </form>
    </div>
  );
}