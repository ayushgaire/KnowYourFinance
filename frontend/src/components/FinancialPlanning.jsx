import { useEffect, useMemo, useState } from "react";
import { getBudgets } from "../api";
import { categoryLabel, formatCurrency } from "../utils/format";
import { displayName } from "../utils/merchant";
import { spendingAlerts, spendingCuts, summarizeHistory, toCents, upcomingBills } from "../utils/financialPlanning";

const money = (cents) => formatCurrency(cents / 100);
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (day) => `${MONTHS_SHORT[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;

/**
 * "This week at a glance": four tiles answering what someone checks most
 * often. What did I spend yesterday, how much budget is left, which bills
 * are coming, and is anything odd. Longer planning tools live elsewhere.
 */
export default function FinancialPlanning({ rows, bills, today, refreshKey }) {
  const [budgetResult, setBudgetResult] = useState(null);
  const month = today.slice(0, 7);
  const budgetKey = `${month}/${refreshKey}`;
  const budgets = budgetResult?.key === budgetKey ? budgetResult.data : null;
  const budgetError = budgetResult?.key === budgetKey && budgetResult.error;

  useEffect(() => {
    let active = true;
    getBudgets(month).then((data) => {
      if (active) setBudgetResult({ key: budgetKey, data });
    }).catch(() => {
      if (active) setBudgetResult({ key: budgetKey, data: null, error: true });
    });
    return () => { active = false; };
  }, [month, budgetKey]);

  const history = useMemo(() => summarizeHistory(rows, today), [rows, today]);
  const alerts = useMemo(() => spendingAlerts(rows, today), [rows, today]);
  const upcoming = useMemo(() => upcomingBills(bills, today, 7), [bills, today]);
  const recommendations = useMemo(() => spendingCuts(history, Infinity), [history]);

  return (
    <section className="panel" aria-labelledby="planning-title">
      <h2 className="panel-title" id="planning-title">This week at a glance</h2>
      <div className="briefing">
        <div className="briefing__tile">
          <span className="briefing__label">Spent yesterday</span>
          <span className="briefing__value">{money(history.yesterdaySpending)}</span>
        </div>
        <div className="briefing__tile">
          <span className="briefing__label">Budget left this month</span>
          {budgets?.length > 0 ? (
            <span className="briefing__value">
              {money(budgets.reduce((sum, budget) => sum + toCents(budget.remaining), 0))}
            </span>
          ) : (
            <span className="briefing__hint">No budgets set yet</span>
          )}
        </div>
        <div className="briefing__tile briefing__tile--wide">
          <span className="briefing__label">
            Bills due in the next 7 days{upcoming.length > 0 && ` · ${money(upcoming.reduce((sum, bill) => sum + toCents(bill.amount), 0))}`}
          </span>
          {upcoming.length === 0 ? (
            <span className="briefing__hint">None expected</span>
          ) : (
            <ul className="briefing__bills">
              {upcoming.slice(0, 4).map((bill) => (
                <li key={`${bill.key}-${bill.date}`}>
                  <span className="briefing__date">{shortDate(bill.date)}</span>
                  <span className="briefing__name" title={bill.description}>{displayName(bill.description)}</span>
                  <span className="briefing__amount">{money(toCents(bill.amount))}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={`briefing__tile briefing__tile--wide${alerts.length > 0 ? " briefing__tile--alert" : ""}`}>
          <span className="briefing__label">{alerts.length > 0 ? "Worth a look" : "Unusual charges"}</span>
          <span className="briefing__hint">{alerts.length > 0 ? alerts[0] : "Nothing unusual or duplicated lately."}</span>
          {recommendations.length > 0 && (
            <span className="briefing__hint">
              Easiest saving: {categoryLabel(recommendations[0].category)}, about {money(recommendations[0].savings)} a month.
            </span>
          )}
        </div>
      </div>
      {budgetError && <p role="status">Budget information is temporarily unavailable.</p>}
    </section>
  );
}
