import { Suspense } from "react";
import { Bug } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import LoginPage from "./page-client";

function LoginFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,_#dbe7f5_0%,_#f8fafc_50%,_#eef2f7_100%)] px-4">
      <Card className="w-full max-w-md" aria-busy="true" aria-label="Loading sign in">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Bug className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">QA Issue Opener</CardTitle>
          <CardDescription>Preparing sign-in…</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
            <div className="h-10 w-full animate-pulse rounded-md bg-slate-100" />
          </div>
          <div className="space-y-2">
            <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
            <div className="h-10 w-full animate-pulse rounded-md bg-slate-100" />
          </div>
          <div className="h-10 w-full animate-pulse rounded-md bg-slate-200" />
        </CardContent>
      </Card>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginPage />
    </Suspense>
  );
}
