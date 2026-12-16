#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStarterPen } from './new-user-story.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const flowsDir = join(here, '..', 'docs', 'ux', 'flows');
const force = process.argv.includes('--force');
const includeAll = process.argv.includes('--all');

function field(text, name) {
	const m = text.match(new RegExp(`^- \\*\\*${name}:\\*\\*\\s*(.+)$`, 'm'));
	return m ? m[1].trim() : '';
}

function section(text, name) {
	const parts = text.split(/^## /m).slice(1);
	for (const part of parts) {
		const [head, ...rest] = part.split('\n');
		if (head.trim() === name) return rest.join('\n').trim();
	}
	return '';
}

function listLines(block) {
	return block
		.split('\n')
		.map((l) => l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim())
		.filter((l) => l.length > 0 && !/^not designed yet/i.test(l));
}

function stateRows(block) {
	const rows = [];
	for (const m of block.matchAll(/^\|\s*\*\*([^*]+)\*\*\s*\|\s*([^|]+)\|/gm)) {
		rows.push({ name: m[1].trim(), behaviour: m[2].trim() });
	}
	return rows;
}

const files = readdirSync(flowsDir)
	.filter((f) => f.endsWith('.md') && !f.startsWith('_'))
	.sort();

let created = 0;
let linked = 0;

for (const file of files) {
	const mdPath = join(flowsDir, file);
	const text = readFileSync(mdPath, 'utf8');
	const head = text.match(/^# ([A-Z]+-\d{2}) — (.+)$/m);
	if (!head) continue;
	const id = head[1];
	const title = head[2].trim();
	const status = field(text, 'Status').replace(/`/g, '');
	if (!includeAll && !['designed', 'building', 'shipped'].includes(status)) continue;

	const penFile = file.replace(/\.md$/, '.pen');
	const penPath = join(flowsDir, penFile);
	const penRel = `docs/ux/flows/${penFile}`;
	const routes = [...field(text, 'Routes').matchAll(/`(\/[^`]*)`/g)].map((m) => m[1]);
	const previewRaw = field(text, 'Preview').replace(/`/g, '');
	const previewUrl = previewRaw && previewRaw !== 'none yet' ? previewRaw : null;

	if (force || !existsSync(penPath)) {
		const doc = buildStarterPen({
			id,
			title,
			routes: routes.length ? routes : ['/'],
			previewUrl,
			userStory: section(text, 'User story'),
			happyPath: listLines(section(text, 'Happy path')),
			states: stateRows(section(text, 'States')),
		});
		writeFileSync(penPath, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
		created += 1;
	}

	if (!/^- \*\*Pen:\*\*/m.test(text)) {
		const updated = text.replace(/^- \*\*Preview:\*\*.*$/m, (line) => `${line}\n- **Pen:** \`${penRel}\``);
		if (updated !== text) {
			writeFileSync(mdPath, updated, 'utf8');
			linked += 1;
		}
	}
}

console.log(`Seeded ${created} .pen files and linked ${linked} stories in docs/ux/flows/.`);
