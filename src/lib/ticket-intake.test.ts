import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  suggestSeverityFromIntake,
  ticketIntakeMediaUrls,
} from "./ticket-intake";
import { ticketCreateSchema } from "./validators";

const baseIntake = {
  requestById: "clxxxxxxxxxxxxxxxxxxxxxxxxx",
  recordById: "clxxxxxxxxxxxxxxxxxxxxxxxxx",
  affectedAudience: "STORE_STAFF" as const,
  affectedAudienceOther: "",
  affectedReach: "SMALL_GROUP" as const,
  affectedEmotion: "CALM" as const,
  screenshotUrls: [] as string[],
  wireframeUrls: [] as string[],
  videoUrls: [] as string[],
  issueNotes: "",
};

describe("ticket intake", () => {
  it("collects non-empty media urls for backlog triage", () => {
    const urls = ticketIntakeMediaUrls({
      screenshotUrls: [
        "https://example.com/a.png",
        "https://example.com/b.png",
      ],
      wireframeUrls: [],
      videoUrls: ["https://example.com/v.mp4"],
    });
    assert.deepEqual(urls, [
      "https://example.com/a.png",
      "https://example.com/b.png",
      "https://example.com/v.mp4",
    ]);
  });

  it("requires audience other text when OTHER is selected", () => {
    const fail = ticketCreateSchema.safeParse({
      title: "Valid title",
      description: "Ten chars min",
      projectId: "prj_default",
      ...baseIntake,
      affectedAudience: "OTHER",
      affectedAudienceOther: "",
    });
    assert.equal(fail.success, false);

    const ok = ticketCreateSchema.safeParse({
      title: "Valid title",
      description: "Ten chars min",
      projectId: "prj_default",
      ...baseIntake,
      affectedAudience: "OTHER",
      affectedAudienceOther: "Partner API consumers",
    });
    assert.equal(ok.success, true);
  });

  it("suggests severity from impact intake signals", () => {
    assert.equal(suggestSeverityFromIntake({}), "");
    assert.equal(
      suggestSeverityFromIntake({
        affectedAudience: "STORE_STAFF",
        affectedReach: "ONE_PERSON_OR_STORE",
        affectedEmotion: "CALM",
      }),
      "LOW",
    );
    assert.equal(
      suggestSeverityFromIntake({
        affectedAudience: "STORE_STAFF",
        affectedReach: "SMALL_GROUP",
        affectedEmotion: "MILD_UPSET",
      }),
      "MEDIUM",
    );
    assert.equal(
      suggestSeverityFromIntake({
        affectedAudience: "STORE_OWNER",
        affectedReach: "LARGE_GROUP",
        affectedEmotion: "ANGRY",
      }),
      "HIGH",
    );
    assert.equal(
      suggestSeverityFromIntake({
        affectedAudience: "STORE_OWNER",
        affectedReach: "ONE_PERSON_OR_STORE",
        affectedEmotion: "CRITICAL",
      }),
      "BLOCKER",
    );
    assert.equal(
      suggestSeverityFromIntake({
        affectedAudience: "SYSTEM_ADMIN",
        affectedReach: "WIDE_OR_SYSTEM",
        affectedEmotion: "ANGRY",
      }),
      "BLOCKER",
    );
  });
});
