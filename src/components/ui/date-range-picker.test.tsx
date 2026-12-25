import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { LocaleProvider } from "@/i18n/locale-provider";
import en from "@/i18n/messages/en";

function renderWithLocale(node: ReactNode) {
  return render(
    <LocaleProvider initialLocale="en" initialMessages={en}>
      {node}
    </LocaleProvider>,
  );
}

afterEach(() => {
  cleanup();
});

describe("DateRangePicker", () => {
  it("shows the selected start and end dates", () => {
    renderWithLocale(
      <DateRangePicker
        start="2026-12-29"
        end="2027-01-11"
        onChange={() => undefined}
      />,
    );
    expect(screen.getByRole("button").textContent).toContain("29 Dec 2026");
    expect(screen.getByRole("button").textContent).toContain("11 Jan 2027");
  });

  it("fills a 14-day window from the first click, then accepts an end date", () => {
    const onChange = vi.fn();
    renderWithLocale(
      <DateRangePicker
        start="2026-12-29"
        end="2027-01-11"
        defaultLengthDays={14}
        onChange={onChange}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /29 Dec 2026 → 11 Jan 2027/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "5 January 2027" }));
    expect(onChange).toHaveBeenCalledWith({
      start: "2027-01-05",
      end: "2027-01-18",
    });

    fireEvent.click(screen.getByRole("button", { name: "12 January 2027" }));
    expect(onChange).toHaveBeenLastCalledWith({
      start: "2027-01-05",
      end: "2027-01-12",
    });
  });

  it("sets the full range from one start click when length is fixed", () => {
    const onChange = vi.fn();
    renderWithLocale(
      <DateRangePicker
        start="2026-12-29"
        end="2027-01-11"
        fixedLengthDays={14}
        onChange={onChange}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /29 Dec 2026 → 11 Jan 2027/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "1 December 2026" }));
    expect(onChange).toHaveBeenCalledWith({
      start: "2026-12-01",
      end: "2026-12-14",
    });
  });
});
