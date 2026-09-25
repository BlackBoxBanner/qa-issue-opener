import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getSettingValue } from "@/lib/settings";
import { listOpenFeatureRequestsForPicker } from "@/lib/services/feature-requests";
import { PageLoading } from "@/components/page-loading";
import NewIssueForm from "./new-issue-form";

export default function NewIssuePage() {
  return (
    <Suspense fallback={<PageLoading label="Loading new issue form" rows={3} />}>
      <NewIssueContent />
    </Suspense>
  );
}

async function NewIssueContent() {
  const session = await auth();
  if (session?.user?.role !== "QA") {
    redirect("/issues");
  }

  const [mediaHint, requireMedia, featureRequests] = await Promise.all([
    getSettingValue(
      "default_media_hint",
      "Prefer short video URLs (Loom, Drive, S3, etc.)",
    ),
    getSettingValue("require_media_url", "false"),
    listOpenFeatureRequestsForPicker(),
  ]);

  return (
    <NewIssueForm
      mediaHint={mediaHint}
      requireMedia={requireMedia === "true"}
      featureRequests={featureRequests}
    />
  );
}
