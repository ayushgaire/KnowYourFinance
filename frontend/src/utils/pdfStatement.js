// Reads a bank statement PDF on this device and turns its transaction lines
// into CSV rows, so the PDF itself is never uploaded. It understands the
// usual layouts of US checking and credit card statements: a date (often
// without a year), a description, and amounts in deposit and withdrawal
// columns or as a single amount.

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august",
  "september", "october", "november", "december"];

const AMOUNT = /^\(?-?\$?\d{1,3}(?:,\d{3})*\.\d{2}\)?-?$|^\(?-?\$?\d+\.\d{2}\)?-?$/;
const DATE = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/;
const SKIP_DESCRIPTION = /^(beginning|ending|opening|closing)\s+(daily\s+)?balance|^total\b|^totals\b|balance (forward|summary)|^previous balance|^new balance/i;
const STOP_CONTINUATION = /(page \d|account number|statement period|totals?\b|ending balance|beginning balance|ending daily balance|monthly service fee|important|questions)/i;
const INCOME_WORDS = /\b(deposit|credit|refund|payroll|direct dep|zelle from|transfer from|interest|reversal|cashback|payment thank)/i;

/** Joins pdf.js text items into lines, left to right, top to bottom. */
export function groupIntoLines(items) {
  const rows = [];
  for (const item of items) {
    const text = String(item.str ?? "").trim();
    if (!text) continue;
    const x = item.transform[4];
    const y = item.transform[5];
    const width = item.width ?? 0;
    let row = rows.find((r) => Math.abs(r.y - y) <= 2.5);
    if (!row) {
      row = { y, items: [] };
      rows.push(row);
    }
    row.items.push({ text, x, right: x + width });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((r) => r.items.sort((a, b) => a.x - b.x));
}

function toNumber(token) {
  const negative = token.includes("(") || token.includes("-");
  const value = parseFloat(token.replace(/[^0-9.]/g, ""));
  return negative ? -value : value;
}

/** Finds the first and last day the statement covers, for working out missing years. */
export function findPeriod(text) {
  const named = [...text.matchAll(new RegExp(`(${MONTHS.join("|")})\\s+(\\d{1,2}),?\\s+(\\d{4})`, "gi"))]
    .map((m) => ({ y: +m[3], m: MONTHS.indexOf(m[1].toLowerCase()) + 1, d: +m[2] }));
  const numeric = [...text.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)]
    .map((m) => ({ y: +m[3], m: +m[1], d: +m[2] }));
  const all = [...named, ...numeric].filter((d) => d.m >= 1 && d.m <= 12 && d.y >= 1990 && d.y <= 2100);
  if (all.length === 0) return null;
  const key = (d) => d.y * 372 + d.m * 31 + d.d;
  all.sort((a, b) => key(a) - key(b));
  return { start: all[0], end: all[all.length - 1] };
}

