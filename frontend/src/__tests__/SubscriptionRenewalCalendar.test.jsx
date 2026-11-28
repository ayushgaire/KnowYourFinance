import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import RecurringBills from "../components/RecurringBills";
import { upcomingBills } from "../utils/financialPlanning";

afterEach(cleanup);

const monthly = [
  { key: "STREAM", description: "Stream", category: "SUBSCRIPTIONS", amount: 10,
    lastDate: "2026-01-31", nextDate: "2026-02-28", count: 3 },
  { key: "MUSIC", description: "Music", category: "SUBSCRIPTIONS", amount: 15,
    lastDate: "2026-01-10", nextDate: "2026-02-10", count: 3 },
  { key: "RENT", description: "Rent", category: "RENT_MORTGAGE", amount: 500,
    lastDate: "2026-01-12", nextDate: "2026-02-12", count: 3 },
  { key: "OLD", description: "Old subscription", category: "SUBSCRIPTIONS", amount: 30,
    lastDate: "2025-12-31", nextDate: "2026-01-31", count: 3 },
];

it("uses the original billing day after February and skips stale predictions", () => {
  const [stream, , , old] = monthly;
  const renewals = upcomingBills([stream, old], "2026-02-01", 100);
  expect(renewals.map(({ date }) => date)).toEqual(["2026-02-28", "2026-03-31", "2026-04-30"]);
});

it("shows only active subscriptions in date order and keeps month changes aligned with estimates", () => {
  const { rerender } = render(<RecurringBills bills={monthly} today="2026-02-01" decisions={{}} />);
  const summary = screen.getByText("Subscription renewal calendar");
  fireEvent.click(summary);
  const calendar = within(summary.parentElement);
  const month = calendar.getByLabelText("Renewal month");
  expect(within(month).getAllByRole("option").map((option) => option.textContent))
    .toEqual(["February 2026", "March 2026", "April 2026"]);
  expect(calendar.getAllByRole("listitem").map((row) => row.querySelector("time").dateTime))
    .toEqual(["2026-02-10", "2026-02-28"]);
  expect(calendar.getByText("$25.00")).toBeTruthy();
  expect(calendar.queryByText("Rent")).toBeNull();
  expect(calendar.queryByText("Old subscription")).toBeNull();

  fireEvent.change(month, { target: { value: "1" } });
  expect(calendar.getAllByRole("listitem").map((row) => row.querySelector("time").dateTime))
    .toEqual(["2026-03-10", "2026-03-31"]);
  rerender(<RecurringBills bills={monthly} today="2026-02-01" decisions={{ MUSIC: "CANCELLED", STREAM: "CANCELLED" }} />);
  expect(calendar.getByText("No estimated renewals for this month.")).toBeTruthy();
});
