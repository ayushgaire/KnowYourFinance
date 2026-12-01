import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import TransactionList from "../components/TransactionList";

const api = vi.hoisted(() => ({
  listTransactions: vi.fn(), updateTransaction: vi.fn(), deleteTransaction: vi.fn(), joinSplit: vi.fn(),
  splitTransaction: vi.fn(), listRules: vi.fn(), saveRule: vi.fn(), deleteRule: vi.fn(), addTransaction: vi.fn(),
}));
vi.mock("../api", () => api);

const rows = [
  { id: 1, date: "2026-11-01", description: "AAA", amount: 10, type: "EXPENSE", category: "OTHER" },
  { id: 2, date: "2026-11-02", description: "BBB", amount: 20, type: "EXPENSE", category: "OTHER" },
];

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  api.listTransactions.mockResolvedValue(rows);
  api.listRules.mockResolvedValue([]);
});
afterEach(() => cleanup());

describe("sorting from the keyboard", () => {
  it("keeps the same button on screen after it is used, so focus is not lost", async () => {
    render(<TransactionList refreshKey={0} onUploadClick={() => {}} onAddClick={() => {}} />);
    const before = await screen.findByRole("button", { name: /Sort by Amount/ });
    before.focus();
    fireEvent.click(before);
    const after = screen.getByRole("button", { name: /Sort by Amount/ });
    expect(after).toBe(before);
    expect(document.activeElement).toBe(after);
  });

  it("says a column that is not the sort column is not sorted", async () => {
    render(<TransactionList refreshKey={0} onUploadClick={() => {}} onAddClick={() => {}} />);
    await screen.findByRole("button", { name: /Sort by Amount/ });
    expect(screen.getByRole("button", { name: "Sort by Amount, not sorted" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Sort by Date, currently/ })).toBeTruthy();
  });
});
