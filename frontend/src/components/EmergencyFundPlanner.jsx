import { useState } from "react";
import { toCents } from "../utils/financialPlanning";
import { formatCurrency } from "../utils/format";

const MAX_AMOUNT = 999999999.99;
const money = (cents) => formatCurrency(cents / 100);
const decimal = (value) => /^\d{1,9}(\.\d{1,2})?$/.test(value);

export default function EmergencyFundPlanner({ onUseTarget, goalInProgress }) {
  const [expenses, setExpenses] = useState("");
  const [months, setMonths] = useState("");
  const [saved, setSaved] = useState("");
  const [contribution, setContribution] = useState("");

  const validMonths = /^\d{1,2}$/.test(months) && Number(months) >= 1 && Number(months) <= 60;
  const valid = decimal(expenses) && toCents(expenses) > 0 && validMonths && (saved === "" || decimal(saved));
  const target = valid ? toCents(expenses) * Number(months) : null;
  const savedCents = toCents(saved);
  const remaining = valid ? Math.max(0, target - savedCents) : null;
  const monthsToTarget = remaining > 0 && decimal(contribution) && toCents(contribution) > 0
    ? Math.ceil(remaining / toCents(contribution)) : null;
  const targetFitsGoal = target <= toCents(MAX_AMOUNT);

  return <details>
    <summary>Emergency fund planner</summary>
    <p>Choose how many months of essential expenses you want your fund to cover.</p>
    <fieldset>
      <legend>Emergency fund estimates</legend>
      <label>Essential expenses per month ($) <input type="number" inputMode="decimal" min="0.01"
        max={MAX_AMOUNT} step="0.01" value={expenses} onChange={(event) => setExpenses(event.target.value)} /></label>
      <label>Months of expenses to cover <input type="number" inputMode="numeric" min="1" max="60"
        step="1" value={months} onChange={(event) => setMonths(event.target.value)} /></label>
      <label>Emergency savings already set aside ($) <input type="number" inputMode="decimal" min="0"
        max={MAX_AMOUNT} step="0.01" value={saved} onChange={(event) => setSaved(event.target.value)} /></label>
      <label>Planned monthly contribution ($, optional) <input type="number" inputMode="decimal" min="0"
        max={MAX_AMOUNT} step="0.01" value={contribution} onChange={(event) => setContribution(event.target.value)} /></label>
    </fieldset>
    {valid && <div role="status">
      <p>Emergency fund target · <strong>{money(target)}</strong></p>
      {remaining === 0 ? <p>Your current savings cover this target.</p> : <p>Still to save · <strong>{money(remaining)}</strong></p>}
      {monthsToTarget !== null && <p>Estimated time to target · <strong>{monthsToTarget} {monthsToTarget === 1 ? "month" : "months"}</strong></p>}
    </div>}
    {valid && <>
      <button className="btn btn--text" type="button" disabled={goalInProgress || !targetFitsGoal}
        onClick={() => onUseTarget({
          name: "Emergency fund",
          targetAmount: (target / 100).toFixed(2),
          savedAmount: (savedCents / 100).toFixed(2),
        })}>Use target in a savings goal</button>
      {goalInProgress && <p className="muted">Save or cancel the current goal draft first.</p>}
      {!targetFitsGoal && <p className="muted">This target exceeds the maximum amount for a savings goal.</p>}
    </>}
    <p className="muted">Estimates assume your expenses and contributions stay steady. The calculator saves nothing until you save a savings goal.</p>
  </details>;
}
