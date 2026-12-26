import { z } from "zod";
import {
  refineTicketAudienceOther,
  ticketAffectedAudienceSchema,
  ticketAffectedEmotionSchema,
  ticketAffectedReachSchema,
} from "@/lib/ticket-intake";

const httpUrl = z
  .string()
  .trim()
  .url()
  .refine((v) => v.startsWith("http://") || v.startsWith("https://"), {
    message: "Media must be an http(s) URL",
  });

export const optionalHttpUrl = z.union([z.literal(""), httpUrl]);

const httpUrlArray = z
  .array(httpUrl)
  .max(20)
  .default([])
  .transform((urls) => [...new Set(urls)]);

const ticketIntakeFieldsSchema = {
  requestById: z.string().trim().cuid(),
  recordById: z.string().trim().cuid(),
  affectedAudience: ticketAffectedAudienceSchema,
  affectedAudienceOther: z.string().trim().max(500).default(""),
  affectedReach: ticketAffectedReachSchema,
  affectedEmotion: ticketAffectedEmotionSchema,
  screenshotUrls: httpUrlArray,
  wireframeUrls: httpUrlArray,
  videoUrls: httpUrlArray,
  issueNotes: z.string().trim().max(10_000).default(""),
};

const usernameSchema = z
  .string()
  .trim()
  .min(2)
  .max(32)
  .regex(/^[a-zA-Z0-9._-]+$/, {
    message:
      "Username may only contain letters, numbers, dots, underscores, and hyphens",
  })
  .transform((v) => v.toLowerCase());

export const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(6),
});

const calendarDateField = z
  .union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use YYYY-MM-DD" }),
    z.null(),
  ])
  .optional();

export const issueCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  expectedResult: z.string().trim().min(3).max(10_000),
  actualResult: z.string().trim().min(3).max(10_000),
  reproductionSteps: z.string().trim().min(10).max(10_000),
  scope: z.enum(["BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"]),
  startDate: calendarDateField,
  dueDate: calendarDateField,
  mediaUrls: z
    .array(httpUrl)
    .max(20)
    .default([])
    .transform((urls) => [...new Set(urls)]),
});

const testCaseStatusEnum = z.enum([
  "NOT_RUN",
  "PASS",
  "WARNING",
  "FAIL",
  "SKIP",
  "BLOCKED",
]);

const testCasePriorityEnum = z.enum(["HIGH", "MEDIUM", "LOW"]);
const testCasePlatformEnum = z.enum(["ALL", "DESKTOP", "MOBILE"]);

const testCaseCodeSegmentSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[A-Za-z0-9]+$/, {
    message: "Feature and page may only contain letters and numbers",
  });

const legacyTestCaseCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, {
    message:
      "Code may only contain letters, numbers, dots, underscores, and hyphens",
  });

const backlogItemIdSchema = z.union([
  z.string().cuid(),
  z.string().regex(/^bli_[a-z0-9]+$/i, "Invalid backlog item id"),
]);

export const testCaseCreateSchema = z.object({
  feature: testCaseCodeSegmentSchema,
  page: testCaseCodeSegmentSchema,
  title: z.string().trim().min(1).max(200),
  suite: z.string().trim().min(1).max(80),
  precondition: z.string().trim().max(10_000).default(""),
  steps: z.string().trim().max(10_000).default(""),
  expectedResult: z.string().trim().max(10_000).default(""),
  actualResult: z.string().trim().max(10_000).default(""),
  remarks: z.string().trim().max(10_000).default(""),
  status: testCaseStatusEnum.default("NOT_RUN"),
  priority: testCasePriorityEnum.default("MEDIUM"),
  platform: testCasePlatformEnum.default("ALL"),
  sortOrder: z.number().int().min(0).max(1_000_000).optional(),
  testedAt: z
    .union([z.string().datetime(), z.string().date(), z.null()])
    .optional(),
  issueId: z.string().cuid().nullable().optional(),
  taskId: z.string().cuid().nullable().optional(),
  backlogItemId: backlogItemIdSchema.nullable().optional(),
});

