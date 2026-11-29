export const PAYOFF_HORIZON = 600;

const RATE_DIVISOR = 120_000n;

function project(debts, monthlyPayment) {
  let interestPaid = 0n;
  const payoffOrder = [];

  for (let month = 1; month <= PAYOFF_HORIZON; month++) {
    let available = monthlyPayment;
    for (const debt of debts) {
      // The APR is in basis points. Round each month's interest to the nearest cent.
      const interest = (debt.balance * debt.apr + RATE_DIVISOR / 2n) / RATE_DIVISOR;
      debt.balance += interest;
      interestPaid += interest;

      // A final required payment may be smaller than the entered minimum.
      const minimum = debt.balance < debt.minimum ? debt.balance : debt.minimum;
      debt.balance -= minimum;
      available -= minimum;
      if (minimum > 0n && debt.balance === 0n) payoffOrder.push({ id: debt.id, month });
    }

    for (const debt of debts) {
      if (debt.balance === 0n) continue;
      const additional = debt.balance < available ? debt.balance : available;
      debt.balance -= additional;
      available -= additional;
      if (debt.balance === 0n) payoffOrder.push({ id: debt.id, month });
      if (available === 0n) break;
    }

    if (payoffOrder.length === debts.length) {
      return { months: month, interestCents: Number(interestPaid), payoffOrder };
    }
  }

  return { months: null, interestCents: null, payoffOrder };
}

// Balances and payments are integer cents. APRs are integer basis points.
export function comparePayoffPlans(debts, extraCents) {
  const monthlyPayment = debts.reduce((sum, debt) => sum + debt.minimum, extraCents);
  const simulate = (order) => project(debts.toSorted(order).map((debt) => ({
    id: debt.id, balance: BigInt(debt.balance), apr: BigInt(debt.apr), minimum: BigInt(debt.minimum),
  })), BigInt(monthlyPayment));

  return {
    monthlyPayment,
    snowball: simulate((a, b) => a.balance - b.balance || b.apr - a.apr),
    avalanche: simulate((a, b) => b.apr - a.apr || a.balance - b.balance),
  };
}
