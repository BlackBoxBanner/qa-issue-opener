import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { homePathForRole } from "./home-path";
import {
  canViewProjectSection,
  defaultVisibleSectionsForRole,
  normalizeVisibleSections,
  PROJECT_SECTIONS,
  resolveProjectAccessFromMembership,
} from "./project-access";

describe("project-scoped access", () => {
  it("sends every role to /projects as the minimal landing page", () => {
    for (const role of [
      "ADMIN",
      "MEMBER",
      "PM",
      "DEVELOPER",
      "QA",
      "MANAGEMENT",
    ]) {
      assert.equal(homePathForRole(role), "/projects");
    }
  });

  it("lets ADMIN bypass membership and view all sections", () => {
    const access = resolveProjectAccessFromMembership({
      userRole: "ADMIN",
      projectId: "p1",
      membership: null,
    });
    assert.ok(access);
    assert.equal(access.isAdmin, true);
    assert.equal(access.effectiveRole, "ADMIN");
    for (const section of PROJECT_SECTIONS) {
      assert.equal(canViewProjectSection(access, section), true);
    }
  });

  it("returns null for non-admin users without membership", () => {
    const access = resolveProjectAccessFromMembership({
      userRole: "MEMBER",
      projectId: "p1",
      membership: null,
    });
    assert.equal(access, null);
  });

  it("uses project membership role, custom label, and visibleSections", () => {
    const access = resolveProjectAccessFromMembership({
      userRole: "MEMBER",
      projectId: "p1",
      membership: {
        role: "DEVELOPER",
        customRoleName: "Frontend Lead",
        visibleSections: ["backlog", "board"],
      },
    });
    assert.ok(access);
    assert.equal(access.isAdmin, false);
    assert.equal(access.effectiveRole, "DEVELOPER");
    assert.equal(access.customRoleName, "Frontend Lead");
    assert.equal(canViewProjectSection(access, "backlog"), true);
    assert.equal(canViewProjectSection(access, "board"), true);
    assert.equal(canViewProjectSection(access, "releases"), false);
    assert.equal(canViewProjectSection(access, "progress"), false);
  });

  it("normalizes invalid sections and defaults progress for PM only", () => {
    assert.deepEqual(
      normalizeVisibleSections(["board", "invalid", "board"], "DEVELOPER"),
      ["board"],
    );
    assert.equal(
      defaultVisibleSectionsForRole("PM").includes("progress"),
      true,
    );
    assert.equal(
      defaultVisibleSectionsForRole("DEVELOPER").includes("progress"),
      false,
    );
  });
});