export const testCaseUpdateSchema = z
  .object({
    feature: testCaseCodeSegmentSchema.optional(),
    page: testCaseCodeSegmentSchema.optional(),
    code: legacyTestCaseCodeSchema.optional(),
    title: z.string().trim().min(1).max(200).optional(),
    suite: z.string().trim().min(1).max(80).optional(),
    precondition: z.string().trim().max(10_000).optional(),
    steps: z.string().trim().max(10_000).optional(),
    expectedResult: z.string().trim().max(10_000).optional(),
    actualResult: z.string().trim().max(10_000).optional(),
    remarks: z.string().trim().max(10_000).optional(),
    status: testCaseStatusEnum.optional(),
    priority: testCasePriorityEnum.optional(),
    platform: testCasePlatformEnum.optional(),
    sortOrder: z.number().int().min(0).max(1_000_000).optional(),
    testedAt: z
      .union([z.string().datetime(), z.string().date(), z.null()])
      .optional(),
    issueId: z.string().cuid().nullable().optional(),
    taskId: z.string().cuid().nullable().optional(),
    backlogItemId: backlogItemIdSchema.nullable().optional(),
  })
  .superRefine((value, ctx) => {
    const hasFeature = value.feature !== undefined;
    const hasPage = value.page !== undefined;
    if (hasFeature !== hasPage) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Feature and page must be provided together",
        path: hasFeature ? ["page"] : ["feature"],
      });
    }
  });

export const issueUpdateSchema = issueCreateSchema.partial().extend({
  title: z.string().trim().min(3).max(160).optional(),
  expectedResult: z.string().trim().min(3).max(10_000).optional(),
  actualResult: z.string().trim().min(3).max(10_000).optional(),
  reproductionSteps: z.string().trim().min(10).max(10_000).optional(),
  scope: z
    .enum(["BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"])
    .optional(),
  severity: z
    .enum(["BLOCKER", "MAJOR", "MINOR", "COSMETIC"])
    .nullable()
    .optional(),
  mediaUrls: z
    .array(httpUrl)
    .max(20)
    .transform((urls) => [...new Set(urls)])
    .optional(),
  assigneeId: z.string().cuid().nullable().optional(),
  startDate: calendarDateField,
  dueDate: calendarDateField,
});

export const issueStatusSchema = z.object({
  status: z.enum([
    "OPEN",
    "IN_PROGRESS",
    "DEPLOY_PENDING",
    "READY_TO_SHIP",
    "SENT_BACK_TO_QA",
    "RESOLVED",
    "CLOSED",
    "REOPENED",
  ]),
  note: z.string().trim().max(1000).optional(),
  assigneeId: z.string().cuid().optional().nullable(),
});

export const messageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  username: usernameSchema,
  password: z.string().min(8).max(128),
  role: z.enum(["MEMBER", "ADMIN"]).optional().default("MEMBER"),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  active: z.boolean().optional(),
  role: z.enum(["MEMBER", "ADMIN"]).optional(),
  password: z.string().min(8).max(128).optional(),
});

export const settingSchema = z.object({
  key: z.string().trim().min(1).max(80),
  value: z.string().trim().max(2000),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const apiKeyCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const userPreferencesSchema = z.object({
  theme: z.enum(["system", "light", "dark"]).optional(),
  density: z.enum(["comfortable", "compact"]).optional(),
  locale: z.enum(["en", "th"]).optional(),
  defaultIssueScope: z.enum(["", "mine", "assigned"]).optional(),
  defaultIssueStatus: z
    .enum([
      "",
      "OPEN",
      "IN_PROGRESS",
      "DEPLOY_PENDING",
      "READY_TO_SHIP",
      "SENT_BACK_TO_QA",
      "RESOLVED",
      "CLOSED",
      "REOPENED",
    ])
    .optional(),
  defaultIssueArea: z
    .enum(["", "BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"])
    .optional(),
  mutedNotificationTypes: z
    .array(
      z.enum([
        "ISSUE_CREATED",
        "ISSUE_ACKNOWLEDGED",
        "ISSUE_STATUS_CHANGED",
        "ISSUE_REOPENED",
        "ISSUE_ASSIGNED",
        "CHAT_MESSAGE",
        "TICKET_NEEDS_INFO",
        "TICKET_ACKNOWLEDGED",
        "TICKET_TRIAGED",
        "TASK_QA_FAILED",
        "TASK_QA_PASSED",
        "SPRINT_ASSIGNED",
      ]),
    )
    .optional(),
});

/** Seeded default project uses stable id `prj_default`, not a CUID. */
export const ticketCreateSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(10_000),
    projectId: z.string().trim().min(1).max(64).optional(),
    ...ticketIntakeFieldsSchema,
  })
  .superRefine(refineTicketAudienceOther);

