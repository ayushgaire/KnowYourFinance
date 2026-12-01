// Groups one month's transactions the same way the dashboard totals are
// worked out, so the numbers in the breakdown always add up to the bar or
// point that was clicked. Transfers between the person's own accounts are
// left out of the totals and listed separately.

export function monthBreakdown(rows, year, month) {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  const inMonth = rows.filter((row) => String(row.date).startsWith(prefix));
  const counted = inMonth.filter((row) => row.category !== "TRANSFER");
  const transfers = inMonth.filter((row) => row.category === "TRANSFER")
    .sort((a, b) => Number(b.amount) - Number(a.amount));

  const group = (type) => {
    const byCategory = new Map();
    for (const row of counted.filter((r) => r.type === type)) {
      const key = row.category || "OTHER";
      if (!byCategory.has(key)) byCategory.set(key, { category: key, total: 0, rows: [] });
      const entry = byCategory.get(key);
      entry.total += Number(row.amount);
      entry.rows.push(row);
    }
    const groups = [...byCategory.values()];
    groups.forEach((g) => {
      g.total = Math.round(g.total * 100) / 100;
      g.rows.sort((a, b) => Number(b.amount) - Number(a.amount));
    });
    groups.sort((a, b) => b.total - a.total);
    const total = Math.round(groups.reduce((sum, g) => sum + g.total, 0) * 100) / 100;
    return { total, groups };
  };

  const income = group("INCOME");
  const expenses = group("EXPENSE");
  return {
    income,
    expenses,
    net: Math.round((income.total - expenses.total) * 100) / 100,
    transfers,
    transferTotal: Math.round(transfers.reduce((sum, r) => sum + Number(r.amount), 0) * 100) / 100,
    count: inMonth.length,
  };
}
