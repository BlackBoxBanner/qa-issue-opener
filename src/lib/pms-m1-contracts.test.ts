import assert from "node:assert/strict";
import { describe, it } from "node:test";
import en from "@/i18n/messages/en";
import th from "@/i18n/messages/th";
import { mapApiError } from "@/i18n/labels";
import { localizeNotification } from "@/i18n/localize-notification";
import { translate, type TranslateFn } from "@/i18n/t";
import { ACTIVITY_ACTIONS } from "./activity-log";
import { STATUS_BAR_COLORS, statusBarColor } from "./issue-timeline";
import { canCreateBacklogItem, canReleaseAcknowledging } from "./permissions";
import { TASK_STATUS_VALUES } from "./pull-task";
import { normalizePreferences } from "./user-preferences";
import {
  backlogItemUpdateSchema,
  projectCreateSchema,
  projectUpdateSchema,
  taskStatusSchema,
  ticketTriageSchema,
  userPreferencesSchema,
} from "./validators";

describe("permissions force-release and backlog create", () => {
  it("allows claimant, PM, and ADMIN to release an ACKNOWLEDGING ticket", () => {
    const claim = { status: "ACKNOWLEDGING" as const, acknowledgingById: "u1" };
    assert.equal(canReleaseAcknowledging(claim, "u1", "QA"), true);
    assert.equal(canReleaseAcknowledging(claim, "u2", "QA"), false);
    assert.equal(canReleaseAcknowledging(claim, "u2", "DEVELOPER"), false);
    assert.equal(canReleaseAcknowledging(claim, "u2", "PM"), true);
    assert.equal(canReleaseAcknowledging(claim, "u2", "ADMIN"), true);
    assert.equal(
      canReleaseAcknowledging({ status: "OPEN", acknowledgingById: null }, "u1", "ADMIN"),
      false,
    );
  });

  it("allows PM and ADMIN to create PBI/BUG and QA to create BUG only", () => {
    assert.equal(canCreateBacklogItem("PM", "PBI"), true);
    assert.equal(canCreateBacklogItem("PM", "BUG"), true);
    assert.equal(canCreateBacklogItem("ADMIN", "PBI"), true);
    assert.equal(canCreateBacklogItem("ADMIN", "BUG"), true);
    assert.equal(canCreateBacklogItem("QA", "BUG"), true);
    assert.equal(canCreateBacklogItem("QA", "PBI"), false);
    assert.equal(canCreateBacklogItem("DEVELOPER", "BUG"), false);
  });
});

describe("validators M1 contracts", () => {
  it("validates and uppercases project keys", () => {
    const parsed = projectCreateSchema.parse({
      name: "Core App",
      key: "core1",
      description: "Main product",
    });
    assert.equal(parsed.key, "CORE1");
    assert.equal(
      projectCreateSchema.safeParse({ name: "X", key: "1BAD" }).success,
      false,
    );
    assert.equal(projectUpdateSchema.safeParse({}).success, false);
    assert.equal(
      projectUpdateSchema.safeParse({ status: "ARCHIVED" }).success,
      true,
    );
  });

  it("accepts mediaUrls in ticketTriageSchema and assigneeId in backlogItemUpdateSchema", () => {
    const triage = ticketTriageSchema.parse({
      ticketType: "INCIDENT",
      severity: "HIGH",
      mediaUrls: ["https://example.com/a.png", "https://example.com/a.png"],
    });
    assert.deepEqual(triage.mediaUrls, ["https://example.com/a.png"]);

    const bugUpdate = backlogItemUpdateSchema.parse({
      assigneeId: null,
      status: "IN_PROGRESS",
    });
    assert.equal(bugUpdate.assigneeId, null);
  });

  it("accepts optional effort fields on taskStatusSchema and SPRINT_ASSIGNED on preferences", () => {
    const st = taskStatusSchema.parse({
      status: "IN_QA",
      effortMinutes: 45,
      note: "Ready for test",
    });
    assert.equal(st.effortMinutes, 45);

    const prefs = userPreferencesSchema.parse({
      mutedNotificationTypes: ["SPRINT_ASSIGNED"],
    });
    assert.deepEqual(prefs.mutedNotificationTypes, ["SPRINT_ASSIGNED"]);

    const normalized = normalizePreferences({
      theme: "light",
      density: "compact",
      defaultIssueScope: "",
      defaultIssueStatus: "",
      defaultIssueArea: "",
      mutedNotificationTypes: ["SPRINT_ASSIGNED", "UNKNOWN_TYPE"],
    });
    assert.deepEqual(normalized.mutedNotificationTypes, ["SPRINT_ASSIGNED"]);
  });
});

describe("timeline, notifications, and i18n M1 contracts", () => {
  it("defines bar colors for every task status", () => {
    for (const status of TASK_STATUS_VALUES) {
      assert.ok(STATUS_BAR_COLORS[status], `missing color for ${status}`);
      assert.ok(statusBarColor(status).startsWith("#"));
    }
  });

  it("localizes SPRINT_ASSIGNED notifications in EN and TH", () => {
    const tEn: TranslateFn = (k, p) => translate(en, k, p);
    const tTh: TranslateFn = (k, p) => translate(th, k, p);
    const notif = {
      type: "SPRINT_ASSIGNED",
      title: "Assigned to sprint",
      body: "“iss-0042” was assigned to Sprint 4",
    };
    assert.deepEqual(localizeNotification(notif, tEn), {
      title: "Assigned to sprint",
      body: "“iss-0042” was assigned to Sprint 4",
    });
    assert.deepEqual(localizeNotification(notif, tTh), {
      title: "เพิ่มเข้าสปรินต์",
      body: "“iss-0042” ถูกเพิ่มเข้าสปรินต์ Sprint 4",
    });
  });

  it("provides admin.activityAction_* keys for every ACTIVITY_ACTIONS value", () => {
    const tEn: TranslateFn = (k, p) => translate(en, k, p);
    const tTh: TranslateFn = (k, p) => translate(th, k, p);
    for (const action of ACTIVITY_ACTIONS) {
      const key = `admin.activityAction_${action.replace(/\./g, "_")}`;
      assert.notEqual(tEn(key), key, `missing EN key ${key}`);
      assert.notEqual(tTh(key), key, `missing TH key ${key}`);
    }
  });

  it("maps new M1 service error messages in EN and TH", () => {
    const tEn: TranslateFn = (k, p) => translate(en, k, p);
    const tTh: TranslateFn = (k, p) => translate(th, k, p);
    const errors = [
      "Selected user is not active",
      "QA effort is required to record QA result",
      "Developer effort is required before handing off to QA",
      "New tasks cannot start in DONE or FAILED_QA",
      "Only PLANNED releases can have work unassigned",
      "Acknowledgement session exceeded 7 days (10,080 minutes). Release the claim and restart acknowledging.",
    ];
    for (const msg of errors) {
      assert.ok(mapApiError(msg, tEn).length > 0, `empty EN error: ${msg}`);
      assert.notEqual(mapApiError(msg, tTh), msg, `unmapped TH error: ${msg}`);
    }
  });
});