export const ticketUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().min(10).max(10_000).optional(),
    analysisNotes: z.string().trim().max(10_000).optional(),
    status: z.enum(["OPEN", "CANCELLED"]).optional(),
    responseNote: z.string().trim().min(1).max(4000).optional(),
    requestById: z.string().trim().cuid().optional(),
    recordById: z.string().trim().cuid().optional(),
    affectedAudience: ticketAffectedAudienceSchema.optional(),
    affectedAudienceOther: z.string().trim().max(500).optional(),
    affectedReach: ticketAffectedReachSchema.optional(),
    affectedEmotion: ticketAffectedEmotionSchema.optional(),
    screenshotUrls: httpUrlArray.optional(),
    wireframeUrls: httpUrlArray.optional(),
    videoUrls: httpUrlArray.optional(),
    issueNotes: z.string().trim().max(10_000).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.affectedAudience === undefined &&
      data.affectedAudienceOther === undefined
    ) {
      return;
    }
    refineTicketAudienceOther(
      {
        affectedAudience: data.affectedAudience,
        affectedAudienceOther: data.affectedAudienceOther,
      },
      ctx,
    );
  });

export const ticketRequestInfoSchema = z.object({
  message: z.string().trim().min(1).max(4000),
});

/** Complete acknowledgement after an acknowledging session (effort from server timestamps). */
export const ticketAcknowledgeSchema = z.object({}).strict().optional();

export const ticketTriageSchema = z.object({
  ticketType: z.enum(["INCIDENT", "REQUEST"]),
  severity: z.enum(["COSMETIC", "LOW", "MEDIUM", "HIGH", "BLOCKER"]),
  analysisNotes: z.string().trim().max(10_000).default(""),
  userStory: z.string().trim().max(10_000).optional(),
  functionalRequirements: z.string().trim().max(10_000).optional(),
  storyPoints: z.number().int().min(1).max(55).optional(),
  effortEstimateHours: z.number().positive().max(168).optional(),
  reproductionSteps: z.string().trim().max(10_000).optional(),
  expectedResult: z.string().trim().max(10_000).optional(),
  actualResult: z.string().trim().max(10_000).optional(),
  findings: z.string().trim().max(10_000).optional(),
  scope: z
    .enum(["BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"])
    .optional(),
  mediaUrls: z
    .array(httpUrl)
    .max(20)
    .transform((urls) => [...new Set(urls)])
    .optional(),
});

const storyPointsField = z
  .union([z.number().int().min(1).max(55), z.null()])
  .optional();

export const backlogItemCreateSchema = z.object({
  kind: z.enum(["PBI", "BUG"]),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(10_000).optional(),
  epicId: z.string().cuid().nullable().optional(),
  severity: z
    .enum(["COSMETIC", "LOW", "MEDIUM", "HIGH", "BLOCKER"])
    .nullable()
    .optional(),
  userStory: z.string().trim().max(10_000).optional(),
  functionalRequirements: z.string().trim().max(10_000).optional(),
  acceptanceCriteria: z.string().trim().max(10_000).optional(),
  nonFunctionalRequirements: z.string().trim().max(10_000).optional(),
  outOfScope: z.string().trim().max(10_000).optional(),
  storyPoints: storyPointsField,
  effortEstimateHours: z.number().positive().max(168).nullable().optional(),
  reproductionSteps: z.string().trim().max(10_000).optional(),
  expectedResult: z.string().trim().max(10_000).optional(),
  actualResult: z.string().trim().max(10_000).optional(),
  findings: z.string().trim().max(10_000).optional(),
  scope: z
    .enum(["BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"])
    .optional(),
  mediaUrls: z
    .array(httpUrl)
    .max(20)
    .default([])
    .transform((urls) => [...new Set(urls)]),
  linkedRequirementIds: z
    .array(z.string().cuid())
    .max(50)
    .transform((ids) => [...new Set(ids)])
    .optional(),
  reportingEffortMinutes: z.number().int().min(1).max(10_080).optional(),
});

