#!/usr/bin/env node
/**
 * Converts the KDL tag-cost workbook into the salary snapshot behind the Tag
 * Calculator and the Season Planner's tag columns.
 *
 *   npm run tags:kdl -- "/path/to/kdl-tag-costs-2027.xlsx"
 *   npm run tags:kdl -- "/path/to/file.xlsx" --season 2026
 *
 * Reads the "salaries and contracts" tab, locating Player_trim, Salary_trim and
 * Position by header name so columns can move without breaking this. The
 * snapshot is taken after Week 12 of a season and prices tags for the next one,
 * so a file named "...-2027.xlsx" holds 2026 salaries; pass --season when the
 * file name doesn't follow that pattern.
 *
 * Before writing, prints the franchise (top-5 average) and restricted (top-10
 * average) cost per position, computed exactly as the app does, so they can be
 * checked against the workbook's "tag costs" tab.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ExcelJS = require('exceljs');

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'app/api/kdl-tag-data/week12-data.json');
const SHEET = 'salaries and contracts';
const GROUPS = ['QB', 'RB', 'WR', 'TE', 'PK', 'DL', 'LB', 'DB'];

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const seasonFlag = args.indexOf('--season');
if (!file) {
  console.error('usage: npm run tags:kdl -- "/path/to/kdl-tag-costs-YYYY.xlsx" [--season YYYY]');
  process.exit(2);
}

let season = seasonFlag >= 0 ? Number(args[seasonFlag + 1]) : null;
if (!season) {
  const m = path.basename(file).match(/(20\d\d)/);
  if (!m) {
    console.error('could not tell the season from the file name — pass --season YYYY (the season the salaries are from)');
    process.exit(2);
  }
  season = Number(m[1]) - 1;
}

const cellValue = (v) => (v && typeof v === 'object' ? v.result ?? v.text ?? (v.richText ? v.richText.map((t) => t.text).join('') : null) : v);

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.getWorksheet(SHEET);
if (!ws) {
  console.error(`no "${SHEET}" tab — found: ${wb.worksheets.map((w) => w.name).join(', ')}`);
  process.exit(1);
}

// Header row: the first row containing all three column names.
let header = null;
let col = {};
for (let r = 1; r <= Math.min(ws.rowCount, 20) && !header; r++) {
  const vals = ws.getRow(r).values.map(cellValue);
  const idx = (name) => vals.findIndex((v) => String(v ?? '').trim().toLowerCase() === name.toLowerCase());
  const c = { player: idx('Player_trim'), salary: idx('Salary_trim'), position: idx('Position') };
  if (c.player > 0 && c.salary > 0 && c.position > 0) {
    header = r;
    col = c;
  }
}
if (!header) {
  console.error(`"${SHEET}" needs Player_trim, Salary_trim and Position headers in its first 20 rows`);
  process.exit(1);
}

const players = [];
const problems = [];
for (let r = header + 1; r <= ws.rowCount; r++) {
  const vals = ws.getRow(r).values.map(cellValue);
  const player = String(vals[col.player] ?? '').trim();
  if (!player) continue;
  const salary = Number(vals[col.salary]);
  const position = String(vals[col.position] ?? '').trim();
  if (!Number.isFinite(salary)) problems.push(`row ${r} ${player}: salary "${vals[col.salary]}"`);
  else if (!GROUPS.includes(position)) problems.push(`row ${r} ${player}: position "${position}"`);
  else players.push({ Player: player, Position: position, Salary: String(salary) });
}

if (problems.length) {
  console.error(`${problems.length} row(s) could not be read — nothing written:`);
  problems.slice(0, 20).forEach((p) => console.error(`  ${p}`));
  process.exit(1);
}

players.sort((a, b) => Number(b.Salary) - Number(a.Salary) || a.Player.localeCompare(b.Player));

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
console.log(`${players.length} players, ${season} salaries (tags for ${season + 1})\n`);
console.log('pos   franchise  restricted');
for (const g of GROUPS) {
  const s = players.filter((p) => p.Position === g).map((p) => Number(p.Salary));
  console.log(`${g.padEnd(4)} ${avg(s.slice(0, 5)).toFixed(2).padStart(10)} ${avg(s.slice(0, 10)).toFixed(2).padStart(11)}`);
}

fs.writeFileSync(
  OUT,
  JSON.stringify({ season, source: path.basename(file), generatedAt: new Date().toISOString(), players }, null, 2) + '\n'
);
console.log(`\nwrote ${path.relative(ROOT, OUT)}`);
