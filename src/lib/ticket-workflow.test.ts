import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAcknowledgeTicket,
  canCancelTicket,
  canCreateTicket,
  canRequestTicketInfo,
  canRespondToTicketInfo,
  canTriageTicket,
} from "./permissions";
import {
  acknowledgementEffortMinutes,
  parseReportingEffortMinutes,
  assertTicketTransition,
  backlogKindFromTicketType,
  canTransitionTicket,
  effortHoursToMinutes,
  effortMinutesToHours,
  nextTicketStatuses,
  TicketTransitionError,
  TICKET_STATUS_VALUES,
  TICKET_TRANSITIONS,
  type TicketStatus,
} from "./ticket-workflow";
import { canBeginAcknowledging, canCompleteAcknowledging } from "./permissions";
import type { AppRole } from "./types";
import { ticketCreateSchema } from "./validators";

const ALL_ROLES: AppRole[] = ["MANAGEMENT", "QA", "DEVELOPER", "PM", "ADMIN"];

describe("ticket transitions (PMS-TKT-003)", () => {
  const allowed: Array<[TicketStatus, TicketStatus]> = [
    ["OPEN", "NEEDS_INFO"],
    ["OPEN", "ACKNOWLEDGING"],
    ["OPEN", "CANCELLED"],
    ["NEEDS_INFO", "OPEN"],
    ["NEEDS_INFO", "ACKNOWLEDGING"],
    ["NEEDS_INFO", "CANCELLED"],
    ["ACKNOWLEDGING", "ACKNOWLEDGED"],
    ["ACKNOWLEDGING", "SENT_TO_BACKLOG"],
    ["ACKNOWLEDGING", "OPEN"],
    ["ACKNOWLEDGING", "NEEDS_INFO"],
    ["ACKNOWLEDGING", "CANCELLED"],
    ["ACKNOWLEDGED", "TRIAGED"],
    ["ACKNOWLEDGED", "SENT_TO_BACKLOG"],
    ["ACKNOWLEDGED", "CANCELLED"],
    ["TRIAGED", "SENT_TO_BACKLOG"],
    ["TRIAGED", "CANCELLED"],
  ];

  it("allows every documented hop", () => {
    for (const [from, to] of allowed) {
      assert.equal(
        canTransitionTicket(from, to),
        true,
        `expected ${from} → ${to}`,
      );
    }
  });

  it("rejects every undocumented hop", () => {
    const allowedSet = new Set(allowed.map(([from, to]) => `${from}->${to}`));
    for (const from of TICKET_STATUS_VALUES) {
      for (const to of TICKET_STATUS_VALUES) {
        if (from === to) {
          assert.equal(
            canTransitionTicket(from, to),
            false,
            `self-transition ${from}`,
          );
          continue;
        }
        const ok = allowedSet.has(`${from}->${to}`);
        assert.equal(
          canTransitionTicket(from, to),
          ok,
          `${from} → ${to} should be ${ok ? "allowed" : "rejected"}`,
        );
      }
    }
  });

  it("treats SENT_TO_BACKLOG and CANCELLED as terminal", () => {
    assert.deepEqual(nextTicketStatuses("SENT_TO_BACKLOG"), []);
    assert.deepEqual(nextTicketStatuses("CANCELLED"), []);
    assert.deepEqual(TICKET_TRANSITIONS.SENT_TO_BACKLOG, []);
    assert.deepEqual(TICKET_TRANSITIONS.CANCELLED, []);
  });

  it("does not count OPEN as acknowledged (PMS-TKT-005)", () => {
    assert.equal(canTransitionTicket("OPEN", "TRIAGED"), false);
    assert.equal(canTransitionTicket("OPEN", "SENT_TO_BACKLOG"), false);
    assert.equal(canTransitionTicket("NEEDS_INFO", "TRIAGED"), false);
    assert.equal(canTransitionTicket("NEEDS_INFO", "SENT_TO_BACKLOG"), false);
  });

  it("does not allow skipping the acknowledging session", () => {
    assert.equal(canTransitionTicket("OPEN", "ACKNOWLEDGED"), false);
    assert.equal(canTransitionTicket("NEEDS_INFO", "ACKNOWLEDGED"), false);
  });

  it("assertTicketTransition throws TicketTransitionError", () => {
    assert.doesNotThrow(() =>
      assertTicketTransition("ACKNOWLEDGING", "ACKNOWLEDGED"),
    );
    assert.throws(
      () => assertTicketTransition("OPEN", "SENT_TO_BACKLOG"),
      (err: unknown) => {
        assert.ok(err instanceof TicketTransitionError);
        assert.equal(err.from, "OPEN");
        assert.equal(err.to, "SENT_TO_BACKLOG");
        assert.match(err.message, /OPEN.*SENT_TO_BACKLOG/);
        return true;
      },
    );
  });
});

