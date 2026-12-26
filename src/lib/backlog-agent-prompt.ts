import {
  formatIssueStatusLabel,
  formatScopeLabel,
  formatSeverityLabel,
} from "@/lib/types";

export type BacklogPromptPerson = {
  id: string;
  name: string;
  username?: string;
  role: string;
};

export type BacklogPromptTicket = {
  id: string;
  title: string;
  status: string;
  description?: string | null;
  ticketType?: string | null;
  affectedAudience?: string | null;
  affectedAudienceOther?: string | null;
  affectedReach?: string | null;
  affectedEmotion?: string | null;
  analysisNotes?: string | null;
  issueNotes?: string | null;
  infoRequestNote?: string | null;
  screenshotUrls?: string[];
  wireframeUrls?: string[];
  videoUrls?: string[];
};

export type BacklogPromptRequirement = {
  id: string;
  funcReqId: string;
  workItemType: string;
  pageModule: string;
  title: string;
  description: string;
  affectedAudience: string | null;
  affectedAudienceOther?: string | null;
  affectedReach?: string | null;
  affectedEmotion?: string | null;
  screenshotUrls?: string[];
  wireframeUrls?: string[];
};

export type BacklogPromptTestCase = {
  id: string;
  code: string;
  title: string;
  suite: string;
  feature?: string | null;
  page?: string | null;
  status: string;
  priority: string;
  platform: string;
  precondition: string;
  steps: string;
  expectedResult: string;
  actualResult: string;
  remarks: string;
  taskId?: string | null;
};

export type BacklogPromptMessageRow = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; role: string };
};

export type BacklogPromptTask = {
  id: string;
  code: string;
  kind: string;
  title: string;
  description: string;
  relatedLinks: string[];
  status: string;
  startDate: string | null;
  endDate: string | null;
  completedAt: string | null;
  effortMinutes: number | null;
  createdAt: string;
  owner: BacklogPromptPerson | null;
  sourceTask?: { id: string; code: string; kind: string } | null;
  followUpTasks?: Array<{
    id: string;
    code: string;
    kind: string;
    status: string;
  }>;
  sprint: { id: string; name: string; number: number; state: string } | null;
  messages?: BacklogPromptMessageRow[];
};

export type BacklogPromptStatusHistoryRow = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string;
  changedBy: { id: string; name: string };
};

export type BacklogPromptActivityRow = {
  id: string;
  action: string;
  summary: string;
  targetType?: string | null;
  targetId?: string | null;
  createdAt: string;
  actor: BacklogPromptPerson;
};

export type BacklogPromptTruncation = {
  messagesTotal?: number;
  taskMessagesTotal?: number;
  logsTotal?: number;
  testCasesTotal?: number;
};

export type BacklogAgentPromptInput = {
  id: string;
  code: string;
  kind: "PBI" | "BUG";
  title: string;
  description: string;
  status: string;
  severity: string | null;
  scope: string | null;
  storyPoints: number | null;
  effortEstimate: number | null;
  effortEstimateHours: number | null;
  reportingEffortHours?: number | null;
  userStory: string;
  functionalRequirements: string;
  acceptanceCriteria: string;
  nonFunctionalRequirements: string;
  outOfScope: string;
  reproductionSteps: string;
  expectedResult: string;
  actualResult: string;
  findings: string;
  mediaUrls: string[];
  createdAt: string;
  updatedAt: string;
  project: { id: string; key: string; name: string; status: string };
  epic: { id: string; title: string; status: string } | null;
  sprint: { id: string; name: string; number: number; state: string } | null;
  sprintCompleted: {
    id: string;
    name: string;
    number: number;
    state: string;
  } | null;
  release: {
    id: string;
    name: string;
    releaseDate: string | null;
    status: string;
  } | null;
  ticket: BacklogPromptTicket | null;
  createdBy: BacklogPromptPerson;
  assignee: BacklogPromptPerson | null;
  planningState?: string | null;
  linkedRequirements: BacklogPromptRequirement[];
  testCases?: BacklogPromptTestCase[];
  tasks: BacklogPromptTask[];
  statusHistory: BacklogPromptStatusHistoryRow[];
  activity: BacklogPromptActivityRow[];
  messages: BacklogPromptMessageRow[];
  truncation?: BacklogPromptTruncation;
};

