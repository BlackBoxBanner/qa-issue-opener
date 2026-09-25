import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { DetailLoading } from "@/components/page-loading";
import { getFeatureRequestDetail } from "@/lib/services/feature-requests";
import { ServiceError } from "@/lib/services/errors";
import type { AppRole } from "@/lib/types";
import { FeatureRequestDetailClient } from "./feature-request-detail-client";

export default function FeatureRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <FeatureRequestContent params={params} />
    </Suspense>
  );
}

async function FeatureRequestContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const user = session!.user;
  const { id } = await params;

  try {
    const featureRequest = await getFeatureRequestDetail(
      {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role as AppRole,
      },
      id,
    );

    return (
      <FeatureRequestDetailClient
        key={`${featureRequest.id}-${featureRequest.updatedAt}`}
        featureRequest={featureRequest}
        userRole={user.role as AppRole}
      />
    );
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
