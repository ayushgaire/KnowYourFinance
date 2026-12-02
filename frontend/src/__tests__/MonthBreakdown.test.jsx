import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import MonthBreakdown from "../components/MonthBreakdown";
import { monthBreakdown, rangeBreakdown } from "../utils/monthBreakdown";

const rows = [
  { id: 1, date: "2026-04-02", type: "INCOME", category: "INCOME", amount: 2450, description: "PAYROLL" },
  { id: 2, date: "2026-04-21", type: "EXPENSE", category: "OTHER", amount: 2950, description: "Zelle to Nirmala" },
  { id: 3, date: "2026-04-05", type: "EXPENSE", category: "DINING", amount: 12.5, description: "Purchase authorized on 04/04 Chipotle 2231 Marshall MN S1234567890 Card 6067" },
  { id: 4, date: "2026-04-07", type: "EXPENSE", category: "TRANSFER", amount: 2246.82, description: "Online Transfer to Card" },
  { id: 5, date: "2026-03-30", type: "EXPENSE", category: "DINING", amount: 99, description: "March row" },
];

afterEach(() => cleanup());

describe("month breakdown", () => {
  it("adds up the same way as the dashboard and leaves transfers out", () => {
    const data = monthBreakdown(rows, 2026, 4);
    expect(data.income.total).toBe(2450);
    expect(data.expenses.total).toBe(2962.5);
    expect(data.net).toBe(-512.5);
    expect(data.expenses.groups.map((g) => g.category)).toEqual(["OTHER", "DINING"]);
    expect(data.transferTotal).toBe(2246.82);
  });

  it("opens a category to show its transactions", () => {
    render(<MonthBreakdown transactions={rows} from={{ year: 2026, month: 4 }} to={{ year: 2026, month: 4 }} onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "What made up April 2026" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Dining/ }));
    expect(screen.getByText("Chipotle 2231")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /1 transfer .* not counted/ }));
    expect(screen.getByText("Online Transfer to Card")).toBeTruthy();
  });
});

describe("a run of months", () => {
  it("adds up every month in the range and shows the monthly average", () => {
    const data = rangeBreakdown(rows, "2026-03", "2026-04");
    expect(data.expenses.total).toBe(3061.5);
    render(<MonthBreakdown transactions={rows} from={{ year: 2026, month: 3 }} to={{ year: 2026, month: 4 }} onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "What made up March to April 2026" })).toBeTruthy();
    expect(screen.getByText(/Per month on average/).textContent).toContain("$1,530.75");
  });

  it("names a range that crosses years in full", () => {
    render(<MonthBreakdown transactions={rows} from={{ year: 2025, month: 12 }} to={{ year: 2026, month: 4 }} onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "What made up December 2025 to April 2026" })).toBeTruthy();
  });
});