const MISSING = "(not provided)";

export const NOISY_BACKLOG_PROMPT_ACTIONS = [
  "backlog_item.message",
  "task.message",
  "issue.message",
  "backlog_item.reorder",
] as const;

const NOISY_ACTIVITY_ACTIONS = new Set<string>(NOISY_BACKLOG_PROMPT_ACTIONS);

const TEST_STATUS_PRIORITY: Record<string, number> = {
  FAIL: 0,
  BLOCKED: 1,
  WARNING: 2,
  NOT_RUN: 3,
  SKIP: 4,
  PASS: 5,
};

function block(value: string | null | undefined): string {
  const text = (value ?? "").trim();
  return text.length > 0 ? text : MISSING;
}

function optionalText(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  return text.length > 0 ? text : null;
}

function cleanUrls(urls: string[] | undefined): string[] {
  return (urls ?? []).map((url) => url.trim()).filter(Boolean);
}

function formatPerson(person: BacklogPromptPerson | null | undefined): string {
  if (!person) return "Unassigned";
  return `${person.name} (${person.role})`;
}

function formatTimestamp(iso: string): string {
  return iso.replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

function formatAudience(
  audience: string | null | undefined,
  other?: string | null,
): string | null {
  if (!audience) return null;
  const extra = optionalText(other);
  return extra ? `${audience} (${extra})` : audience;
}

function formatMetadata(item: BacklogAgentPromptInput): string {
  const lines: string[] = [
    `- Code: \`${item.code}\``,
    `- Kind: \`${item.kind}\``,
    `- Title: ${block(item.title)}`,
    `- Project: ${item.project.name} (\`${item.project.key}\`)`,
    `- Status: ${formatIssueStatusLabel(item.status)} (\`${item.status}\`)`,
  ];

  if (item.planningState) {
    lines.push(`- Planning state: \`${item.planningState}\``);
  }
  lines.push(
    `- Severity: ${
      item.severity
        ? `${formatSeverityLabel(item.severity)} (\`${item.severity}\`)`
        : "not triaged"
    }`,
  );
  if (item.scope) {
    lines.push(
      `- Area / Scope: ${formatScopeLabel(item.scope)} (\`${item.scope}\`)`,
    );
  }
  if (item.epic) {
    lines.push(`- Epic: ${item.epic.title} (\`${item.epic.status}\`)`);
  }
  if (item.sprint) {
    lines.push(
      `- Sprint: ${item.sprint.name} (#${item.sprint.number}, \`${item.sprint.state}\`)`,
    );
  }
  if (item.sprintCompleted) {
    lines.push(
      `- Sprint completed: ${item.sprintCompleted.name} (#${item.sprintCompleted.number}, \`${item.sprintCompleted.state}\`)`,
    );
  }
  if (item.release) {
    const datePart = item.release.releaseDate
      ? `date: ${item.release.releaseDate}, `
      : "";
    lines.push(
      `- Release: ${item.release.name} (${datePart}\`${item.release.status}\`)`,
    );
  }
  if (item.storyPoints != null) {
    lines.push(`- Story points: ${item.storyPoints}`);
  }
  if (item.effortEstimate != null) {
    const hours =
      item.effortEstimateHours != null ? ` (${item.effortEstimateHours}h)` : "";
    lines.push(`- Effort estimate: ${item.effortEstimate} min${hours}`);
  }
  if (item.reportingEffortHours != null) {
    lines.push(`- QA reporting effort: ${item.reportingEffortHours}h`);
  }
  lines.push(`- Assignee: ${formatPerson(item.assignee)}`);
  lines.push(`- Created by: ${formatPerson(item.createdBy)}`);
  if (item.ticket) {
    lines.push(
      `- Source ticket: ${item.ticket.title} (\`${item.ticket.status}\`)`,
    );
  }
  lines.push(`- Created: ${formatTimestamp(item.createdAt)}`);
  lines.push(`- Updated: ${formatTimestamp(item.updatedAt)}`);

  return lines.join("\n");
}

function formatDefinitionOfDone(item: BacklogAgentPromptInput): string {
  if (item.kind === "BUG") {
    const parts = [
      `### Expected result\n${block(item.expectedResult)}`,
      `### Actual result (current broken behavior)\n${block(item.actualResult)}`,
    ];
    return parts.join("\n\n");
  }

  const parts = [`### Acceptance criteria\n${block(item.acceptanceCriteria)}`];
  const outOfScope = optionalText(item.outOfScope);
  if (outOfScope) {
    parts.push(`### Out of scope (do NOT implement)\n${outOfScope}`);
  }
  return parts.join("\n\n");
}

function formatSpecification(item: BacklogAgentPromptInput): string {
  const parts: string[] = [];
  const description = optionalText(item.description);

  if (item.kind === "BUG") {
    parts.push(`### Description\n${description ?? MISSING}`);
    parts.push(`### How to reproduce\n${block(item.reproductionSteps)}`);
    const findings = optionalText(item.findings);
    if (findings) {
      parts.push(`### Investigation findings\n${findings}`);
    }
    const media = cleanUrls(item.mediaUrls);
    if (media.length > 0) {
      parts.push(
        `### Evidence / Media links\n${media.map((u) => `- ${u}`).join("\n")}`,
      );
    }
    return parts.join("\n\n");
  }

  parts.push(`### Description\n${description ?? MISSING}`);
  const userStory = optionalText(item.userStory);
  if (userStory) {
    parts.push(`### User story\n${userStory}`);
  }
  const frText = optionalText(item.functionalRequirements);
  if (frText) {
    parts.push(`### Functional requirements\n${frText}`);
  }
  const nfr = optionalText(item.nonFunctionalRequirements);
  if (nfr) {
    parts.push(`### Non-functional requirements\n${nfr}`);
  }
  const media = cleanUrls(item.mediaUrls);
  if (media.length > 0) {
    parts.push(
      `### Design links / Media\n${media.map((u) => `- ${u}`).join("\n")}`,
    );
  }
  return parts.join("\n\n");
}

function formatSourceTicket(ticket: BacklogPromptTicket | null): string | null {
  if (!ticket) return null;

  const description = optionalText(ticket.description);
  const analysisNotes = optionalText(ticket.analysisNotes);
  const issueNotes = optionalText(ticket.issueNotes);
  const infoRequestNote = optionalText(ticket.infoRequestNote);
  const screenshots = cleanUrls(ticket.screenshotUrls);
  const wireframes = cleanUrls(ticket.wireframeUrls);
  const videos = cleanUrls(ticket.videoUrls);

  const meta: string[] = [`status: \`${ticket.status}\``];
  if (ticket.ticketType) meta.push(`type: \`${ticket.ticketType}\``);
  const audience = formatAudience(
    ticket.affectedAudience,
    ticket.affectedAudienceOther,
  );
  if (audience) meta.push(`audience: ${audience}`);
  if (ticket.affectedReach) meta.push(`reach: ${ticket.affectedReach}`);
  if (ticket.affectedEmotion) meta.push(`impact: ${ticket.affectedEmotion}`);

  const hasDetail =
    Boolean(description) ||
    Boolean(analysisNotes) ||
    Boolean(issueNotes) ||
    Boolean(infoRequestNote) ||
    screenshots.length > 0 ||
    wireframes.length > 0 ||
    videos.length > 0;

  if (!hasDetail) return null;

  const parts = [`### ${ticket.title}`, `- ${meta.join(" · ")}`];
  if (description) parts.push(`#### Original request\n${description}`);
  if (analysisNotes) parts.push(`#### Analysis notes\n${analysisNotes}`);
  if (issueNotes) parts.push(`#### Issue notes\n${issueNotes}`);
  if (infoRequestNote) parts.push(`#### Info request note\n${infoRequestNote}`);
  if (screenshots.length > 0) {
    parts.push(
      `#### Screenshots\n${screenshots.map((u) => `- ${u}`).join("\n")}`,
    );
  }
  if (wireframes.length > 0) {
    parts.push(
      `#### Wireframes\n${wireframes.map((u) => `- ${u}`).join("\n")}`,
    );
  }
  if (videos.length > 0) {
    parts.push(`#### Videos\n${videos.map((u) => `- ${u}`).join("\n")}`);
  }

  return `## Source ticket context\n${parts.join("\n\n")}`;
}

function formatLinkedRequirements(
  requirements: BacklogPromptRequirement[],
): string | null {
  if (requirements.length === 0) return null;

  const sections = requirements.map((fr) => {
    const metaParts = [fr.workItemType];
    if (fr.pageModule.trim()) metaParts.push(`Module: ${fr.pageModule.trim()}`);
    const audience = formatAudience(
      fr.affectedAudience,
      fr.affectedAudienceOther,
    );
    if (audience) metaParts.push(`Audience: ${audience}`);
    if (fr.affectedReach) metaParts.push(`Reach: ${fr.affectedReach}`);
    if (fr.affectedEmotion) metaParts.push(`Impact: ${fr.affectedEmotion}`);

    const lines = [
      `### \`${fr.funcReqId}\` — ${block(fr.title)}`,
      `- ${metaParts.join(" · ")}`,
    ];
    const desc = optionalText(fr.description);
    if (desc) lines.push("", desc);
    const screenshots = cleanUrls(fr.screenshotUrls);
    if (screenshots.length > 0) {
      lines.push("", "Screenshots:", ...screenshots.map((u) => `- ${u}`));
    }
    const wireframes = cleanUrls(fr.wireframeUrls);
    if (wireframes.length > 0) {
      lines.push("", "Wireframes:", ...wireframes.map((u) => `- ${u}`));
    }
    return lines.join("\n");
  });

  return `## Linked functional requirements (${requirements.length})\n${sections.join("\n\n")}`;
}

function formatTestCases(
  testCases: BacklogPromptTestCase[],
  testCasesTotal?: number,
): string | null {
  if (testCases.length === 0) return null;

  const ordered = [...testCases].sort((a, b) => {
    const rankA = TEST_STATUS_PRIORITY[a.status.toUpperCase()] ?? 9;
    const rankB = TEST_STATUS_PRIORITY[b.status.toUpperCase()] ?? 9;
    if (rankA !== rankB) return rankA - rankB;
    return a.code.localeCompare(b.code);
  });

  const sections = ordered.map((tc) => {
    const meta = [
      `status: \`${tc.status}\``,
      `priority: \`${tc.priority}\``,
      `platform: \`${tc.platform}\``,
      `suite: ${tc.suite}`,
    ];
    if (tc.feature) meta.push(`feature: ${tc.feature}`);
    if (tc.page) meta.push(`page: ${tc.page}`);

    const lines = [
      `### \`${tc.code}\` — ${block(tc.title)}`,
      `- ${meta.join(" · ")}`,
    ];
    const pre = optionalText(tc.precondition);
    if (pre) lines.push(`- Precondition: ${pre}`);
    const steps = optionalText(tc.steps);
    if (steps) lines.push("", "Steps:", steps);
    const expected = optionalText(tc.expectedResult);
    if (expected) lines.push("", "Expected:", expected);
    const actual = optionalText(tc.actualResult);
    if (actual) lines.push("", "Actual:", actual);
    const remarks = optionalText(tc.remarks);
    if (remarks) lines.push("", "Remarks:", remarks);
    return lines.join("\n");
  });

  const truncationNote =
    testCasesTotal != null && testCasesTotal > ordered.length
      ? `_Note: Showing ${ordered.length} of ${testCasesTotal} linked test cases._\n\n`
      : "";

  return `## Linked test cases (${ordered.length}, failing/blocked first)\n${truncationNote}${sections.join("\n\n")}`;
}

function formatTasks(tasks: BacklogPromptTask[]): string | null {
  if (tasks.length === 0) return null;

  const sections = tasks.map((task) => {
    const meta: string[] = [
      `kind: \`${task.kind}\``,
      `status: \`${task.status}\``,
      `owner: ${formatPerson(task.owner)}`,
    ];
    if (task.sprint) {
      meta.push(`sprint: ${task.sprint.name} (\`${task.sprint.state}\`)`);
    }
    if (task.effortMinutes != null) {
      meta.push(`effort: ${task.effortMinutes} min`);
    }
    if (task.startDate) meta.push(`start: ${task.startDate}`);
    if (task.endDate) meta.push(`due/end: ${task.endDate}`);
    if (task.completedAt) {
      meta.push(`completed: ${formatTimestamp(task.completedAt)}`);
    }
    if (task.sourceTask) {
      meta.push(
        `source task: \`${task.sourceTask.code}\` (${task.sourceTask.kind})`,
      );
    }
    if (task.followUpTasks && task.followUpTasks.length > 0) {
      meta.push(
        `follow-ups: ${task.followUpTasks
          .map((f) => `\`${f.code}\` (${f.kind}, ${f.status})`)
          .join(", ")}`,
      );
    }

    const lines = [
      `### \`${task.code}\` — ${block(task.title)}`,
      `- ${meta.join(" · ")}`,
    ];
    const desc = optionalText(task.description);
    if (desc) lines.push("", desc);
    const links = cleanUrls(task.relatedLinks);
    if (links.length > 0) {
      lines.push("", "Related links:", ...links.map((u) => `- ${u}`));
    }

    const taskMessages = [...(task.messages ?? [])].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    if (taskMessages.length > 0) {
      lines.push(
        "",
        `#### Task discussion (${taskMessages.length})`,
        ...taskMessages.map(
          (msg) =>
            `- **${msg.author.name} (${msg.author.role})** [${formatTimestamp(msg.createdAt)}]: ${msg.body.trim() || "(empty message)"}`,
        ),
      );
    }

    return lines.join("\n");
  });

  return `## Related tasks (${tasks.length})\n${sections.join("\n\n")}`;
}

