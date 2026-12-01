import { describe, it, expect } from "vitest";
import { groupIntoLines, parseStatementLines, rowsToCsv, findPeriod } from "../utils/pdfStatement";

// Builds pdf.js style text items: one per cell, with an x position and width.
function item(str, x, y, width = str.length * 5) {
  return { str, transform: [1, 0, 0, 1, x, y], width };
}

function checkingStatement() {
  const items = [
    item("Statement period activity summary", 40, 760),
    item("Beginning balance on 11/1", 40, 745),
    item("November 1, 2026 - November 30, 2026", 300, 745),
    item("Date", 40, 700), item("Number", 80, 700), item("Description", 130, 700),
    item("Deposits/", 330, 700, 45), item("Credits", 335, 692, 35),
    item("Withdrawals/", 400, 700, 60), item("Debits", 410, 692, 30),
    item("Ending daily", 480, 700, 55), item("balance", 490, 692, 35),
    // 11/3 payroll deposit, right aligned in the deposits column
    item("11/3", 40, 670), item("Direct Dep Acme Corp Payroll", 130, 670, 150), item("1,250.00", 335, 670, 40), item("2,300.50", 490, 670, 40),
    // 11/4 purchase in withdrawals
    item("11/4", 40, 650), item("Purchase authorized on 11/02 Chipotle", 130, 650, 190), item("14.25", 425, 650, 30),
    item("Card 1234", 130, 640, 45),
    // check with a number
    item("11/6", 40, 620), item("1042", 80, 620), item("Check", 130, 620, 30), item("500.00", 420, 620, 36),
    // year boundary not involved; total line should be skipped
    item("11/30", 40, 600), item("Ending balance on 11/30", 130, 600, 120), item("3,036.25", 490, 600, 40),
    item("Totals", 130, 580, 30), item("1,250.00", 335, 580, 40), item("514.25", 420, 580, 36),
  ];
  return groupIntoLines(items);
}

describe("statement PDF parsing", () => {
  it("reads a checking statement with deposit and withdrawal columns", () => {
    const { rows } = parseStatementLines(checkingStatement());
    expect(rows).toEqual([
      { date: "2026-11-03", description: "Direct Dep Acme Corp Payroll", amount: 1250 },
      { date: "2026-11-04", description: "Purchase authorized on 11/02 Chipotle Card 1234", amount: -14.25 },
      { date: "2026-11-06", description: "Check", amount: -500 },
    ]);
  });

  it("writes rows as CSV the importer understands", () => {
    const csv = rowsToCsv([{ date: "2026-11-04", description: 'Say "hi", ok', amount: -14.25 }]);
    expect(csv).toBe('Date,Description,Amount\n2026-11-04,"Say ""hi"", ok",-14.25\n');
  });

  it("finds the period and handles a statement crossing New Year", () => {
    expect(findPeriod("December 5, 2026 - January 4, 2027").end).toEqual({ y: 2027, m: 1, d: 4 });
    const lines = groupIntoLines([
      item("December 5, 2026 - January 4, 2027", 40, 760),
      item("12/28", 40, 700), item("Coffee Shop", 130, 700), item("4.50", 420, 700),
      item("1/2", 40, 680), item("Payroll Deposit", 130, 680), item("900.00", 335, 680),
    ]);
    const { rows } = parseStatementLines(lines);
    expect(rows.map((r) => r.date)).toEqual(["2026-12-28", "2027-01-02"]);
    expect(rows[0].amount).toBe(-4.5);
    expect(rows[1].amount).toBe(900);
  });

  it("reads credit card purchases as spending and payments as income", () => {
    const lines = groupIntoLines([
      item("Statement period 10/09/2026 to 11/08/2026", 40, 780),
      item("Trans Date", 40, 740), item("Post Date", 90, 740), item("Reference Number", 140, 740), item("Description", 260, 740), item("Amount", 480, 740),
      item("Payments", 40, 720),
      item("10/20", 40, 700), item("10/20", 90, 700), item("24164072", 140, 700), item("Online Payment Thank You", 260, 700, 130), item("200.00", 480, 700),
      item("Purchases", 40, 680),
      item("10/25", 40, 660), item("10/26", 90, 660), item("55432861", 140, 660), item("Amazon Marketplace", 260, 660, 100), item("32.10", 480, 660),
    ]);
    const { rows } = parseStatementLines(lines);
    expect(rows).toEqual([
      { date: "2026-10-20", description: "Online Payment Thank You", amount: 200 },
      { date: "2026-10-25", description: "Amazon Marketplace", amount: -32.1 },
    ]);
  });

  it("returns nothing for text that is not a statement", () => {
    const { rows } = parseStatementLines(groupIntoLines([item("Hello", 10, 10), item("World", 60, 10)]));
    expect(rows).toEqual([]);
  });
});
