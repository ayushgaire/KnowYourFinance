import { useEffect, useState } from "react";
import MonthBreakdown from "./MonthBreakdown";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { getTrends } from "../api";
import { trimLeadingEmptyMonths } from "../utils/trends";
import { formatCompactCurrency, formatCurrency } from "../utils/format";

const MONTH_ABBR = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// The chart looks back this many months from today, then drops the empty
// months before the first one that has data, so the line starts where the
// person's history starts instead of sitting flat at zero.
const MONTHS_SHOWN = 12;

const tooltipStyle = {
  borderRadius: 10,
  border: "1px solid var(--color-border)",
  boxShadow: "var(--shadow-md)",
  fontFamily: "var(--font-sans)",
  fontSize: 13,
};

const axisTick = { fill: "var(--color-text-muted)", fontSize: 12, fontFamily: "var(--font-sans)" };

/**
 * Two related but distinct views of the same trailing-12-month data:
 * income vs. expenses side by side per month (a bar chart - good for
 * comparing two discrete values per period), and net savings as a
 * single line over time (an area chart - good for reading a trend's
 * direction at a glance). Showing both answers two different
 * questions: "how do income and spending compare each month" and "is
 * my overall financial position improving."
 *
 * Deliberately independent of the report's own period selector above -
 * this always shows up to 12 months ending today, starting at the first month with data, so switching
 * the report to an old month doesn't also drag this back in time.
 */
function TrendsChart({ refreshKey, transactions = [] }) {
  const [trend, setTrend] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const now = new Date();

    setLoading(true);
    getTrends(now.getFullYear(), now.getMonth() + 1, MONTHS_SHOWN)
      .then((data) => {
        if (!cancelled) setTrend(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const shown = trimLeadingEmptyMonths(trend);
  const crossesYears = shown.length > 0 && shown[0].year !== shown[shown.length - 1].year;
  const chartData = shown.map((m) => ({
    year: m.year,
    month: m.month,
    label: crossesYears ? `${MONTH_ABBR[m.month - 1]} ${String(m.year).slice(-2)}` : MONTH_ABBR[m.month - 1],
    income: Number(m.totalIncome),
    expenses: Number(m.totalExpenses),
    netSavings: Number(m.netSavings),
  }));

  const hasAnyData = chartData.some((m) => m.income > 0 || m.expenses > 0);

  // Clicking a bar or a point opens that month's breakdown. Recharts passes
  // the index of the month under the pointer.
  // `selected` holds the first and last chart positions of the chosen
  // period; one month is a period where both are the same. Positions are
  // clamped in case the chart has fewer months after new data loads.
  const last = chartData.length - 1;
  const range = selected && last >= 0
    ? { from: Math.min(selected.from, last), to: Math.min(selected.to, last) }
    : null;
  const pick = (state) => {
    const index = Number(state?.activeIndex ?? state?.activeTooltipIndex);
    if (Number.isInteger(index) && chartData[index]) setSelected({ from: index, to: index });
  };
  const chooseMonth = (index, extend) => {
    if (extend && range) {
      setSelected({ from: Math.min(range.from, index), to: Math.max(range.from, index) });
    } else if (range && range.from === index && range.to === index) {
      setSelected(null);
    } else {
      setSelected({ from: index, to: index });
    }
  };
  const allChosen = range && range.from === 0 && range.to === last;
  const chipClass = (index) => {
    if (!range || index < range.from || index > range.to) return "chip";
    return range.from === range.to || index === range.from || index === range.to ? "chip chip--active" : "chip chip--inrange";
  };

  if (loading) return <p className="muted">Loading trends...</p>;
  if (error) return <p className="error">{error}</p>;

  return (
    <div className="trends-grid">
      <div className="panel">
        <h3 className="panel-title">Income vs. expenses</h3>
        {!hasAnyData ? (
          <p className="muted chart-empty">Not enough history yet to chart this.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} barGap={4} onClick={pick} style={{ cursor: "pointer" }}>
              <CartesianGrid vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={axisTick}
                tickFormatter={(v) => formatCompactCurrency(v)}
                width={56}
              />
              <Tooltip
                formatter={(value, name) => [formatCurrency(value), name === "income" ? "Income" : "Expenses"]}
                contentStyle={tooltipStyle}
                cursor={{ fill: "var(--color-surface-soft)" }}
              />
              <Bar dataKey="income" fill="var(--color-positive)" radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Bar dataKey="expenses" fill="var(--color-negative)" radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        )}
        <div className="chart-legend">
          <span><span className="chart-swatch" style={{ background: "var(--color-positive)" }} /> Income</span>
          <span><span className="chart-swatch" style={{ background: "var(--color-negative)" }} /> Expenses</span>
        </div>
      </div>

      <div className="panel">
        <h3 className="panel-title">Financial trend</h3>
        {!hasAnyData ? (
          <p className="muted chart-empty">Not enough history yet to chart this.</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData} onClick={pick} style={{ cursor: "pointer" }}>
              <defs>
                <linearGradient id="netSavingsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-interactive)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="var(--color-interactive)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={axisTick}
                tickFormatter={(v) => formatCompactCurrency(v)}
                width={56}
              />
              <Tooltip
                formatter={(value) => [formatCurrency(value), "Net savings"]}
                contentStyle={tooltipStyle}
              />
              <Area
                type="monotone"
                dataKey="netSavings"
                stroke="var(--color-interactive)"
                strokeWidth={2}
                fill="url(#netSavingsFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
        <p className="muted chart-caption">Net savings (income minus expenses) from your first month with data.</p>
      </div>

      {hasAnyData && (
        <div className="breakdown-picker">
          <span className="muted">
            Click a month on either chart, or pick months here, to see the transactions behind them.
            Shift-click a second month to choose everything in between.
          </span>
          <div className="breakdown-picker__months">
            <button
              type="button"
              className={`chip${allChosen ? " chip--active" : ""}`}
              aria-pressed={Boolean(allChosen)}
              onClick={() => setSelected(allChosen ? null : { from: 0, to: last })}
            >
              All months
            </button>
            {chartData.map((m, index) => (
              <button
                key={`${m.year}-${m.month}`}
                type="button"
                className={chipClass(index)}
                aria-pressed={Boolean(range && index >= range.from && index <= range.to)}
                onClick={(event) => chooseMonth(index, event.shiftKey)}
              >
                {m.label}
              </button>
            ))}
          </div>
          {range && last > 0 && (
            <div className="breakdown-range">
              <label>
                <span>From <strong>{chartData[range.from].label}</strong></span>
                <input
                  type="range"
                  min={0}
                  max={last}
                  value={range.from}
                  onChange={(event) => {
                    const from = Number(event.target.value);
                    setSelected({ from, to: Math.max(from, range.to) });
                  }}
                />
              </label>
              <label>
                <span>To <strong>{chartData[range.to].label}</strong></span>
                <input
                  type="range"
                  min={0}
                  max={last}
                  value={range.to}
                  onChange={(event) => {
                    const to = Number(event.target.value);
                    setSelected({ from: Math.min(range.from, to), to });
                  }}
                />
              </label>
            </div>
          )}
        </div>
      )}

      {range && (
        <MonthBreakdown
          transactions={transactions}
          from={chartData[range.from]}
          to={chartData[range.to]}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

export default TrendsChart;
