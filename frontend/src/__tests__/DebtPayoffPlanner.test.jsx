import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import DebtPayoffPlanner from "../components/DebtPayoffPlanner";
import { comparePayoffPlans } from "../utils/debtPayoff";

afterEach(cleanup);

const debts = [
  { id: "small", balance: 10000, apr: 0, minimum: 2000 },
  { id: "expensive", balance: 20000, apr: 1200, minimum: 2000 },
];

it("compares priority, minimums, interest, and same-month payment rollover", () => {
  expect(comparePayoffPlans(debts, 6000)).toEqual({
    monthlyPayment: 10000,
    snowball: {
      months: 4,
      interestCents: 491,
      payoffOrder: [{ id: "small", month: 2 }, { id: "expensive", month: 4 }],
    },
    avalanche: {
      months: 4,
      interestCents: 365,
      payoffOrder: [{ id: "expensive", month: 3 }, { id: "small", month: 4 }],
    },
  });
  expect(debts[1].balance).toBe(20000);
});

it("rounds monthly interest to the cent and caps the final payment at the balance", () => {
  const result = comparePayoffPlans([{ id: 1, balance: 50, apr: 1200, minimum: 100 }], 0);
  expect(result.avalanche).toEqual({
    months: 1, interestCents: 1, payoffOrder: [{ id: 1, month: 1 }],
  });
});

it("returns no payoff estimate if the payments only cover interest", () => {
  const result = comparePayoffPlans([{ id: 1, balance: 10000, apr: 1200, minimum: 100 }], 0);
  expect(result.snowball).toEqual({ months: null, interestCents: null, payoffOrder: [] });
});

it("compares two entered debts and clears stale results when the payment changes", () => {
  render(<DebtPayoffPlanner />);
  fireEvent.click(screen.getByText("Debt payoff planner", { selector: "summary" }));
  fireEvent.click(screen.getByRole("button", { name: "Add debt" }));

  for (const [index, balance, apr] of [[1, "100", "0"], [2, "200", "12"]]) {
    const debt = within(screen.getByRole("group", { name: `Debt ${index}` }));
    fireEvent.change(debt.getByLabelText("Balance ($)"), { target: { value: balance } });
    fireEvent.change(debt.getByLabelText("APR (%)"), { target: { value: apr } });
    fireEvent.change(debt.getByLabelText("Monthly minimum ($)"), { target: { value: "20" } });
  }

  const extraPayment = screen.getByLabelText("Extra each month ($)");
  fireEvent.change(extraPayment, { target: { value: "60" } });
  fireEvent.click(screen.getByRole("button", { name: "Compare payoff plans" }));
  expect(screen.getByText("$4.91")).toBeTruthy();
  expect(screen.getByText("$3.65")).toBeTruthy();
  fireEvent.change(extraPayment, { target: { value: "70" } });
  expect(screen.queryByRole("heading", { name: "Avalanche" })).toBeNull();
});