describe("triage mapping (PMS-TKT-007, PMS-TKT-010)", () => {
  it("maps REQUEST to PBI and INCIDENT to BUG", () => {
    assert.equal(backlogKindFromTicketType("REQUEST"), "PBI");
    assert.equal(backlogKindFromTicketType("INCIDENT"), "BUG");
  });
});

describe("acknowledgement effort (PMS-TKT-006, PMS-EFF-001)", () => {
  it("stores hours as integer minutes", () => {
    assert.equal(effortHoursToMinutes(1), 60);
    assert.equal(effortHoursToMinutes(0.1), 6);
    assert.equal(effortHoursToMinutes(1.5), 90);
  });

  it("displays minutes as hours to one decimal", () => {
    assert.equal(effortMinutesToHours(6), 0.1);
    assert.equal(effortMinutesToHours(60), 1);
    assert.equal(effortMinutesToHours(90), 1.5);
  });

  it("rejects zero, negative, and oversized effort", () => {
    assert.throws(() => effortHoursToMinutes(0), RangeError);
    assert.throws(() => effortHoursToMinutes(-1), RangeError);
    assert.throws(() => effortHoursToMinutes(200), RangeError);
  });

  it("accepts integer reporting effort minutes for backlog BUG create", () => {
    assert.equal(parseReportingEffortMinutes(25), 25);
    assert.throws(() => parseReportingEffortMinutes(0), RangeError);
    assert.throws(() => parseReportingEffortMinutes(1.5), RangeError);
  });

  it("derives session effort from wall-clock minutes", () => {
    const start = new Date("2026-01-01T10:00:00.000Z");
    const end = new Date("2026-01-01T10:30:00.000Z");
    assert.equal(acknowledgementEffortMinutes(start, end), 30);
    const quick = new Date("2026-01-01T10:00:30.000Z");
    assert.equal(acknowledgementEffortMinutes(start, quick), 1);
  });
});

describe("acknowledging session permissions", () => {
  const openTicket = {
    status: "OPEN" as const,
    acknowledgingById: null,
  };

  it("lets an ack-capable user begin on an open ticket", () => {
    assert.equal(canBeginAcknowledging("QA", openTicket, "u1"), true);
  });

  it("blocks a second user while acknowledging", () => {
    const claimed = {
      status: "ACKNOWLEDGING" as const,
      acknowledgingById: "u1",
    };
    assert.equal(canBeginAcknowledging("QA", claimed, "u2"), false);
    assert.equal(canCompleteAcknowledging(claimed, "u2"), false);
    assert.equal(canCompleteAcknowledging(claimed, "u1"), true);
  });
});

describe("ticket create validation", () => {
  it("accepts the seeded default project id", () => {
    const parsed = ticketCreateSchema.safeParse({
      title: "Valid title",
      description: "Ten chars min",
      projectId: "prj_default",
      requestById: "clxxxxxxxxxxxxxxxxxxxxxxxxx",
      recordById: "clxxxxxxxxxxxxxxxxxxxxxxxxx",
      affectedAudience: "SYSTEM_ADMIN",
      affectedReach: "ONE_PERSON_OR_STORE",
      affectedEmotion: "CALM",
    });
    assert.equal(parsed.success, true);
  });
});

describe("ticket permissions (PMS-TKT-001, PMS-TKT-004–010)", () => {
  it("lets any authenticated role create a ticket", () => {
    for (const role of ALL_ROLES) {
      assert.equal(canCreateTicket(role), true, role);
    }
  });

  it("lets delivery roles acknowledge, request info, and triage (not MANAGEMENT)", () => {
    for (const role of ALL_ROLES) {
      const expected = role !== "MANAGEMENT";
      assert.equal(canAcknowledgeTicket(role), expected, role);
      assert.equal(canRequestTicketInfo(role), expected, role);
      assert.equal(canTriageTicket(role), expected, role);
    }
  });

  it("lets only the opener respond to an info request", () => {
    assert.equal(canRespondToTicketInfo("u1", "u1"), true);
    assert.equal(canRespondToTicketInfo("u2", "u1"), false);
  });

  it("lets the opener cancel before acknowledgement", () => {
    assert.equal(canCancelTicket("MANAGEMENT", "u1", "u1", "OPEN"), true);
    assert.equal(canCancelTicket("MANAGEMENT", "u1", "u1", "NEEDS_INFO"), true);
    assert.equal(
      canCancelTicket("MANAGEMENT", "u1", "u1", "ACKNOWLEDGED"),
      false,
    );
    assert.equal(
      canCancelTicket("MANAGEMENT", "u1", "u1", "SENT_TO_BACKLOG"),
      false,
    );
  });

  it("lets any role with ack rights cancel intake tickets they did not open", () => {
    assert.equal(canCancelTicket("QA", "qa1", "u1", "OPEN"), true);
    assert.equal(canCancelTicket("PM", "pm1", "u1", "ACKNOWLEDGED"), true);
    assert.equal(canCancelTicket("MANAGEMENT", "m1", "u1", "OPEN"), false);
  });
});
