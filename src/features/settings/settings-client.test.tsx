import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/i18n/locale-provider";
import en from "@/i18n/messages/en";
import { SettingsClient } from "@/features/settings/settings-client";
import { DEFAULT_USER_PREFERENCES, type UserPreferences } from "@/lib/user-preferences";

let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    replace: vi.fn(),
    push: vi.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    update: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/components/theme-sync", () => ({
  applyAppearance: vi.fn(),
}));

const baseUser = {
  id: "user-1",
  name: "Alex QA",
  username: "alex",
  role: "QA",
};

function renderSettings(prefs?: Partial<UserPreferences>, tab?: string) {
  mockSearchParams = new URLSearchParams(tab ? { tab } : undefined);
  const merged: UserPreferences = {
    ...DEFAULT_USER_PREFERENCES,
    ...prefs,
  };
  return render(
    <LocaleProvider initialLocale="en" initialMessages={en}>
      <SettingsClient user={baseUser} preferences={merged} />
    </LocaleProvider>,
  );
}

describe("SettingsClient", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        keys: [],
        preferences: DEFAULT_USER_PREFERENCES,
      }),
    }) as unknown as typeof fetch;
  });

  it("renders four underline tabs and switches between sections", () => {
    renderSettings();
    expect(screen.getByRole("tab", { name: /General/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Notifications/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Issue defaults/i })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Security & API/i })).toBeTruthy();

    // General is active by default
    expect(screen.getByLabelText("Display name")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /Notifications/i }));
    expect(screen.getByText("Issues & chat")).toBeTruthy();
    expect(screen.getByText("Tickets")).toBeTruthy();
    expect(screen.getByText("QA & tasks")).toBeTruthy();
    expect(screen.getByText("Sprints")).toBeTruthy();
  });

  it("enables Save name only when display name changes", () => {
    renderSettings();
    const saveBtn = screen.getByRole("button", { name: "Save name" });
    expect((saveBtn as HTMLButtonElement).disabled).toBe(true);

    const input = screen.getByLabelText("Display name");
    fireEvent.change(input, { target: { value: "Alex Updated" } });
    expect((saveBtn as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getAllByText("Unsaved").length).toBeGreaterThan(0);
  });

  it("shows grouped notification counts and supports Mute all / Enable all", () => {
    renderSettings(
      { mutedNotificationTypes: ["ISSUE_CREATED", "SPRINT_ASSIGNED"] },
      "notifications",
    );
    expect(screen.getByText("10 of 12 enabled")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Mute all" }));
    expect(screen.getByText("0 of 12 enabled")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Enable all" }));
    expect(screen.getByText("12 of 12 enabled")).toBeTruthy();
  });

  it("shows live preview chips on Issue defaults and resets to all", () => {
    renderSettings(
      {
        defaultIssueScope: "mine",
        defaultIssueStatus: "IN_PROGRESS",
        defaultIssueArea: "BACKEND",
      },
      "defaults",
    );
    const preview = screen.getByText(/Opening Issues shows/i).parentElement!;
    expect(within(preview).getByText("My issues")).toBeTruthy();
    expect(within(preview).getByText("In Progress")).toBeTruthy();
    expect(within(preview).getByText("Backend")).toBeTruthy();

    const resetBtn = screen.getByRole("button", { name: "Reset to all" });
    expect((resetBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(resetBtn);
    expect(screen.getByText("All issues (no filter applied)")).toBeTruthy();
  });

  it("shows inline password mismatch warning and keeps MCP guide collapsed with Copy config label", async () => {
    renderSettings(undefined, "security");
    const submitBtn = screen.getByRole("button", { name: "Change password" });
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "old-secret-1" },
    });
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "new-secret-1" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "different-1" },
    });
    expect(screen.getByText("Passwords do not match.")).toBeTruthy();
    expect((submitBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "new-secret-1" },
    });
    expect((submitBtn as HTMLButtonElement).disabled).toBe(false);

    // MCP setup guide starts collapsed, expands with Copy config label
    const toggle = screen.getByRole("button", { name: /Show setup guide/i });
    fireEvent.click(toggle);
    const panel = screen.getByRole("tabpanel");
    expect(
      within(panel).getByRole("button", { name: "Copy config" }),
    ).toBeTruthy();
  });
});
