import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/status-badge";
import { LocaleProvider } from "@/i18n/locale-provider";
import en from "@/i18n/messages/en";
import { createIssueFieldError } from "@/lib/create-issue-validation";

function renderWithLocale(node: ReactNode) {
  return render(
    <LocaleProvider initialLocale="en" initialMessages={en}>
      {node}
    </LocaleProvider>,
  );
}

describe("StatusBadge", () => {
  it("shows the status label and a color mark", () => {
    renderWithLocale(<StatusBadge status="RESOLVED" />);
    expect(screen.getByText("Resolved")).toBeTruthy();
    const mark = document.querySelector("[aria-hidden]");
    expect(mark).toBeTruthy();
  });
});

describe("ConfirmDialog", () => {
  it("shows the confirm title when open", () => {
    renderWithLocale(
      <ConfirmDialog
        open
        title="Delete issue"
        description="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onOpenChange={() => undefined}
        onConfirm={() => undefined}
      />,
    );
    expect(screen.getByText("Delete issue")).toBeTruthy();
    expect(screen.getByText("Delete")).toBeTruthy();
  });
});

describe("createIssueFieldError", () => {
  it("asks for a scope before media", () => {
    expect(
      createIssueFieldError({
        scope: "",
        mediaCount: 0,
        requireMedia: true,
      }),
    ).toBe("chooseScope");
  });
});
