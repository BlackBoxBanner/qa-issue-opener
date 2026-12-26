import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildBacklogAgentPrompt,
  type BacklogAgentPromptInput,
} from "./backlog-agent-prompt";

function makeBaseItem(
  overrides: Partial<BacklogAgentPromptInput> = {},
): BacklogAgentPromptInput {
  return {
    id: "bli_1",
    code: "RLY-42",
    kind: "PBI",
    title: "Add export button to backlog",
    description: "Allow users to export full context.",
    status: "IN_PROGRESS",
    severity: "MEDIUM",
    scope: "OTHER",
    storyPoints: 3,
    effortEstimate: 120,
    effortEstimateHours: 2,
    reportingEffortHours: null,
    userStory: "As a dev, I want one-click prompt copy.",
    functionalRequirements: "Copy markdown to clipboard.",
    acceptanceCriteria: "Includes specs, logs, and chat.",
    nonFunctionalRequirements: "Works in modern browsers.",
    outOfScope: "Do not add PDF export.",
    reproductionSteps: "",
    expectedResult: "",
    actualResult: "",
    findings: "",
    mediaUrls: ["https://example.com/design.png"],
    createdAt: "2026-12-20T09:00:00.000Z",
    updatedAt: "2026-12-21T10:30:00.000Z",
    project: { id: "prj_1", key: "RLY", name: "Relay", status: "ACTIVE" },
    epic: { id: "ep_1", title: "Agent UX", status: "OPEN" },
    sprint: { id: "sp_1", name: "Sprint 12", number: 12, state: "ACTIVE" },
    sprintCompleted: null,
    release: {
      id: "rel_1",
      name: "v2.1",
      releaseDate: "2026-12-31",
      status: "PLANNED",
    },
    ticket: {
      id: "tkt_1",
      title: "Ticket 1",
      status: "ACCEPTED",
      description: "Original customer request details.",
      analysisNotes: "PM confirmed desktop + mobile.",
      ticketType: "FEATURE",
      affectedAudience: "INTERNAL",
      screenshotUrls: ["https://example.com/ticket-shot.png"],
    },
    createdBy: { id: "u_1", name: "Alice", role: "PM" },
    assignee: { id: "u_2", name: "Bob", role: "DEVELOPER" },
    planningState: "in_progress",
    linkedRequirements: [
      {
        id: "fr_1",
        funcReqId: "FR-001",
        workItemType: "Functional Requirement",
        pageModule: "Backlog",
        title: "Copy prompt action",
        description: "Copies markdown prompt.",
        affectedAudience: "INTERNAL",
        screenshotUrls: ["https://example.com/fr.png"],
      },
    ],
    testCases: [
      {
        id: "tc_pass",
        code: "TC-02",
        title: "Happy path copy",
        suite: "Backlog",
        status: "PASS",
        priority: "MEDIUM",
        platform: "WEB",
        precondition: "",
        steps: "Click Copy",
        expectedResult: "Toast appears",
        actualResult: "",
        remarks: "",
      },
      {
        id: "tc_fail",
        code: "TC-01",
        title: "Safari clipboard fallback",
        suite: "Backlog",
        status: "FAIL",
        priority: "HIGH",
        platform: "WEB",
        precondition: "Safari 17",
        steps: "Click Copy after slow network",
        expectedResult: "Prompt copied",
        actualResult: "Copy failed toast",
        remarks: "Needs ClipboardItem promise",
      },
    ],
    tasks: [
      {
        id: "tsk_1",
        code: "TSK-7",
        kind: "DEV",
        title: "Build prompt builder",
        description: "Create pure helper",
        relatedLinks: ["https://example.com/pr"],
        status: "IN_PROGRESS",
        startDate: "2026-12-21",
        endDate: null,
        completedAt: null,
        effortMinutes: 60,
        createdAt: "2026-12-21T08:00:00.000Z",
        owner: { id: "u_2", name: "Bob", role: "DEVELOPER" },
        sprint: { id: "sp_1", name: "Sprint 12", number: 12, state: "ACTIVE" },
        messages: [
          {
            id: "tmsg_1",
            body: "Filter out message activity noise.",
            createdAt: "2026-12-21T09:00:00.000Z",
            author: { id: "u_2", name: "Bob", role: "DEVELOPER" },
          },
        ],
      },
    ],
    statusHistory: [
      {
        id: "sh_1",
        fromStatus: "OPEN",
        toStatus: "IN_PROGRESS",
        note: "Started dev",
        createdAt: "2026-12-21T08:05:00.000Z",
        changedBy: { id: "u_2", name: "Bob" },
      },
    ],
    activity: [
      {
        id: "act_1",
        action: "backlog_item.updated",
        summary: "Updated acceptance criteria",
        targetType: "backlog_item",
        targetId: "bli_1",
        createdAt: "2026-12-20T12:00:00.000Z",
        actor: { id: "u_1", name: "Alice", role: "PM" },
      },
      {
        id: "act_task",
        action: "task.qa_handoff",
        summary: "Handed off to QA",
        targetType: "task",
        targetId: "tsk_1",
        createdAt: "2026-12-21T09:30:00.000Z",
        actor: { id: "u_2", name: "Bob", role: "DEVELOPER" },
      },
      {
        id: "act_noise",
        action: "backlog_item.message",
        summary: "Posted a message on RLY-42",
        targetType: "backlog_item",
        targetId: "bli_1",
        createdAt: "2026-12-21T10:01:00.000Z",
        actor: { id: "u_2", name: "Bob", role: "DEVELOPER" },
      },
    ],
    messages: [
      {
        id: "msg_2",
        body: "Second message: include status note too.",
        createdAt: "2026-12-21T11:00:00.000Z",
        author: { id: "u_1", name: "Alice", role: "PM" },
      },
      {
        id: "msg_1",
        body: "First message: make sure Thai text stays verbatim.",
        createdAt: "2026-12-21T10:00:00.000Z",
        author: { id: "u_2", name: "Bob", role: "DEVELOPER" },
      },
    ],
    ...overrides,
  };
}