function formatStatusAndActivityLog(
  statusHistory: BacklogPromptStatusHistoryRow[],
  activity: BacklogPromptActivityRow[],
  taskCodeById: Map<string, string>,
  logsTotal?: number,
): string {
  type LogEntry = {
    ts: number;
    line: string;
  };

  const entries: LogEntry[] = [];

  for (const row of statusHistory) {
    const from = row.fromStatus
      ? `${formatIssueStatusLabel(row.fromStatus)} (\`${row.fromStatus}\`)`
      : "(created)";
    const to = `${formatIssueStatusLabel(row.toStatus)} (\`${row.toStatus}\`)`;
    const note = optionalText(row.note) ? ` — Note: ${row.note!.trim()}` : "";
    entries.push({
      ts: new Date(row.createdAt).getTime(),
      line: `- [${formatTimestamp(row.createdAt)}] **Status** (${row.changedBy.name}): ${from} → ${to}${note}`,
    });
  }

  for (const row of activity) {
    if (NOISY_ACTIVITY_ACTIONS.has(row.action)) continue;
    const taskCode =
      row.targetType === "task" && row.targetId
        ? taskCodeById.get(row.targetId)
        : undefined;
    const scopePrefix = taskCode ? `[${taskCode}] ` : "";
    entries.push({
      ts: new Date(row.createdAt).getTime(),
      line: `- [${formatTimestamp(row.createdAt)}] **Activity** (${row.actor.name}, \`${row.action}\`): ${scopePrefix}${row.summary}`,
    });
  }

  if (entries.length === 0) {
    return "No status changes or activity recorded yet.";
  }

  entries.sort((a, b) => a.ts - b.ts);
  const truncationNote =
    logsTotal != null && logsTotal > entries.length
      ? `_Note: Showing ${entries.length} meaningful entries (total recorded: ${logsTotal})._\n\n`
      : "";
  return `${truncationNote}${entries.map((e) => e.line).join("\n")}`;
}

