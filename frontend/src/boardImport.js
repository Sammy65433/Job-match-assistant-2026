/* Parser for job rows copied off the Per Scholas career portal (and similar
 * table-style boards). Handles two clipboard shapes:
 *
 *  1. TSV — copying the table grid gives tab-separated rows with a header.
 *  2. Cell-per-line — copying the rendered page gives one cell per line in a
 *     fixed column order: name, pay, job title, workplace, level, city,
 *     state, deadline, last modified, created.
 *
 * Returns plain row objects; scoring happens server-side.
 */

const PAY_RE = /^\$\s*[\d,]+/;
const WORKPLACE_RE = /^(remote|hybrid|in[-\s]?person|on[-\s]?site)$/i;
const DATE_RE = /\d{1,2}\/\d{1,2}\/\d{2,4}/;
const STOP_WORDS_RE = /item number|job opportunity name|pay\/compensation|experience level|location \(city\)|location \(state|deadline to apply|last modified|created date|remote or in-person|^sort$/i;

function cleanCell(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
} // end cleanCell

function normWorkplace(value) {
  const v = cleanCell(value).toLowerCase();
  if (/^remote/.test(v)) return "Remote";
  if (/^hybrid/.test(v)) return "Hybrid";
  if (/in[-\s]?person|on[-\s]?site/.test(v)) return "In-Person";
  return cleanCell(value);
} // end normWorkplace

function splitName(raw) {
  const name = cleanCell(raw);
  const idx = name.indexOf("--");
  if (idx > 0) {
    return {
      company: name.slice(0, idx).trim(),
      oppName: name.slice(idx + 2).trim()
    };
  } // end if
  return { company: "", oppName: name };
} // end splitName

function rowFromCells(cells, fallbackTitle) {
  const { company, oppName } = splitName(cells.name);
  const title = cleanCell(cells.title) || oppName || fallbackTitle || "";
  if (!title) return null;

  return {
    name: oppName || title,
    company,
    title,
    pay: cleanCell(cells.pay),
    workplace: normWorkplace(cells.workplace),
    level: cleanCell(cells.level),
    city: cleanCell(cells.city),
    state: cleanCell(cells.state),
    deadline: cleanCell(cells.deadline),
    lastModified: cleanCell(cells.lastModified),
    created: cleanCell(cells.created)
  };
} // end rowFromCells

function dedupe(rows) {
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    const key = `${row.title}|${row.city}|${row.state}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  } // end for
  return out;
} // end dedupe

const MAX_ROWS = 250;

/* TSV path: rows are arrays of cells. Finds the pay column (the one whose
 * cells look like "$23-$25 per hour"), then reads the fixed column layout
 * around it. Works with or without a header row.
 */
function parseGrid(rows) {
  if (!rows.length) return [];
  const width = Math.max(...rows.map((r) => r.length));
  if (width < 5) return [];

  // Locate the pay column: majority of rows have a "$..." cell there.
  let payCol = -1;
  let best = 0;
  for (let c = 0; c < width; c++) {
    const hits = rows.filter((r) => PAY_RE.test(cleanCell(r[c]))).length;
    if (hits > best) {
      best = hits;
      payCol = c;
    }
  } // end for
  if (payCol < 0 || best < Math.max(2, rows.length * 0.3)) return [];

  // Column offsets relative to pay, matching the portal's table order.
  const off = { name: -1, title: 1, workplace: 2, level: 3, city: 4, state: 5, deadline: 6, lastModified: 7, created: 8 };
  const dataRows = [];

  for (const r of rows) {
    const pay = cleanCell(r[payCol]);
    if (!PAY_RE.test(pay)) continue;
    if (STOP_WORDS_RE.test(cleanCell(r[payCol - 1] || ""))) continue;

    const cells = {};
    for (const [key, delta] of Object.entries(off)) {
      cells[key] = cleanCell(r[payCol + delta]);
    }
    cells.pay = pay;

    const workplace = cells.workplace;
    // Without a header we rely on the workplace column to confirm alignment.
    if (workplace && !WORKPLACE_RE.test(workplace)) continue;

    const row = rowFromCells(cells, cells.name);
    if (row) dataRows.push(row);
  } // end for

  return dedupe(dataRows).slice(0, MAX_ROWS);
} // end parseGrid

function parseTsv(text) {
  const rows = text
    .split("\n")
    .map((line) => line.split("\t").map(cleanCell))
    .filter((r) => r.some(Boolean));
  return parseGrid(rows);
} // end parseTsv

/* Cell-per-line path: the rendered page copy emits one cell per line. Job
 * rows are anchored on the pay line ("$23-$25 per hour"); the fixed layout
 * puts name before pay and title/workplace/level/city/state/deadline/
 * last-modified/created after it.
 */
function parseCells(lines) {
  const rows = [];

  for (let i = 0; i < lines.length; i++) {
    if (!PAY_RE.test(lines[i])) continue;
    if (i < 1 || STOP_WORDS_RE.test(lines[i - 1])) continue;

    const name = lines[i - 1];
    const title = lines[i + 1] || "";
    const workplace = lines[i + 2] || "";
    const level = lines[i + 3] || "";
    const city = lines[i + 4] || "";
    const state = lines[i + 5] || "";
    const deadline = lines[i + 6] || "";
    const lastModified = lines[i + 7] || "";
    const created = lines[i + 8] || "";

    // Alignment check: workplace must be a known value and deadline a date.
    if (!WORKPLACE_RE.test(workplace)) continue;
    if (!DATE_RE.test(deadline)) continue;
    if (!DATE_RE.test(lastModified) || !DATE_RE.test(created)) continue;

    const row = rowFromCells(
      { name, pay: lines[i], title, workplace, level, city, state, deadline, lastModified, created },
      name
    );
    if (row) rows.push(row);
  } // end for

  return dedupe(rows).slice(0, MAX_ROWS);
} // end parseCells

export function parseBoardRows(text) {
  const raw = String(text || "").replace(/\r\n?/g, "\n");
  if (!raw.trim()) return [];

  const lines = raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.some((line) => line.includes("\t"))) {
    return parseTsv(raw);
  } // end if tsv

  return parseCells(lines);
} // end parseBoardRows
