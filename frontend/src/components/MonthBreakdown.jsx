import { useEffect, useMemo, useRef, useState } from "react";
import { monthKey, rangeBreakdown } from "../utils/monthBreakdown";
import { categoryLabel, formatCurrency } from "../utils/format";
import { displayName } from "../utils/merchant";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August",
  "September", "October", "November", "December"];

const ROW_LIMIT = 20;

function periodName(from, to) {
  if (from.year === to.year && from.month === to.month) return `${MONTH_NAMES[from.month - 1]} ${from.year}`;
  if (from.year === to.year) return `${MONTH_NAMES[from.month - 1]} to ${MONTH_NAMES[to.month - 1]} ${to.year}`;
  return `${MONTH_NAMES[from.month - 1]} ${from.year} to ${MONTH_NAMES[to.month - 1]} ${to.year}`;
}

function monthsBetween(from, to) {
  return (to.year - from.year) * 12 + (to.month - from.month) + 1;
}

/** A list of transactions that shows the first 20 and lets the rest be opened. */
function RowList({ rows }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, ROW_LIMIT);
  return (
    <>
      <ul className="breakdown__rows">
        {shown.map((row) => (
          <li key={row.id ?? `${row.date}-${row.description}-${row.amount}`}>
            <span className="breakdown__date">{shortDay(row.date)}</span>
            <span className="breakdown__name" title={row.description}>{displayName(row.description)}</span>
            <span className="breakdown__amount">{formatCurrency(row.amount)}</span>
          </li>
        ))}
      </ul>
      {rows.length > ROW_LIMIT && (
        <button type="button" className="link-btn breakdown__more" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </>
  );
}

function shortDay(date) {
  return `${MONTH_NAMES[Number(date.slice(5, 7)) - 1].slice(0, 3)} ${Number(date.slice(8, 10))}`;
}

/** One side (income or expenses): a bar per category, open it to see each transaction. */
function Side({ title, tone, side }) {
  const [open, setOpen] = useState(null);
  const largest = side.groups[0]?.total || 1;
  return (
    <div className="breakdown__side">
      <div className="breakdown__side-head">
        <h4>{title}</h4>
        <span className={`breakdown__total breakdown__total--${tone}`}>{formatCurrency(side.total)}</span>
      </div>
      {side.groups.length === 0 ? (
        <p className="muted">Nothing recorded.</p>
      ) : (
        <ul className="breakdown__groups">
          {side.groups.map((g) => {
            const isOpen = open === g.category;
            return (
              <li key={g.category}>
                <button
                  type="button"
                  className="breakdown__group"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : g.category)}
                >
                  <span className="breakdown__group-name">
                    {categoryLabel(g.category)} <span className="muted">({g.rows.length})</span>
                  </span>
                  <span className="breakdown__group-amount">{formatCurrency(g.total)}</span>
                  <span className="breakdown__bar" aria-hidden="true">
                    <span className={`breakdown__fill breakdown__fill--${tone}`}
                      style={{ width: `${Math.max(2, (g.total / largest) * 100)}%` }} />
                  </span>
                </button>
                {isOpen && <RowList rows={g.rows} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Shows exactly which transactions make up a month, or a run of months, on the charts: income
 * and expenses by category, each category opening to its transactions,
 * and transfers listed apart because they are not counted.
 */
function MonthBreakdown({ transactions, from, to, onClose }) {
  const startKey = monthKey(from.year, from.month);
  const endKey = monthKey(to.year, to.month);
  const data = useMemo(() => rangeBreakdown(transactions, startKey, endKey), [transactions, startKey, endKey]);
  const [showTransfers, setShowTransfers] = useState(false);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, [startKey, endKey]);
  const months = monthsBetween(from, to);

  return (
    <section className="panel breakdown" aria-labelledby="breakdown-title">
      <div className="breakdown__head">
        <h3 className="panel-title" id="breakdown-title" tabIndex={-1} ref={heading}>
          What made up {periodName(from, to)}
        </h3>
        <button type="button" className="btn btn--secondary" onClick={onClose}>Close</button>
      </div>
      <div className="breakdown__summary">
        <span>Income <strong className="breakdown__total--positive">{formatCurrency(data.income.total)}</strong></span>
        <span>Expenses <strong className="breakdown__total--negative">{formatCurrency(data.expenses.total)}</strong></span>
        <span>Net <strong className={data.net >= 0 ? "breakdown__total--positive" : "breakdown__total--negative"}>
          {formatCurrency(data.net)}</strong></span>
        {months > 1 && (
          <span>Per month on average <strong>{formatCurrency(data.income.total / months)}</strong> in,{" "}
            <strong>{formatCurrency(data.expenses.total / months)}</strong> out</span>
        )}
      </div>
      {data.count === 0 ? (
        <p className="muted">No transactions are recorded for this period.</p>
      ) : (
        <div className="breakdown__sides">
          <Side title="Expenses" tone="negative" side={data.expenses} />
          <Side title="Income" tone="positive" side={data.income} />
        </div>
      )}
      {data.transfers.length > 0 && (
        <div className="breakdown__transfers">
          <button type="button" className="link-btn" aria-expanded={showTransfers}
            onClick={() => setShowTransfers(!showTransfers)}>
            {data.transfers.length} transfer{data.transfers.length === 1 ? "" : "s"} ({formatCurrency(data.transferTotal)}) not counted
          </button>
          <p className="muted">Money moved between your own accounts is left out so it is not counted twice.
            If one of these was real spending, change its category on the Transactions page.</p>
          {showTransfers && <RowList rows={data.transfers} />}
        </div>
      )}
    </section>
  );
}

export default MonthBreakdown;