function formatConversation(
  messages: BacklogPromptMessageRow[],
  messagesTotal?: number,
): string {
  if (messages.length === 0) {
    return "No conversation messages yet.";
  }

  const ordered = [...messages].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const notes: string[] = [];
  if (messagesTotal != null && messagesTotal > ordered.length) {
    notes.push(
      `_Note: Showing the most recent ${ordered.length} of ${messagesTotal} messages._`,
    );
  }
  if (ordered.length >= 10) {
    notes.push(
      "_Tip: This thread is long — read the latest messages carefully as they may override earlier decisions._",
    );
  }

  const header = notes.length > 0 ? `${notes.join("\n")}\n\n` : "";
  const body = ordered
    .map(
      (msg) =>
        `### ${msg.author.name} (${msg.author.role}) — ${formatTimestamp(msg.createdAt)}\n${msg.body.trim() || "(empty message)"}`,
    )
    .join("\n\n");

  return `${header}${body}`;
}

/**
 * Builds a high-signal, paste-ready prompt for an AI coding agent to complete
 * a backlog item (PBI or BUG). Includes definition of done up front, full
 * specifications, source ticket context, linked functional requirements, test
 * cases (failing/blocked first), tasks with their own chat threads, filtered
 * chronological status/activity logs, and the full backlog conversation.
 *
 * Instructions are English; domain content and conversation are kept verbatim.
 */