describe("buildBacklogAgentPrompt", () => {
  it("puts Definition of done up front, includes ticket, failing test cases first, task chats, and filters message noise", () => {
    const prompt = buildBacklogAgentPrompt(makeBaseItem());

    // Definition of done appears before Specification
    const dodIdx = prompt.indexOf("## Definition of done (read first)");
    const specIdx = prompt.indexOf("## Specification (source of truth)");
    assert.ok(dodIdx !== -1 && specIdx !== -1 && dodIdx < specIdx);

    // Core PBI metadata and source ticket context
    assert.match(prompt, /Implement this product backlog item \(`RLY-42`\)/);
    assert.match(prompt, /Original customer request details\./);
    assert.match(prompt, /PM confirmed desktop \+ mobile\./);
    assert.match(prompt, /https:\/\/example\.com\/ticket-shot\.png/);

    // Linked requirements
    assert.match(prompt, /FR-001/);
    assert.match(prompt, /https:\/\/example\.com\/fr\.png/);

    // Failing test case appears before passing test case
    const failIdx = prompt.indexOf("TC-01");
    const passIdx = prompt.indexOf("TC-02");
    assert.ok(failIdx !== -1 && passIdx !== -1 && failIdx < passIdx);
    assert.match(prompt, /Needs ClipboardItem promise/);

    // Task discussion embedded under TSK-7
    assert.match(prompt, /#### Task discussion \(1\)/);
    assert.match(prompt, /Filter out message activity noise\./);

    // Task activity prefixed with task code; noisy message log filtered out
    assert.match(prompt, /\[TSK-7\] Handed off to QA/);
    assert.doesNotMatch(prompt, /Posted a message on RLY-42/);

    // Chronological order for logs
    const actIdx = prompt.indexOf("Updated acceptance criteria");
    const statusIdx = prompt.indexOf("Started dev");
    assert.ok(actIdx !== -1 && statusIdx !== -1 && actIdx < statusIdx);

    // Chronological order for conversation
    const msg1Idx = prompt.indexOf(
      "First message: make sure Thai text stays verbatim.",
    );
    const msg2Idx = prompt.indexOf(
      "Second message: include status note too.",
    );
    assert.ok(msg1Idx !== -1 && msg2Idx !== -1 && msg1Idx < msg2Idx);
  });

  it("builds a concise BUG prompt omitting empty optional sections and showing truncation notices", () => {
    const prompt = buildBacklogAgentPrompt(
      makeBaseItem({
        kind: "BUG",
        title: "Save button hangs",
        reproductionSteps: "1. Open modal\n2. Click Save",
        expectedResult: "Modal closes.",
        actualResult: "Spinner stays forever.",
        findings: "",
        mediaUrls: [],
        userStory: "",
        functionalRequirements: "",
        acceptanceCriteria: "",
        nonFunctionalRequirements: "",
        outOfScope: "",
        ticket: null,
        linkedRequirements: [],
        testCases: [],
        tasks: [],
        statusHistory: [],
        activity: [],
        messages: [
          {
            id: "msg_1",
            body: "Latest repro confirmed.",
            createdAt: "2026-12-21T10:00:00.000Z",
            author: { id: "u_2", name: "Bob", role: "DEVELOPER" },
          },
        ],
        truncation: {
          messagesTotal: 612,
          logsTotal: 0,
          taskMessagesTotal: 0,
        },
      }),
    );

    assert.match(prompt, /Investigate and fix this bug \(`RLY-42`\)/);
    assert.match(prompt, /1\. Open modal\n2\. Click Save/);
    assert.match(prompt, /Modal closes\./);
    assert.match(prompt, /Spinner stays forever\./);
    assert.match(prompt, /Showing the most recent 1 of 612 messages\./);
    assert.match(prompt, /## Backlog conversation \(1 message, chronological\)/);

    // Empty optional sections are omitted instead of cluttering the prompt
    assert.doesNotMatch(prompt, /## Source ticket context/);
    assert.doesNotMatch(prompt, /## Linked functional requirements/);
    assert.doesNotMatch(prompt, /## Linked test cases/);
    assert.doesNotMatch(prompt, /## Related tasks/);
    assert.doesNotMatch(prompt, /### Investigation findings/);
    assert.doesNotMatch(prompt, /### Evidence \/ Media links/);
  });

  it("orders WARNING test cases before NOT_RUN and PASS, and reports test case truncation", () => {
    const prompt = buildBacklogAgentPrompt(
      makeBaseItem({
        testCases: [
          {
            id: "tc_pass",
            code: "TC-03",
            title: "Pass case",
            suite: "Suite",
            status: "PASS",
            priority: "LOW",
            platform: "ALL",
            precondition: "",
            steps: "",
            expectedResult: "",
            actualResult: "",
            remarks: "",
          },
          {
            id: "tc_notrun",
            code: "TC-02",
            title: "Not run case",
            suite: "Suite",
            status: "NOT_RUN",
            priority: "MEDIUM",
            platform: "ALL",
            precondition: "",
            steps: "",
            expectedResult: "",
            actualResult: "",
            remarks: "",
          },
          {
            id: "tc_warn",
            code: "TC-01",
            title: "Warning case",
            suite: "Suite",
            status: "WARNING",
            priority: "HIGH",
            platform: "ALL",
            precondition: "",
            steps: "",
            expectedResult: "",
            actualResult: "",
            remarks: "",
          },
        ],
        truncation: { testCasesTotal: 120 },
      }),
    );

    const warnIdx = prompt.indexOf("TC-01");
    const notRunIdx = prompt.indexOf("TC-02");
    const passIdx = prompt.indexOf("TC-03");
    assert.ok(warnIdx !== -1 && notRunIdx !== -1 && passIdx !== -1);
    assert.ok(warnIdx < notRunIdx && notRunIdx < passIdx);
    assert.match(prompt, /Showing 3 of 120 linked test cases\./);
  });
});
