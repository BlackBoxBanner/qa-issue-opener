import { z } from "zod";

const httpUrl = z
  .string()
  .trim()
  .url()
  .refine((v) => v.startsWith("http://") || v.startsWith("https://"), {
    message: "Media must be an http(s) URL",
  });

const usernameSchema = z
  .string()
  .trim()
  .min(2)
  .max(32)
  .regex(/^[a-zA-Z0-9._-]+$/, {
    message: "Username may only contain letters, numbers, dots, underscores, and hyphens",
  })
  .transform((v) => v.toLowerCase());

export const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(6),
});

const calendarDateField = z
  .union([
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Use YYYY-MM-DD" }),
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
  scope: z.enum(["BACKEND", "STOREFRONT", "VENDOR", "ADMIN", "OTHER"]).optional(),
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
  role: z.enum(["QA", "DEVELOPER", "ADMIN", "PM"]),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  active: z.boolean().optional(),
  role: z.enum(["QA", "DEVELOPER", "ADMIN", "PM"]).optional(),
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
      ]),
    )
    .optional(),
});