export function buildBacklogAgentPrompt(item: BacklogAgentPromptInput): string {
  const isBug = item.kind === "BUG";
  const taskCodeById = new Map(item.tasks.map((t) => [t.id, t.code]));

  const goalSection = isBug
    ? `Investigate and fix this bug (\`${item.code}\`). Make the smallest clean change so that following the reproduction steps produces the Expected result. Review the linked test cases, task discussions, status log, and conversation before editing code.`
    : `Implement this product backlog item (\`${item.code}\`). Satisfy the acceptance criteria, linked functional requirements, and any decisions clarified in the task discussions, status log, and conversation below. Keep changes scoped and avoid unrelated refactors.`;

  const optionalSections = [
    formatSourceTicket(item.ticket),
    formatLinkedRequirements(item.linkedRequirements),
    formatTestCases(item.testCases ?? [], item.truncation?.testCasesTotal),
    formatTasks(item.tasks),
  ].filter((section): section is string => section !== null);

  const truncation = item.truncation;
  const taskMsgCount = item.tasks.reduce(
    (sum, t) => sum + (t.messages?.length ?? 0),
    0,
  );
  const truncationNotice =
    truncation?.taskMessagesTotal != null &&
    truncation.taskMessagesTotal > taskMsgCount
      ? `\n_Note: Showing ${taskMsgCount} of ${truncation.taskMessagesTotal} task discussion messages._\n`
      : "";

  const doneChecklist = isBug
    ? `- Following "How to reproduce" yields the Expected result and no longer exhibits Actual result.
- Any failing/blocked test cases listed above are addressed or explained.
- Decisions and clarifications in the status log, task discussions, and conversation are respected.
- Unrelated behavior is unchanged.`
    : `- Every acceptance criterion and linked functional requirement is satisfied.
- Out-of-scope items were not added.
- Decisions and clarifications in the status log, task discussions, and conversation are respected.
- Unrelated behavior is unchanged.`;

  const middle =
    optionalSections.length > 0 ? `\n${optionalSections.join("\n\n")}\n` : "";

  return `You are a coding agent working in this repository.

## Goal
${goalSection}

## Backlog item
${formatMetadata(item)}

## Definition of done (read first)
${formatDefinitionOfDone(item)}

## Specification (source of truth)
Keep the original wording and language. Do not translate unless you need English keywords to search the codebase.

${formatSpecification(item)}
${middle}${truncationNotice}
## Status & activity log (chronological, message noise filtered)
${formatStatusAndActivityLog(
  item.statusHistory,
  item.activity,
  taskCodeById,
  truncation?.logsTotal,
)}

## Backlog conversation (${item.messages.length} ${item.messages.length === 1 ? "message" : "messages"}, chronological)
Later messages may refine, override, or clarify earlier requirements.

${formatConversation(item.messages, truncation?.messagesTotal)}

## Working rules
1. Search the codebase for the feature, routes, components, and services referenced in the title, specification, ticket, test cases, tasks, and conversations. Follow existing repo conventions.
2. Treat the latest clarifications in the conversation, task discussions, and status log as authoritative if they refine earlier text; note any conflicts explicitly.
3. If a field is ${MISSING}, infer only from the other sections. Do not block on missing media links.
4. Keep changes minimal and scoped to \`${item.code}\`. Do not refactor unrelated code.
5. If you add or change user-facing UI text, update all locale files consistently (e.g. \`en\` and \`th\` if present).
6. Run relevant tests, typecheck, and lint before finishing.
7. Report concisely: root cause / approach, files changed, any assumptions or conflicts noticed, checks run, and how QA should verify.

## Done when
${doneChecklist}
`;
}