function resolveYear(month, period) {
  if (!period) return null;
  if (period.start.y === period.end.y) return period.start.y;
  // A statement spanning New Year: late months belong to the earlier year.
  return month >= period.start.m ? period.start.y : period.end.y;
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function toIso(token, period) {
  const m = DATE.exec(token);
  if (!m) return null;
  const month = +m[1];
  const day = +m[2];
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  let year = m[3] ? +m[3] : resolveYear(month, period);
  if (year === null) return null;
  if (year < 100) year += 2000;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Works out which column each amount sits in, from the header words. */
function findColumns(lines) {
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const joined = line.map((i) => i.text).join(" ");
    if (!/deposits?/i.test(joined) || !/withdrawals?/i.test(joined)) continue;
    const columns = {};
    for (const item of line) {
      const spot = (item.x + item.right) / 2;
      if (/^deposits?/i.test(item.text)) columns.deposit = columns.deposit ?? spot;
      else if (/^withdrawals?/i.test(item.text)) columns.withdrawal = columns.withdrawal ?? spot;
    }
    // The balance heading is often on the same line or one of the next two
    // because the column titles wrap.
    for (const near of lines.slice(index, index + 3)) {
      const balance = near.find((i) => /^balance$/i.test(i.text) && (i.x + i.right) / 2 > (columns.withdrawal ?? Infinity));
      if (balance) {
        columns.balance = (balance.x + balance.right) / 2;
        break;
      }
    }
    if (columns.deposit !== undefined && columns.withdrawal !== undefined) return columns;
  }
  return null;
}

function nearestColumn(columns, item) {
  // Amounts are right aligned, headers centred over them, so compare the
  // amount's right edge to the header's centre and keep the closest.
  let best = null;
  let bestDistance = Infinity;
  for (const [name, spot] of Object.entries(columns)) {
    const distance = Math.abs(item.right - spot);
    if (distance < bestDistance) {
      best = name;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Turns the lines of a statement into { date, description, amount } rows.
 * Spending is negative and income positive, matching the rest of the app.
 */
export function parseStatementLines(lines) {
  const flat = lines.map((l) => l.map((i) => i.text).join(" ")).join("\n");
  const period = findPeriod(flat);
  const columns = findColumns(lines);
  const isCard = /trans(action)?\s+date/i.test(flat) && /post(ing)?\s+date/i.test(flat);
  const rows = [];
  let section = null;
  let last = null;
  let skipped = 0;

  for (const line of lines) {
    const text = line.map((i) => i.text).join(" ");
    if (isCard) {
      const heading = !DATE.test(line[0].text);
      if (heading && /^payments?\b|payments? and other credits|^other credits/i.test(text)) { section = "income"; last = null; continue; }
      if (heading && /^purchases|^fees charged|^interest charged|^other charges|transactions? (and|&) other charges/i.test(text)) { section = "expense"; last = null; continue; }
    }

    const iso = line.length > 1 ? toIso(line[0].text, period) : null;
    if (!iso) {
      // A wrapped description: attach one short, amount-free line.
      if (last && !last.continued && line.every((i) => !AMOUNT.test(i.text)) && text.length <= 60 && !STOP_CONTINUATION.test(text)) {
        last.row.description += ` ${text}`;
        last.continued = true;
      } else {
        last = null;
      }
      continue;
    }

    let rest = line.slice(1);
    if (isCard && rest.length > 0 && toIso(rest[0].text, period)) rest = rest.slice(1);
    const amounts = rest.filter((i) => AMOUNT.test(i.text));
    const words = rest.filter((i) => !AMOUNT.test(i.text) && !(isCard ? /^(?=.*\d)[0-9A-Z]{8,}$/ : /^\d{10,}$/).test(i.text));
    // A bare check number sits before the description.
    const description = words.map((i) => i.text).join(" ").replace(/^\d{3,6}\s+(?=\D)/, "").replace(/\s+/g, " ").trim();
    if (amounts.length === 0 || !description || SKIP_DESCRIPTION.test(description)) {
      last = null;
      if (amounts.length > 0) skipped++;
      continue;
    }

    let amount = null;
    if (columns) {
      for (const item of amounts) {
        const column = nearestColumn(columns, item);
        if (column === "deposit") amount = Math.abs(toNumber(item.text));
        else if (column === "withdrawal") amount = -Math.abs(toNumber(item.text));
      }
    } else if (isCard) {
      // Card statements print purchases as positive numbers and show
      // credits either under a payments heading or with a minus sign.
      const value = toNumber(amounts[0].text);
      amount = value < 0 || section === "income" ? Math.abs(value) : -value;
    } else {
      const value = toNumber(amounts[0].text);
      amount = value < 0 ? value : INCOME_WORDS.test(description) ? Math.abs(value) : -Math.abs(value);
    }
    if (amount === null || Number.isNaN(amount) || amount === 0) {
      skipped++;
      last = null;
      continue;
    }
    const row = { date: iso, description, amount };
    rows.push(row);
    last = { row, continued: false };
  }
  return { rows, skipped };
}

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

/** Writes parsed rows as the CSV the importer already understands. */
export function rowsToCsv(rows) {
  const body = rows.map((r) => [r.date, csvCell(r.description), r.amount.toFixed(2)].join(","));
  return ["Date,Description,Amount", ...body].join("\n") + "\n";
}

/** Reads every page of a PDF and returns its lines of text. */
export async function readPdfLines(file) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.js";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc;
  try {
    doc = await task.promise;
  } catch (err) {
    if (err?.name === "PasswordException") {
      throw new Error("This PDF is password protected. Open it, save an unlocked copy, and upload that.");
    }
    throw new Error("This PDF could not be opened. It may be damaged.");
  }
  const lines = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      lines.push(...groupIntoLines(content.items));
    }
  } finally {
    // Frees the worker. A failure here must never lose the text already read.
    await Promise.resolve().then(() => task.destroy()).catch(() => {});
  }
  return lines;
}

/**
 * Turns a statement PDF into a CSV File that goes through the normal
 * preview and import steps. Throws a readable message when nothing usable
 * is found, for example for a scanned (image only) PDF.
 */
export async function pdfToCsvFile(file) {
  const lines = await readPdfLines(file);
  if (lines.length === 0) {
    throw new Error("This PDF has no text to read, so it is probably a scan. Download the statement from your bank's website instead, or export a CSV.");
  }
  const { rows } = parseStatementLines(lines);
  if (rows.length === 0) {
    throw new Error("No transactions were found in this PDF. If it is a bank statement, export a CSV from your bank instead and let the team know which bank it was.");
  }
  const name = file.name.replace(/\.pdf$/i, "") + ".csv";
  return new File([rowsToCsv(rows)], name, { type: "text/csv" });
}
