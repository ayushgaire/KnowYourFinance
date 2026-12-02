import { describe, expect, it } from "vitest";
import {
  goalProgress, spendingAlerts, spendingCuts, summarizeHistory,
} from "../utils/financialPlanning";

const expense = (date, amount, category = "DINING", description = "Cafe") =>
  ({ date, amount, category, description, type: "EXPENSE" });

describe("financial planning", () => {
  it("excludes transfers and future rows, and caps realistic cuts below an oversized target", () => {
    const history = summarizeHistory([
      expense("2026-09-01", "400.00"),
      expense("2026-11-26", "20.25"),
      expense("2026-11-26", "500.00", "TRANSFER"),
      expense("2026-11-28", "900.00"),
      expense("2026-11-26", "800.00", "RENT_MORTGAGE"),
    ], "2026-11-27");
    expect(history.yesterdaySpending).toBe(82025);
    expect(history.recentExpenses).toBe(122025);
    expect(spendingCuts(history, 20000)).toEqual([{ category: "DINING", monthly: 14491, savings: 3622 }]);
    expect(spendingCuts(history, 200)[0].savings).toBe(200);
  });

  it("flags a recent duplicate and a possible subscription price change once", () => {
    const rows = [
      expense("2026-09-24", 10, "SUBSCRIPTIONS", "Music"),
      expense("2026-10-24", 10, "SUBSCRIPTIONS", "Music"),
      expense("2026-11-24", 13, "SUBSCRIPTIONS", "Music"),
      ...Array.from({ length: 3 }, () => expense("2026-11-26", 15)),
      expense("2026-11-26", 5, "SUBSCRIPTIONS", "Single subscription"),
    ];
    expect(spendingAlerts(rows, "2026-11-27")).toEqual([
      "Possible duplicate: Cafe on 2026-11-26.",
      "Possible subscription price increase: Music on 2026-11-24.",
    ]);
  });
  it("rounds a required contribution up and distinguishes a completed or overdue goal", () => {
    const goal = { savedAmount: 25, targetAmount: 100, deadline: "2026-12-27" };
    expect(goalProgress(goal, "2026-11-27", 10000)).toEqual({
      percentage: 25, remaining: 7500, required: 7500, estimatedDate: "2026-12-20", feasible: true,
    });
    expect(goalProgress(goal, "2026-12-27", 10000).required).toBeNull();
    expect(goalProgress({ ...goal, savedAmount: 100 }, "2026-12-28", null).required).toBe(0);
  });
});
