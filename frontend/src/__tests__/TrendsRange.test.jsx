import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import TrendsChart from "../components/TrendsChart";

vi.mock("../api", () => ({
  getTrends: vi.fn(async () => [
    { year: 2026, month: 1, totalIncome: 100, totalExpenses: 50, netSavings: 50 },
    { year: 2026, month: 2, totalIncome: 100, totalExpenses: 60, netSavings: 40 },
    { year: 2026, month: 3, totalIncome: 100, totalExpenses: 70, netSavings: 30 },
  ]),
}));

const rows = [
  { id: 1, date: "2026-01-05", type: "EXPENSE", category: "DINING", amount: 50, description: "Jan" },
  { id: 2, date: "2026-02-05", type: "EXPENSE", category: "DINING", amount: 60, description: "Feb" },
  { id: 3, date: "2026-03-05", type: "EXPENSE", category: "DINING", amount: 70, description: "Mar" },
];

afterEach(() => cleanup());

it("shows all months together and lets a range be chosen", async () => {
  render(<TrendsChart refreshKey={0} transactions={rows} />);
  fireEvent.click(await screen.findByRole("button", { name: "All months" }));
  expect(screen.getByRole("heading", { name: "What made up January to March 2026" })).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Feb" }));
  expect(screen.getByRole("heading", { name: "What made up February 2026" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mar" }), { shiftKey: true });
  expect(screen.getByRole("heading", { name: "What made up February to March 2026" })).toBeTruthy();

  fireEvent.change(screen.getByLabelText(/^From/), { target: { value: "0" } });
  expect(screen.getByRole("heading", { name: "What made up January to March 2026" })).toBeTruthy();
});