export const backlogItemUpdateSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(10_000).optional(),
  epicId: z.string().cuid().nullable().optional(),
  severity: z
    .enum(["COSMETIC", "LOW", "MEDIUM", "HIGH", "BLOCKER"])
    .nullable()
    .optional(),
  userStory: z.string().trim().max(10_000).optional(),
  functionalRequirements: z.string().trim().max(10_000).optional(),
  acceptanceCriteria: z.string().trim().max(10_000).optional(),
  nonFunctionalRequirements: z.string().trim().max(10_000).optional(),
  outOfScope: z.string().trim().max(10_000).optional(),
  storyPoints: storyPointsField,
  effortEstimateHours: z.number().positive().max(168).nullable().optional(),
  reproductionSteps: z.string().trim().max(10_000).optional(),
  expectedResult: z.string().trim().max(10_000).optional(),
  actualResult: z.string().trim().max(10_000).optional(),
  findings: z.string().trim().max(10_000).optional(),
  scope: z
    .enum(["BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"])
    .optional(),
  mediaUrls: z
    .array(httpUrl)
    .max(20)
    .transform((urls) => [...new Set(urls)])
    .optional(),
  status: z
    .enum([
      "OPEN",
      "IN_PROGRESS",
      "DEPLOY_PENDING",
      "READY_TO_SHIP",
      "SENT_BACK_TO_QA",
      "RESOLVED",
      "CLOSED",
      "REOPENED",
    ])
    .optional(),
  rank: z.number().int().min(1).max(1_000_000).optional(),
  beforeId: backlogItemIdSchema.optional(),
  afterId: backlogItemIdSchema.optional(),
  sprintId: z.string().min(1).nullable().optional(),
  assigneeId: z.string().cuid().nullable().optional(),
});

export const epicCreateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  status: z.enum(["OPEN", "CLOSED"]).optional(),
});

export const epicUpdateSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  status: z.enum(["OPEN", "CLOSED"]).optional(),
});

const affectedAudienceEnum = z.enum([
  "SYSTEM_ADMIN",
  "STORE_STAFF",
  "STORE_OWNER",
  "OTHER",
]);
const affectedReachEnum = z.enum([
  "ONE_PERSON_OR_STORE",
  "SMALL_GROUP",
  "LARGE_GROUP",
  "WIDE_OR_SYSTEM",
]);
const affectedEmotionEnum = z.enum([
  "CALM",
  "MILD_UPSET",
  "ANGRY",
  "CRITICAL",
]);

export const functionalRequirementCreateSchema = z.object({
  funcReqId: z.string().trim().min(1).max(60).optional(),
  workItemType: z.string().trim().min(1).max(80).optional(),
  pageModule: z.string().trim().max(160).optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(10_000).optional(),
  requestById: z.string().cuid().nullable().optional(),
  recordById: z.string().cuid().optional(),
  affectedAudience: affectedAudienceEnum.nullable().optional(),
  affectedAudienceOther: z.string().trim().max(200).optional(),
  affectedReach: affectedReachEnum.nullable().optional(),
  affectedEmotion: affectedEmotionEnum.nullable().optional(),
  screenshotUrls: z
    .array(httpUrl)
    .max(20)
    .default([])
    .transform((urls) => [...new Set(urls)]),
  wireframeUrls: z
    .array(httpUrl)
    .max(20)
    .default([])
    .transform((urls) => [...new Set(urls)]),
  backlogItemId: backlogItemIdSchema.nullable().optional(),
});

export const functionalRequirementUpdateSchema = z.object({
  funcReqId: z.string().trim().min(1).max(60).optional(),
  workItemType: z.string().trim().min(1).max(80).optional(),
  pageModule: z.string().trim().max(160).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(10_000).optional(),
  requestById: z.string().cuid().nullable().optional(),
  recordById: z.string().cuid().optional(),
  affectedAudience: affectedAudienceEnum.nullable().optional(),
  affectedAudienceOther: z.string().trim().max(200).optional(),
  affectedReach: affectedReachEnum.nullable().optional(),
  affectedEmotion: affectedEmotionEnum.nullable().optional(),
  screenshotUrls: z
    .array(httpUrl)
    .max(20)
    .transform((urls) => [...new Set(urls)])
    .optional(),
  wireframeUrls: z
    .array(httpUrl)
    .max(20)
    .transform((urls) => [...new Set(urls)])
    .optional(),
  backlogItemId: backlogItemIdSchema.nullable().optional(),
});

const sprintCalendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use YYYY-MM-DD" });

export const sprintCreateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  goal: z.string().trim().max(2000).optional(),
  startDate: sprintCalendarDate.optional(),
  endDate: sprintCalendarDate.optional(),
});

export const sprintCadenceSchema = z.object({
  startNumber: z.number().int().min(1).max(10_000),
  startDate: sprintCalendarDate,
  endDate: sprintCalendarDate,
  repeatEveryDays: z.number().int().min(1).max(366),
});

