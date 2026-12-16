import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import type { FlowCatalog, FlowDeployEntry, FlowDomainMeta, FlowStoryRecord, StoryStatus } from '../src/lib/flows/types.ts';

const VIRTUAL_ID = 'virtual:nomi-flows';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const SAFE_PEN_NAME = /^[A-Z]{2,10}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.pen$/;
const REPO_URL = 'https://github.com/triandamai/nomi-v2';

function extractField(text: string, name: string): string {
	const m = text.match(new RegExp(`^- \\*\\*${name}:\\*\\*\\s*(.+)$`, 'm'));
	return m ? m[1].trim() : '';
}

function parseSections(text: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const part of text.split(/^## /m).slice(1)) {
		const [heading, ...rest] = part.split('\n');
		out[heading.trim()] = rest.join('\n').trim();
	}
	return out;
}

function parseListLines(block: string | undefined): string[] {
	if (!block) return [];
	return block
		.split('\n')
		.map((line) => line.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim())
		.filter((line) => line.length > 0 && !/^not designed yet/i.test(line));
}

function parseStateRows(block: string | undefined): { name: string; behaviour: string }[] {
	if (!block) return [];
	const rows: { name: string; behaviour: string }[] = [];
	for (const m of block.matchAll(/^\|\s*\*\*([^*]+)\*\*\s*\|\s*([^|]+)\|/gm)) {
		rows.push({ name: m[1].trim(), behaviour: m[2].trim() });
	}
	return rows;
}

