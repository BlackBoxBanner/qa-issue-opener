"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ImageIcon,
  Layers,
  Users,
} from "lucide-react";
import { HoverPrefetchLink } from "@/components/hover-prefetch-link";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  FormCardBody,
  FormCardHeader,
  formCardClassName,
} from "@/components/ui/form-card";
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

      {error ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2 rounded-[var(--radius-panel)] border border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_8%,var(--panel))] px-3.5 py-2.5 text-[13px] text-[var(--danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <form
        onSubmit={onSubmit}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start"
      >
        <div className="space-y-5">
          <section className={formCardClassName()}>
            <FormCardHeader
              stepLabel={t("tickets.acknowledgingStepLabel", { step: "1" })}
              title={t("tickets.createStepDetailsTitle")}
              description={t("tickets.createStepDetailsHint")}
            />
            <FormCardBody className="space-y-4">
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
            </FormCardBody>
          </section>

          <section className={formCardClassName()}>
            <FormCardHeader
              stepLabel={t("tickets.acknowledgingStepLabel", { step: "2" })}
              title={t("tickets.intake.sectionTitle")}
              description={t("tickets.createStepImpactHint")}
            />
            <FormCardBody className="space-y-4">
              <TicketIntakeImpactFields state={intake} onChange={patchIntake} />
            </FormCardBody>
          </section>

          <section className={formCardClassName()}>
            <FormCardHeader
              stepLabel={t("tickets.acknowledgingStepLabel", { step: "3" })}
              icon={<ImageIcon className="h-3.5 w-3.5" />}
              title={t("tickets.intake.mediaTitle")}
              description={t("tickets.createStepMediaHint")}
            />
            <FormCardBody className="space-y-4">
              <TicketIntakeMediaFields state={intake} onChange={patchIntake} />
            </FormCardBody>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4">
          <section className={formCardClassName()}>
            <FormCardHeader
              icon={<Layers className="h-3.5 w-3.5" />}
              title={t("tickets.createSidebarTitle")}
              description={t("tickets.createSidebarHint")}
            />
            <FormCardBody className="space-y-4 p-4">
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

              <div
                className={
                  projects.length > 1
                    ? "space-y-3 border-t border-[var(--border)] pt-3"
                    : "space-y-3"
                }
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("tickets.createPeopleLabel")}
                </div>
                <TicketIntakeUserPickers
                  users={users}
                  requestById={intake.requestById}
                  recordById={intake.recordById}
                  onRequestByIdChange={(id) => patchIntake({ requestById: id })}
                  onRecordByIdChange={(id) => patchIntake({ recordById: id })}
                />
              </div>
            </FormCardBody>
            <div className="space-y-2 border-t border-[var(--border)] bg-[var(--surface)] p-4">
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
          </section>
        </aside>
      </form>
    </div>
  );
}