import { useState } from "react";
import { formatCurrency } from "../utils/format";
import { shiftDay, upcomingBills } from "../utils/financialPlanning";
import { addOneMonth, daysBetween, monthlyTotal } from "../utils/recurring";

const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "long", year: "numeric", timeZone: "UTC",
});
const dayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
});

export default function SubscriptionRenewalCalendar({ subscriptions, today }) {
  const [selected, setSelected] = useState(0);
  const first = `${today.slice(0, 7)}-01`;
  const second = addOneMonth(first);
  const third = addOneMonth(second);
  const months = [first, second, third];
  const monthStart = months[selected];
  const lastDay = shiftDay(addOneMonth(monthStart), -1);
  const days = daysBetween(today, lastDay) + 1;
  const renewals = upcomingBills(subscriptions, today, days).filter(({ date }) => date >= monthStart);

  return <details className="renewal-calendar">
    <summary>Subscription renewal calendar</summary>
    <label>Renewal month <select value={selected} onChange={(event) => setSelected(Number(event.target.value))}>
      {months.map((month, index) => <option key={month} value={index}>{monthFormat.format(new Date(month))}</option>)}
    </select></label>
    <p className="muted">Dates and amounts are estimated from detected monthly subscriptions.</p>
    {renewals.length > 0 ? <>
      <p>Estimated total · <strong>{formatCurrency(monthlyTotal(renewals))}</strong></p>
      <ul className="recent-list">
        {renewals.map(({ key, date, description, amount }) => <li className="recent-list__item" key={`${key}/${date}`}>
          <div className="recent-list__main">
            <span className="recent-list__desc">{description}</span>
            <time className="recent-list__meta" dateTime={date}>{dayFormat.format(new Date(date))}</time>
          </div>
          <strong className="amount amount--expense">{formatCurrency(amount)}</strong>
        </li>)}
      </ul>
    </> : <p role="status">No estimated renewals for this month.</p>}
  </details>;
}
