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
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--login-glow)_0%,var(--bg)_55%,var(--surface)_100%)] px-4">
      <Card
        className="w-full max-w-md"
        aria-busy="true"
        aria-label="Loading sign in"
      >
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--warning-soft)] text-[var(--warning-ink)]">
            <Bug className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">QA Issue Opener</CardTitle>
          <CardDescription>Preparing sign-in…</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="h-4 w-20 animate-pulse rounded bg-[var(--surface)]" />
            <div className="h-10 w-full animate-pulse rounded-md bg-[var(--surface)]" />
          </div>
          <div className="space-y-2">
            <div className="h-4 w-20 animate-pulse rounded bg-[var(--surface)]" />
            <div className="h-10 w-full animate-pulse rounded-md bg-[var(--surface)]" />
          </div>
          <div className="h-10 w-full animate-pulse rounded-md bg-[var(--hover)]" />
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
