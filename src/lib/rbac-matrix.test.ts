import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAcknowledgeTicket,
  canAssignBug,
  canAssignSprintItems,
  canCancelTicket,
  canChat,
  canCreateBacklogItem,
  canCreateBacklogTask,
  canCreateTicket,
  canDeleteTask,
  canEditBugFields,
  canEditPbiRequirements,
  canHandoffToQa,
  canManageEpics,
  canManageProjects,
  canManageReleases,
  canManageTestCases,
  canManageUsers,
  canPlanReleaseDate,
  canPlanSprint,
  canPullBacklogItem,
  canReleaseAcknowledging,
  canReorderBacklog,
  canRequestTicketInfo,
  canTestTask,
  canTriageTicket,
  canViewDashboard,
  canViewProgress,
  canViewQaReport,
} from "./permissions";
import { taskStatusOptionsFor } from "./pull-task";
import type { AppRole } from "./types";

const ALL_ROLES: AppRole[] = [
  "MANAGEMENT",
  "QA",
  "DEVELOPER",
  "PM",
  "ADMIN",
];

function expectRoles(
  fn: (role: AppRole) => boolean,
  allowed: AppRole[],
  label: string,
) {
  for (const role of ALL_ROLES) {
    assert.equal(
      fn(role),
      allowed.includes(role),
      `${label} for role=${role} should be ${allowed.includes(role)}`,
    );
  }
}

describe("RBAC role matrix", () => {
  it("gates page visibility helpers accurately", () => {
    expectRoles(
      canViewDashboard,
      ["MANAGEMENT", "DEVELOPER", "PM", "ADMIN"],
      "canViewDashboard",
    );
    expectRoles(canViewQaReport, ["QA"], "canViewQaReport");
    expectRoles(canViewProgress, ["PM", "ADMIN"], "canViewProgress");
  });

  it("restricts MANAGEMENT to opener/viewer-only on tickets", () => {
    expectRoles(canCreateTicket, ALL_ROLES, "canCreateTicket");
    expectRoles(
      canAcknowledgeTicket,
      ["QA", "DEVELOPER", "PM", "ADMIN"],
      "canAcknowledgeTicket",
    );
    expectRoles(
      canRequestTicketInfo,
      ["QA", "DEVELOPER", "PM", "ADMIN"],
      "canRequestTicketInfo",
    );
    expectRoles(
      canTriageTicket,
      ["QA", "DEVELOPER", "PM", "ADMIN"],
      "canTriageTicket",
    );
    expectRoles(
      canChat,
      ["QA", "DEVELOPER", "PM", "ADMIN"],
      "canChat",
    );

    // MANAGEMENT can cancel their own OPEN ticket, but NOT another user's ticket.
    assert.equal(canCancelTicket("MANAGEMENT", "u1", "u1", "OPEN"), true);
    assert.equal(canCancelTicket("MANAGEMENT", "u1", "u1", "NEEDS_INFO"), true);
    assert.equal(canCancelTicket("MANAGEMENT", "u1", "u2", "OPEN"), false);
    assert.equal(canCancelTicket("QA", "u1", "u2", "OPEN"), true);

    // Only claimant, PM, or ADMIN can release an ACKNOWLEDGING lock.
    const claim = {
      status: "ACKNOWLEDGING" as const,
      acknowledgingById: "owner-1",
    };
    assert.equal(canReleaseAcknowledging(claim, "owner-1", "DEVELOPER"), true);
    assert.equal(canReleaseAcknowledging(claim, "other", "DEVELOPER"), false);
    assert.equal(canReleaseAcknowledging(claim, "other", "QA"), false);
    assert.equal(canReleaseAcknowledging(claim, "other", "MANAGEMENT"), false);
    assert.equal(canReleaseAcknowledging(claim, "other", "PM"), true);
    assert.equal(canReleaseAcknowledging(claim, "other", "ADMIN"), true);
  });

  it("enforces backlog, epic, sprint, project, and release rules", () => {
    expectRoles(canManageProjects, ["ADMIN"], "canManageProjects");
    expectRoles(
      canEditPbiRequirements,
      ["PM", "ADMIN"],
      "canEditPbiRequirements",
    );
    expectRoles(canReorderBacklog, ["PM", "ADMIN"], "canReorderBacklog");
    expectRoles(canManageEpics, ["PM", "ADMIN"], "canManageEpics");
    expectRoles(canPlanSprint, ["PM", "ADMIN"], "canPlanSprint");
    expectRoles(
      canAssignSprintItems,
      ["QA", "DEVELOPER", "PM", "ADMIN"],
      "canAssignSprintItems",
    );
    expectRoles(canManageReleases, ["PM", "ADMIN"], "canManageReleases");
    expectRoles(
      canPlanReleaseDate,
      ["DEVELOPER", "PM", "ADMIN"],
      "canPlanReleaseDate",
    );
    expectRoles(
      (r) => canCreateBacklogItem(r, "PBI"),
      ["PM", "ADMIN"],
      "canCreateBacklogItem(PBI)",
    );
    expectRoles(
      (r) => canCreateBacklogItem(r, "BUG"),
      ["QA", "PM", "ADMIN"],
      "canCreateBacklogItem(BUG)",
    );
    expectRoles(
      canEditBugFields,
      ["QA", "DEVELOPER", "PM", "ADMIN"],
      "canEditBugFields",
    );
    expectRoles(
      canAssignBug,
      ["DEVELOPER", "PM", "ADMIN"],
      "canAssignBug",
    );
  });

  it("enforces task execution, QA handoff/result, test cases, and admin rules", () => {
    expectRoles(canPullBacklogItem, ["DEVELOPER", "ADMIN"], "canPullBacklogItem");
    expectRoles(
      canCreateBacklogTask,
      ["QA", "DEVELOPER", "PM", "ADMIN"],
      "canCreateBacklogTask",
    );
    expectRoles(canTestTask, ["QA", "ADMIN"], "canTestTask");
    expectRoles(canManageTestCases, ["QA", "ADMIN"], "canManageTestCases");
    expectRoles(canManageUsers, ["ADMIN"], "canManageUsers");

    assert.equal(canHandoffToQa("DEVELOPER", "u1", "u1"), true);
    assert.equal(canHandoffToQa("DEVELOPER", "u2", "u1"), false);
    assert.equal(canHandoffToQa("QA", "u1", "u1"), false);
    assert.equal(canHandoffToQa("PM", "u1", "u1"), true);
    assert.equal(canHandoffToQa("PM", "u2", "u1"), false);
    assert.equal(canHandoffToQa("ADMIN", "u2", "u1"), true);

    assert.equal(canDeleteTask("DEVELOPER", "u1", "u1"), true);
    assert.equal(canDeleteTask("DEVELOPER", "u2", "u1"), false);
    assert.equal(canDeleteTask("QA", "u1", "u1"), true);
    assert.equal(canDeleteTask("QA", "u2", "u1"), false);
    assert.equal(canDeleteTask("ADMIN", "u2", "u1"), true);

    // Owner cannot set DONE or FAILED_QA directly via /status
    assert.deepEqual(
      taskStatusOptionsFor("QA", "IN_PROGRESS", "dev-1", "qa-1"),
      [],
    );
    const devInQaOptions = taskStatusOptionsFor(
      "DEVELOPER",
      "IN_QA",
      "dev-1",
      "dev-1",
    );
    assert.equal(devInQaOptions.includes("DONE"), false);
    assert.equal(devInQaOptions.includes("FAILED_QA"), false);
  });
});
