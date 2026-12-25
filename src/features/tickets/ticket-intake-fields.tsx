"use client";

import { ChoiceTile, ChoiceTileGroup } from "@/components/ui/choice-tile";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  TICKET_AFFECTED_AUDIENCE_VALUES,
  TICKET_AFFECTED_EMOTION_VALUES,
  TICKET_AFFECTED_REACH_VALUES,
  type TicketAffectedAudience,
  type TicketAffectedEmotion,
  type TicketAffectedReach,
} from "@/lib/ticket-intake";
import type { TicketUserOption } from "@/lib/services/ticket-users";

export type TicketIntakeFormState = {
  requestById: string;
  recordById: string;
  affectedAudience: TicketAffectedAudience | "";
  affectedAudienceOther: string;
  affectedReach: TicketAffectedReach | "";
  affectedEmotion: TicketAffectedEmotion | "";
  screenshotUrls: string[];
  wireframeUrls: string[];
  videoUrls: string[];
  issueNotes: string;
};

type UserPickerProps = {
  users: TicketUserOption[];
  requestById: string;
  recordById: string;
  onRequestByIdChange: (id: string) => void;
  onRecordByIdChange: (id: string) => void;
  idPrefix?: string;
};

export function TicketIntakeUserPickers({
  users,
  requestById,
  recordById,
  onRequestByIdChange,
  onRecordByIdChange,
  idPrefix = "",
}: UserPickerProps) {
  const t = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}requestBy`} required>
          {t("tickets.intake.requestBy")}
        </Label>
        <Select value={requestById} onValueChange={onRequestByIdChange} required>
          <SelectTrigger id={`${idPrefix}requestBy`}>
            <SelectValue placeholder={t("tickets.intake.selectUser")} />
          </SelectTrigger>
          <SelectContent>
            {users.map((user) => (
              <SelectItem key={user.id} value={user.id}>
                {user.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}recordBy`} required>
          {t("tickets.intake.recordBy")}
        </Label>
        <Select value={recordById} onValueChange={onRecordByIdChange} required>
          <SelectTrigger id={`${idPrefix}recordBy`}>
            <SelectValue placeholder={t("tickets.intake.selectUser")} />
          </SelectTrigger>
          <SelectContent>
            {users.map((user) => (
              <SelectItem key={user.id} value={user.id}>
                {user.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

type ImpactFieldsProps = {
  state: TicketIntakeFormState;
  onChange: (patch: Partial<TicketIntakeFormState>) => void;
  idPrefix?: string;
};

export function TicketIntakeImpactFields({
  state,
  onChange,
  idPrefix = "",
}: ImpactFieldsProps) {
  const t = useT();
  return (
    <>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-[var(--ink)]">
          {t("tickets.intake.affectedAudience")}
        </legend>
        <ChoiceTileGroup
          value={state.affectedAudience}
          onValueChange={(value) =>
            onChange({
              affectedAudience: value as TicketAffectedAudience,
              ...(value !== "OTHER" ? { affectedAudienceOther: "" } : {}),
            })
          }
          aria-label={t("tickets.intake.affectedAudience")}
        >
          {TICKET_AFFECTED_AUDIENCE_VALUES.map((value) => (
            <ChoiceTile
              key={value}
              value={value}
              title={t(`tickets.affectedAudience.${value}_label`)}
            />
          ))}
        </ChoiceTileGroup>
        {state.affectedAudience === "OTHER" ? (
          <div className="space-y-1.5 pt-1">
            <Label htmlFor={`${idPrefix}affectedAudienceOther`} required>
              {t("tickets.intake.affectedAudienceOther")}
            </Label>
            <Input
              id={`${idPrefix}affectedAudienceOther`}
              value={state.affectedAudienceOther}
              onChange={(e) =>
                onChange({ affectedAudienceOther: e.target.value })
              }
              required
              maxLength={500}
            />
          </div>
        ) : null}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-[var(--ink)]">
          {t("tickets.intake.affectedReach")}
        </legend>
        <ChoiceTileGroup
          value={state.affectedReach}
          onValueChange={(value) =>
            onChange({ affectedReach: value as TicketAffectedReach })
          }
          aria-label={t("tickets.intake.affectedReach")}
        >
          {TICKET_AFFECTED_REACH_VALUES.map((value) => (
            <ChoiceTile
              key={value}
              value={value}
              title={t(`tickets.affectedReach.${value}_label`)}
            />
          ))}
        </ChoiceTileGroup>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-[var(--ink)]">
          {t("tickets.intake.affectedEmotion")}
        </legend>
        <ChoiceTileGroup
          value={state.affectedEmotion}
          onValueChange={(value) =>
            onChange({ affectedEmotion: value as TicketAffectedEmotion })
          }
          aria-label={t("tickets.intake.affectedEmotion")}
        >
          {TICKET_AFFECTED_EMOTION_VALUES.map((value) => (
            <ChoiceTile
              key={value}
              value={value}
              title={t(`tickets.affectedEmotion.${value}_label`)}
            />
          ))}
        </ChoiceTileGroup>
      </fieldset>
    </>
  );
}

export function TicketIntakeMediaFields({
  state,
  onChange,
  idPrefix = "",
}: ImpactFieldsProps) {
  const t = useT();
  return (
    <>
      <MediaUrlsField
        label={t("tickets.intake.screenshotUrl")}
        urls={state.screenshotUrls}
        onChange={(urls) => onChange({ screenshotUrls: urls })}
        showPolicyHints={false}
        hint={t("tickets.intake.multipleLinksHint")}
      />
      <MediaUrlsField
        label={t("tickets.intake.wireframeUrl")}
        urls={state.wireframeUrls}
        onChange={(urls) => onChange({ wireframeUrls: urls })}
        showPolicyHints={false}
        hint={t("tickets.intake.multipleLinksHint")}
      />
      <MediaUrlsField
        label={t("tickets.intake.videoUrl")}
        urls={state.videoUrls}
        onChange={(urls) => onChange({ videoUrls: urls })}
        showPolicyHints={false}
        hint={t("tickets.intake.multipleLinksHint")}
      />
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}ticket-issue-notes`}>
          {t("tickets.intake.issueNotes")}
        </Label>
        <Textarea
          id={`${idPrefix}ticket-issue-notes`}
          value={state.issueNotes}
          onChange={(e) => onChange({ issueNotes: e.target.value })}
          rows={3}
        />
      </div>
    </>
  );
}

export function ticketIntakePayloadFromState(
  state: TicketIntakeFormState,
): Record<string, string | string[]> {
  return {
    requestById: state.requestById,
    recordById: state.recordById,
    affectedAudience: state.affectedAudience,
    affectedAudienceOther:
      state.affectedAudience === "OTHER" ? state.affectedAudienceOther.trim() : "",
    affectedReach: state.affectedReach,
    affectedEmotion: state.affectedEmotion,
    screenshotUrls: cleanMediaUrls(state.screenshotUrls),
    wireframeUrls: cleanMediaUrls(state.wireframeUrls),
    videoUrls: cleanMediaUrls(state.videoUrls),
    issueNotes: state.issueNotes.trim(),
  };
}

export function validateIntakeClient(state: TicketIntakeFormState): boolean {
  if (!state.requestById || !state.recordById) return false;
  if (!state.affectedAudience || !state.affectedReach || !state.affectedEmotion) {
    return false;
  }
  if (
    state.affectedAudience === "OTHER" &&
    state.affectedAudienceOther.trim().length < 1
  ) {
    return false;
  }
  return true;
}

export function intakeUrlsFromTicket(ticket: {
  screenshotUrls: string[];
  wireframeUrls: string[];
  videoUrls: string[];
}): Pick<
  TicketIntakeFormState,
  "screenshotUrls" | "wireframeUrls" | "videoUrls"
> {
  return {
    screenshotUrls:
      ticket.screenshotUrls.length > 0 ? [...ticket.screenshotUrls] : [""],
    wireframeUrls:
      ticket.wireframeUrls.length > 0 ? [...ticket.wireframeUrls] : [""],
    videoUrls: ticket.videoUrls.length > 0 ? [...ticket.videoUrls] : [""],
  };
}