export const sprintUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  goal: z.string().trim().max(2000).optional(),
  startDate: sprintCalendarDate.optional(),
  endDate: sprintCalendarDate.optional(),
});

export const sprintCloseSchema = z.object({
  unfinished: z.enum(["backlog", "planned_sprint"]).default("backlog"),
  targetSprintId: z.string().min(1).optional(),
});

export const sprintItemsSchema = z.object({
  itemIds: z.array(z.string().min(1)).min(1).max(200),
});

export const taskCreateSchema = z.object({
  title: z.string().trim().max(160).optional(),
  description: z.string().trim().max(10_000).optional(),
  relatedLinks: z.array(httpUrl).max(20).optional(),
  startDate: calendarDateField,
  kind: z.enum(["DEV", "QA", "PM"]).optional(),
  ownerId: z.string().trim().min(1).nullable().optional(),
  allowMultiple: z.boolean().optional(),
  status: z
    .enum(["TODO", "IN_PROGRESS", "IN_QA", "FAILED_QA", "DONE", "CANCELLED"])
    .optional(),
});

export const taskBatchCreateSchema = z.object({
  tasks: z.array(taskCreateSchema).min(1).max(20),
});

export const taskUpdateSchema = z.object({
  title: z.string().trim().max(160).optional(),
  description: z.string().trim().max(10_000).optional(),
  relatedLinks: z.array(httpUrl).max(20).optional(),
  startDate: calendarDateField,
  endDate: calendarDateField,
  effortMinutes: z.number().int().positive().max(10_080).optional(),
  developerEffortHours: z.number().positive().max(168).optional(),
  ownerId: z.string().trim().min(1).nullable().optional(),
});

export const taskCompleteSchema = z.object({
  effortMinutes: z.number().int().positive().max(10_080),
});

export const taskSendToQaSchema = z.object({
  effortMinutes: z.number().int().positive().max(10_080),
  note: z.string().trim().max(4000).optional(),
  title: z.string().trim().max(160).optional(),
});

export const taskResendToDevSchema = z.object({
  qaEffortMinutes: z.number().int().positive().max(10_080),
  note: z.string().trim().min(1).max(4000),
});

export const taskStatusSchema = z.object({
  status: z.enum([
    "TODO",
    "IN_PROGRESS",
    "IN_QA",
    "FAILED_QA",
    "DONE",
    "CANCELLED",
  ]),
  effortMinutes: z.number().int().positive().max(10_080).optional(),
  developerEffortHours: z.number().positive().max(168).optional(),
  qaEffortMinutes: z.number().int().positive().max(10_080).optional(),
  qaEffortHours: z.number().positive().max(168).optional(),
  note: z.string().trim().max(4000).optional(),
});

export const taskQaHandoffSchema = z.object({
  developerEffortHours: z.number().positive().max(168).optional(),
});

export const taskQaResultSchema = z
  .object({
    result: z.enum(["pass", "fail"]),
    qaEffortHours: z.number().positive().max(168).optional(),
    qaEffortMinutes: z.number().int().positive().max(10_080).optional(),
    note: z.string().trim().max(4000).optional(),
  })
  .refine(
    (value) => value.qaEffortHours != null || value.qaEffortMinutes != null,
    { message: "QA effort is required" },
  );

export const releaseCreateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  releaseDate: sprintCalendarDate.optional(),
  status: z.enum(["PLANNED", "SHIPPED", "CANCELLED"]).optional(),
});

export const releaseUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  releaseDate: sprintCalendarDate.optional(),
  status: z.enum(["PLANNED", "SHIPPED", "CANCELLED"]).optional(),
});

export const projectCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  key: z
    .string()
    .trim()
    .min(1)
    .max(10)
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z][A-Z0-9]{0,9}$/.test(v), {
      message:
        "Project key must be 1–10 characters: start with a letter, then letters or digits",
    }),
  description: z.string().trim().max(2000).optional(),
});

export const projectUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(2000).optional(),
    status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.status !== undefined,
    { message: "Nothing to update" },
  );

export const releaseAssignSchema = z
  .object({
    taskIds: z.array(z.string().min(1)).max(200).optional(),
    backlogItemIds: z.array(z.string().min(1)).max(200).optional(),
  })
  .refine(
    (data) =>
      (data.taskIds?.length ?? 0) + (data.backlogItemIds?.length ?? 0) > 0,
    { message: "Choose at least one task or backlog item" },
  );
