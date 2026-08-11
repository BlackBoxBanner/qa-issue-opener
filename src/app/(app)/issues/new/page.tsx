import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getSettingValue } from "@/lib/settings";
import NewIssueForm from "./new-issue-form";

export default async function NewIssuePage() {
  const session = await auth();
  if (session?.user?.role !== "QA") {
    redirect("/issues");
  }

  const [mediaHint, requireMedia] = await Promise.all([
    getSettingValue(
      "default_media_hint",
      "Prefer short video URLs (Loom, Drive, S3, etc.)",
    ),
    getSettingValue("require_media_url", "false"),
  ]);

  return (
    <NewIssueForm
      mediaHint={mediaHint}
      requireMedia={requireMedia === "true"}
    />
  );
}