function parseDomains(indexPath: string): FlowDomainMeta[] {
	if (!existsSync(indexPath)) return [];
	const text = readFileSync(indexPath, 'utf8');
	const domains: FlowDomainMeta[] = [];
	for (const m of text.matchAll(/^## ([A-Z]{2,10})(?:\s+—\s+(.+))?$/gm)) {
		domains.push({ id: m[1], title: m[2]?.trim() || m[1] });
	}
	return domains;
}

function safeGit(repoRoot: string, args: string[]): string {
	try {
		return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
	} catch {
		return '';
	}
}

function buildDeploys(repoRoot: string, currentEnv: 'local' | 'staging' | 'production', currentBranch: string, currentSha: string): FlowDeployEntry[] {
	const fromEnv = process.env.FLOWS_DEPLOYS_JSON;
	if (fromEnv) {
		try {
			const parsed = JSON.parse(fromEnv);
			if (Array.isArray(parsed) && parsed.length > 0) return parsed as FlowDeployEntry[];
		} catch {
			/* ignore malformed env */
		}
	}

	const manifestPath = join(repoRoot, 'docs/ux/deploys.json');
	const saved: FlowDeployEntry[] = [];
	if (existsSync(manifestPath)) {
		try {
			const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
			if (Array.isArray(parsed)) saved.push(...(parsed as FlowDeployEntry[]));
		} catch {
			/* ignore malformed file */
		}
	}

	const stagingUrl = process.env.PUBLIC_FLOWS_STAGING_URL || 'https://nomi-gallery-staging.nomi.workers.dev/flows';
	const prodUrl = process.env.PUBLIC_FLOWS_PROD_URL || 'https://nomi-gallery.nomi.workers.dev/flows';

	const gitLines = safeGit(repoRoot, ['log', '-n', '10', '--pretty=format:%H%x1f%h%x1f%s%x1f%an%x1f%cI%x1f%D']).split('\n').filter(Boolean);
	const fromGit: FlowDeployEntry[] = gitLines.map((line, index) => {
		const [fullSha, shortSha, subject, author, iso, refs] = line.split('\x1f');
		const prMatch = subject?.match(/#(\d+)/);
		const isProdTag = /\btag:\s*v\d+\.\d+\.\d+(?!-staging)/.test(refs ?? '');
		const isStagingTag = /\btag:\s*v\d+\.\d+\.\d+-staging/.test(refs ?? '');
		const env: FlowDeployEntry['env'] = isProdTag ? 'production' : isStagingTag || index === 0 ? 'staging' : 'branch';
		const branchName = isProdTag ? 'main' : isStagingTag ? currentBranch : currentBranch || 'staging';
		const baseUrl = env === 'production' ? prodUrl : stagingUrl;
		return {
			id: `git-${shortSha}`,
			env,
			branch: branchName,
			sha: shortSha || currentSha,
			title: subject || 'Latest workspace commit',
			author: author || 'team',
			deployedAt: iso || new Date().toISOString(),
			prNumber: prMatch ? Number(prMatch[1]) : undefined,
			commitUrl: fullSha ? `${REPO_URL}/commit/${fullSha}` : undefined,
			runUrl: `${REPO_URL}/actions`,
			url: currentEnv === 'local' ? '/flows' : baseUrl,
			deployedBy: index === 0 ? (currentEnv === 'local' ? 'local dev' : 'github-actions[bot]') : 'github-actions[bot]',
			current: index === 0,
		};
	});

	const merged = [...saved, ...fromGit];
	if (merged.length === 0) {
		merged.push({
			id: 'current-local',
			env: currentEnv === 'production' ? 'production' : 'staging',
			branch: currentBranch || 'main',
			sha: currentSha || 'local',
			title: 'Current workspace flows',
			author: 'team',
			deployedAt: new Date().toISOString(),
			url: '/flows',
			deployedBy: 'local dev',
			current: true,
		});
	}
	return merged;
}

export function loadFlowCatalog(repoRoot: string): FlowCatalog {
	const uxDir = join(repoRoot, 'docs', 'ux');
	const flowsDir = join(uxDir, 'flows');
	const domains = parseDomains(join(uxDir, 'INDEX.md'));
	const stories: FlowStoryRecord[] = [];

	if (existsSync(flowsDir)) {
		const mdFiles = readdirSync(flowsDir)
			.filter((f) => f.endsWith('.md') && !f.startsWith('_'))
			.sort();
		for (const file of mdFiles) {
			const text = readFileSync(join(flowsDir, file), 'utf8');
			const head = text.match(/^# ([A-Z]+-\d{2}) — (.+)$/m);
			if (!head) continue;
			const id = head[1];
			const title = head[2].trim();
			const slug = file.replace(new RegExp(`^${id}-`), '').replace(/\.md$/, '');
			const status = (extractField(text, 'Status').replace(/`/g, '') || 'proposed') as StoryStatus;
			const domain = extractField(text, 'Domain') || id.split('-')[0];
			const routesField = extractField(text, 'Routes');
			const routes = [...routesField.matchAll(/`(\/[^`]*)`/g)].map((m) => m[1]);
			const previewRaw = extractField(text, 'Preview').replace(/`/g, '');
			const previewUrl = previewRaw && previewRaw !== 'none yet' ? previewRaw : null;
			const prRaw = extractField(text, 'PR').replace(/`/g, '');
			const pr = prRaw && prRaw !== 'none yet' ? prRaw : null;
			const penField = extractField(text, 'Pen').replace(/`/g, '');
			const defaultPenRel = `docs/ux/flows/${id}-${slug}.pen`;
			const penRel = penField && penField !== 'none yet' ? penField : existsSync(join(repoRoot, defaultPenRel)) ? defaultPenRel : null;
			const penAbs = penRel ? join(repoRoot, penRel) : null;
			const penJson = penAbs && existsSync(penAbs) ? readFileSync(penAbs, 'utf8') : null;
			const sections = parseSections(text);
			const components = [...(sections.Components ?? '').matchAll(/`(src\/lib\/ui\/[^`]+\.svelte)`/g)].map((m) => m[1]);
			const routeFiles = routes
				.map((r) => {
					const clean = r === '/' ? '' : r.replace(/^\//, '');
					const rel = clean ? `frontend-new/src/routes/${clean}/+page.svelte` : 'frontend-new/src/routes/+page.svelte';
					return existsSync(join(repoRoot, rel)) ? rel : null;
				})
				.filter((p): p is string => p !== null);

			stories.push({
				id,
				slug,
				file,
				domain,
				title,
				status,
				routes,
				routeFiles,
				previewUrl,
				pr,
				penPath: penJson ? penRel : null,
				penJson,
				userStory: sections['User story'] ?? '',
				acceptance: parseListLines(sections.Acceptance),
				happyPath: parseListLines(sections['Happy path']),
				states: parseStateRows(sections.States),
				components,
			});
		}
	}

	const appVersion = process.env.APP_VERSION || '';
	const currentEnv: FlowCatalog['currentEnv'] =
		process.env.FLOWS_ENV === 'production' || (/^v\d+\.\d+\.\d+$/.test(appVersion))
			? 'production'
			: process.env.FLOWS_ENV === 'staging' || appVersion.includes('staging')
				? 'staging'
				: 'local';
	const currentBranch = process.env.FLOWS_BRANCH || safeGit(repoRoot, ['rev-parse', '--abbrev-ref', 'HEAD']) || 'local';
	const currentSha = process.env.FLOWS_SHA || safeGit(repoRoot, ['rev-parse', '--short', 'HEAD']) || 'dev';

	return {
		stories,
		domains,
		deploys: buildDeploys(repoRoot, currentEnv, currentBranch, currentSha),
		currentEnv,
		currentBranch,
		currentSha,
		generatedAt: new Date().toISOString(),
	};
}

function linkPenInStoryMarkdown(mdPath: string, penRel: string) {
	if (!existsSync(mdPath)) return;
	const text = readFileSync(mdPath, 'utf8');
	if (/^- \*\*Pen:\*\*/m.test(text)) {
		const updated = text.replace(/^- \*\*Pen:\*\*.+$/m, `- **Pen:** \`${penRel}\``);
		if (updated !== text) writeFileSync(mdPath, updated);
		return;
	}
	const updated = text.replace(/^- \*\*Preview:\*\*.*$/m, (line) => `${line}\n- **Pen:** \`${penRel}\``);
	if (updated !== text) writeFileSync(mdPath, updated);
}

export function nomiFlows(): Plugin {
	let repoRoot = '';
	let flowsDir = '';

	return {
		name: 'nomi-flows',
		configResolved(config) {
			repoRoot = resolve(config.root, '..');
			flowsDir = join(repoRoot, 'docs', 'ux', 'flows');
		},
		resolveId(source) {
			if (source === VIRTUAL_ID) return RESOLVED_ID;
		},
		load(loadId) {
			if (loadId !== RESOLVED_ID) return;
			const indexPath = join(repoRoot, 'docs', 'ux', 'INDEX.md');
			if (existsSync(indexPath)) this.addWatchFile(indexPath);
			if (existsSync(flowsDir)) {
				for (const entry of readdirSync(flowsDir)) {
					if (entry.endsWith('.md') || entry.endsWith('.pen')) {
						this.addWatchFile(join(flowsDir, entry));
					}
				}
			}
			const catalog = loadFlowCatalog(repoRoot);
			return `export default ${JSON.stringify(catalog)};\n`;
		},
		hotUpdate({ file }) {
			if (!file.startsWith(join(repoRoot, 'docs', 'ux'))) return;
			const mod = this.environment.moduleGraph.getModuleById(RESOLVED_ID);
			if (mod) this.environment.moduleGraph.invalidateModule(mod);
		},
		configureServer(server) {
			server.middlewares.use('/__flows/create-story', (req, res, next) => {
				if (req.method !== 'POST') {
					next();
					return;
				}
				let body = '';
				req.on('data', (chunk) => {
					body += chunk;
					if (body.length > 64_000) req.destroy();
				});
				req.on('end', () => {
					res.setHeader('Content-Type', 'application/json');
					try {
						const payload = JSON.parse(body) as { domain?: string; slug?: string; title?: string; route?: string };
						const domain = (payload.domain ?? '').trim().toUpperCase();
						const slug = (payload.slug ?? '').trim().toLowerCase();
						const title = (payload.title ?? '').trim();
						const route = (payload.route ?? '/').trim();
						if (!/^[A-Z]{2,10}$/.test(domain) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || !title || !route.startsWith('/')) {
							res.statusCode = 400;
							res.end(JSON.stringify({ ok: false, message: 'Provide a valid domain, kebab-case slug, title, and route starting with /.' }));
							return;
						}
						const scaffolder = join(repoRoot, 'scripts', 'new-user-story.mjs');
						execFileSync('node', [scaffolder, domain, slug, title, '--route', route], {
							cwd: repoRoot,
							encoding: 'utf8',
							stdio: ['ignore', 'pipe', 'pipe'],
						});
						const updatedCatalog = loadFlowCatalog(repoRoot);
						const created = updatedCatalog.stories.find((s) => s.domain === domain && s.slug === slug) ?? null;
						const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
						if (mod) server.moduleGraph.invalidateModule(mod);
						res.statusCode = 200;
						res.end(JSON.stringify({ ok: true, story: created, domains: updatedCatalog.domains }));
					} catch {
						res.statusCode = 400;
						res.end(JSON.stringify({ ok: false, message: 'Could not create user story. Check that the slug does not already exist.' }));
					}
				});
			});

			server.middlewares.use('/__flows/save', (req, res, next) => {
				if (req.method !== 'POST') {
					next();
					return;
				}
				let body = '';
				req.on('data', (chunk) => {
					body += chunk;
					if (body.length > 5_000_000) req.destroy();
				});
				req.on('end', () => {
					res.setHeader('Content-Type', 'application/json');
					try {
						const payload = JSON.parse(body) as { file?: string; json?: string };
						const file = payload.file?.trim() ?? '';
						if (!SAFE_PEN_NAME.test(file)) {
							res.statusCode = 400;
							res.end(JSON.stringify({ ok: false, message: 'Invalid .pen filename' }));
							return;
						}
						const parsed = JSON.parse(payload.json ?? '');
						if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.children)) {
							res.statusCode = 400;
							res.end(JSON.stringify({ ok: false, message: 'Invalid .pen document structure' }));
							return;
						}
						const penPath = join(flowsDir, file);
						writeFileSync(penPath, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');
						const mdPath = join(flowsDir, file.replace(/\.pen$/, '.md'));
						linkPenInStoryMarkdown(mdPath, `docs/ux/flows/${file}`);
						const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
						if (mod) server.moduleGraph.invalidateModule(mod);
						res.statusCode = 200;
						res.end(JSON.stringify({ ok: true, path: `docs/ux/flows/${file}` }));
					} catch {
						res.statusCode = 400;
						res.end(JSON.stringify({ ok: false, message: 'Could not save .pen file' }));
					}
				});
			});
		},
	};
}
