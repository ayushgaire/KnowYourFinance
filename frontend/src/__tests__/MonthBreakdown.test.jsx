import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import MonthBreakdown from "../components/MonthBreakdown";
import { monthBreakdown } from "../utils/monthBreakdown";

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
    render(<MonthBreakdown transactions={rows} year={2026} month={4} onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: "What made up April 2026" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Dining/ }));
    expect(screen.getByText("Chipotle 2231")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /1 transfer .* not counted/ }));
    expect(screen.getByText("Online Transfer to Card")).toBeTruthy();
  });
});
