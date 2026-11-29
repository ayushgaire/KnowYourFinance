import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SavingsGoals from "../components/SavingsGoals";
import { saveGoal } from "../api";

vi.mock("../api", () => ({ saveGoal: vi.fn(), removeGoal: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

function enter(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillEstimate(expenses, months, saved, contribution) {
  fireEvent.click(screen.getByText("Emergency fund planner", { selector: "summary" }));
  enter("Essential expenses per month ($)", expenses);
  enter("Months of expenses to cover", months);
  enter("Emergency savings already set aside ($)", saved);
  enter("Planned monthly contribution ($, optional)", contribution);
}

it("calculates a cent-accurate gap and rounds the contribution timeline up", () => {
  render(<SavingsGoals goals={[]} today="2026-11-28" monthlyCashFlow={null} onChange={vi.fn()} />);
  fillEstimate("100.11", "3", "50.05", "50");

  expect(screen.getByText("$300.33")).toBeTruthy();
  expect(screen.getByText("$250.28")).toBeTruthy();
  expect(screen.getByText("6 months")).toBeTruthy();
  enter("Emergency savings already set aside ($)", "400");
  expect(screen.getByText("Your current savings cover this target.")).toBeTruthy();
  expect(screen.queryByText("6 months")).toBeNull();
  expect(saveGoal).not.toHaveBeenCalled();
});

it("protects an existing draft and only saves the prefilled target after explicit submission", async () => {
  const onChange = vi.fn();
  saveGoal.mockResolvedValue({ id: "new-goal", deadline: "2027-06-01" });
  render(<SavingsGoals goals={[]} today="2026-11-28" monthlyCashFlow={null} onChange={onChange} />);
  fireEvent.click(screen.getByText("Add savings goal", { selector: "summary" }));
  enter("Goal name", "Vacation");
  fillEstimate("1000", "3", "500", "250");

  const useTarget = screen.getByRole("button", { name: "Use target in a savings goal" });
  expect(useTarget.disabled).toBe(true);
  expect(screen.getByLabelText("Goal name").value).toBe("Vacation");
  fireEvent.click(screen.getByRole("button", { name: "Cancel draft" }));
  fireEvent.click(useTarget);
  expect(screen.getByLabelText("Goal name").value).toBe("Emergency fund");
  expect(screen.getByLabelText("Target amount").value).toBe("3000.00");
  expect(screen.getByLabelText("Already saved").value).toBe("500.00");
  expect(saveGoal).not.toHaveBeenCalled();

  enter("Deadline", "2027-06-01");
  fireEvent.click(screen.getByRole("button", { name: "Save goal" }));
  await screen.findByText("Goal saved.");
  expect(saveGoal).toHaveBeenCalledExactlyOnceWith({
    name: "Emergency fund", targetAmount: "3000.00", savedAmount: "500.00", deadline: "2027-06-01",
  }, null);
  expect(onChange).toHaveBeenCalledOnce();
});

it("withholds invalid estimates and blocks targets above the savings goal limit", () => {
  render(<SavingsGoals goals={[]} today="2026-11-28" monthlyCashFlow={null} onChange={vi.fn()} />);
  fillEstimate("900000000", "1.5", "10", "");
  expect(screen.queryByText(/Emergency fund target/)).toBeNull();
  enter("Months of expenses to cover", "2");
  expect(screen.getByText("$1,800,000,000.00")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Use target in a savings goal" }).disabled).toBe(true);
});
