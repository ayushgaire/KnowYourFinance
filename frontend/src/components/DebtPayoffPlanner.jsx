import { useState } from "react";
import { comparePayoffPlans, PAYOFF_HORIZON } from "../utils/debtPayoff";
import { toCents } from "../utils/financialPlanning";
import { formatCurrency } from "../utils/format";

const MAX_DEBTS = 12;
const MAX_AMOUNT = 9999999.99;
const blankDebt = (id) => ({ id, name: "", balance: "", apr: "", minimum: "" });

function parseAmount(value) {
  return /^\d{1,7}(\.\d{1,2})?$/.test(value) ? toCents(value) : null;
}

function PayoffResult({ name, plan, names }) {
  return <div>
    <h3>{name}</h3>
    {plan.months === null ? <p>These payments do not pay off every debt within {PAYOFF_HORIZON} months.</p>
      : <p>Estimated payoff · <strong>{plan.months} {plan.months === 1 ? "month" : "months"}</strong>
        {" · "}Estimated interest · <strong>{formatCurrency(plan.interestCents / 100)}</strong></p>}
    {plan.payoffOrder.length > 0 && <ul>{plan.payoffOrder.map(({ id, month }) =>
      <li key={id}>{names.get(id)} · Month {month}</li>)}</ul>}
  </div>;
}

export default function DebtPayoffPlanner() {
  const [debts, setDebts] = useState(() => [blankDebt(0)]);
  const [nextId, setNextId] = useState(1);
  const [extra, setExtra] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  function resetResult() {
    setError("");
    setResult(null);
  }

  function compare(event) {
    event.preventDefault();
    const inputs = debts.map((debt) => ({
      id: debt.id,
      balance: parseAmount(debt.balance),
      apr: parseAmount(debt.apr),
      minimum: parseAmount(debt.minimum),
    }));
    const extraCents = extra === "" ? 0 : parseAmount(extra);
    if (extraCents === null || inputs.some(({ balance, apr, minimum }) =>
      balance === null || balance <= 0 || apr === null || apr > 10000 || minimum === null)) {
      setError("Enter a positive balance, an APR from 0% to 100%, and a monthly minimum for each debt. Use up to two decimal places.");
      return;
    }
    if (inputs.every(({ minimum }) => minimum === 0) && extraCents === 0) {
      setError("Enter a minimum payment or a monthly extra payment greater than zero.");
      return;
    }
    setResult(comparePayoffPlans(inputs, extraCents));
  }

  return <section className="panel spending-scenario" aria-label="Debt payoff planner">
    <details>
      <summary>Debt payoff planner</summary>
      <p>Snowball starts with the smallest balance. Avalanche starts with the highest APR.</p>
      <p className="muted">Use nicknames or leave the names blank. Your entries stay in this calculator until you leave the dashboard or reload.</p>
      <form onSubmit={compare}>
        {debts.map((debt, index) => <fieldset key={debt.id}>
          <legend>Debt {index + 1}</legend>
          <label>Nickname (optional) <input value={debt.name} maxLength="40"
            onChange={(event) => {
              const name = event.target.value;
              setDebts(debts.map((row) => row.id === debt.id ? { ...row, name } : row));
            }} /></label>
          {[
            ["balance", "Balance ($)", 0.01, MAX_AMOUNT],
            ["apr", "APR (%)", 0, 100],
            ["minimum", "Monthly minimum ($)", 0, MAX_AMOUNT],
          ].map(([key, label, min, max]) => <label key={key}>{label} <input type="number"
            inputMode="decimal" min={min} max={max} step="0.01" required value={debt[key]}
            onChange={(event) => {
              const value = event.target.value;
              setDebts(debts.map((row) => row.id === debt.id ? { ...row, [key]: value } : row));
              resetResult();
            }} /></label>)}
          {debts.length > 1 && <button className="btn btn--text" type="button"
            aria-label={`Remove debt ${index + 1}`} onClick={() => {
              setDebts(debts.filter((row) => row.id !== debt.id));
              resetResult();
            }}>Remove debt</button>}
        </fieldset>)}
        <fieldset>
          <legend>Payment plan</legend>
          <label>Extra each month ($) <input type="number" inputMode="decimal" min="0" max={MAX_AMOUNT}
            step="0.01" value={extra} onChange={(event) => {
              setExtra(event.target.value);
              resetResult();
            }} /></label>
        </fieldset>
        <button className="btn btn--secondary" type="button" disabled={debts.length === MAX_DEBTS}
          onClick={() => {
            setDebts([...debts, blankDebt(nextId)]);
            setNextId(nextId + 1);
            resetResult();
          }}>Add debt</button>{" "}
        <button className="btn btn--primary" type="submit">Compare payoff plans</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && <div aria-live="polite">
        <p>Monthly payment budget · <strong>{formatCurrency(result.monthlyPayment / 100)}</strong></p>
        {["Snowball", "Avalanche"].map((name) => <PayoffResult key={name} name={name}
          plan={result[name.toLowerCase()]}
          names={new Map(debts.map((debt, index) => [debt.id, debt.name.trim() || `Debt ${index + 1}`]))} />)}
        <p className="muted">Estimates use fixed APRs divided by 12, fixed minimum payments, and no new charges
          or fees. Payments freed up by a payoff go toward the remaining debts. Lender schedules may differ.</p>
      </div>}
    </details>
  </section>;
}
