import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BUDGET_BYTES = 400 * 1024;
const ROOT = 'build';
const EXTENSIONS = ['.js', '.css', '.woff2', '.html', '.svg'];

/**
 * @param {string} dir
 * @returns {string[]}
 */
function walk(dir) {
	/** @type {string[]} */
	let files = [];
	for (const entry of readdirSync(dir)) {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) files = files.concat(walk(path));
		else files.push(path);
	}
	return files;
}

let total = 0;
/** @type {[string, number][]} */
const rows = [];

for (const path of walk(ROOT)) {
	if (!EXTENSIONS.some((ext) => path.endsWith(ext))) continue;
	const gzipped = gzipSync(readFileSync(path)).length;
	total += gzipped;
	rows.push([path.replace(`${ROOT}/`, ''), gzipped]);
}

rows.sort((a, b) => b[1] - a[1]);
for (const [path, size] of rows.slice(0, 12)) {
	console.log(`${(size / 1024).toFixed(1).padStart(7)} KB gz  ${path}`);
}

const totalKb = total / 1024;
console.log(`\ntotal ${totalKb.toFixed(1)} KB gzipped of ${BUDGET_BYTES / 1024} KB`);

if (total > BUDGET_BYTES) {
	console.error(`over budget by ${(totalKb - BUDGET_BYTES / 1024).toFixed(1)} KB`);
	process.exit(1);
}
