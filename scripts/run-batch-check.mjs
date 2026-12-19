/**
 * Prints and validates output/check_results.csv against required schema:
 *   artwork,error_type,detail
 * Also verifies all 12 numbered artworks (A01-A12) are present.
 */
import fs from 'node:fs';
import path from 'node:path';

const csvPath = path.resolve('output/check_results.csv');
if (!fs.existsSync(csvPath)) {
  console.error('Missing output/check_results.csv');
  process.exit(1);
}

const content = fs.readFileSync(csvPath, 'utf8').trim();
const lines = content.split(/\r?\n/);
const header = lines[0];

if (header !== 'artwork,error_type,detail') {
  console.error(`Invalid header: expected "artwork,error_type,detail", got "${header}"`);
  process.exit(1);
}

const seen = new Set();
let findings = 0;
let clean = 0;

for (let i = 1; i < lines.length; i++) {
  const m = lines[i].match(/^(A\d{2}),([A-Z0-9_]+),/);
  if (!m) {
    console.error(`Invalid row at line ${i + 1}: ${lines[i]}`);
    process.exit(1);
  }
  seen.add(m[1]);
  if (m[2] === 'NONE') clean += 1;
  else findings += 1;
}

const expected = Array.from({ length: 12 }, (_, i) => `A${String(i + 1).padStart(2, '0')}`);
const missing = expected.filter((id) => !seen.has(id));
if (missing.length > 0) {
  console.error(`Missing artworks in CSV: ${missing.join(', ')}`);
  process.exit(1);
}

console.log(`Validated ${csvPath}`);
console.log(`- Artworks covered: ${seen.size}/12 (${expected[0]}..${expected[11]})`);
console.log(`- Clean (NONE): ${clean}`);
console.log(`- Error rows: ${findings}`);
console.log(`- Total CSV rows (excl. header): ${lines.length - 1}`);
