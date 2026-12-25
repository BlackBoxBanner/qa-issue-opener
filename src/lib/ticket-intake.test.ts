import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { ticketIntakeMediaUrls } from "./ticket-intake";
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
});
