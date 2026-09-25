import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageLoading } from "@/components/page-loading";
import NewFeatureRequestForm from "./new-feature-request-form";

export default function NewFeatureRequestPage() {
  return (
    <Suspense
      fallback={
        <PageLoading label="Loading new feature request form" rows={2} />
      }
    >
      <NewFeatureRequestContent />
    </Suspense>
  );
}

async function NewFeatureRequestContent() {
  const session = await auth();
  const role = session?.user?.role;
  if (role !== "DEVELOPER" && role !== "ADMIN") {
    redirect("/feature-requests");
  }
  return <NewFeatureRequestForm />;
}
