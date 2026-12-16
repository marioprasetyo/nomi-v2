const SAFE_PEN_NAME = /^[A-Z]{2,10}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.pen$/;
const SAFE_DOMAIN = /^[A-Z]{2,10}$/;
const SAFE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SAFE_REF = /^[A-Za-z0-9._/-]{1,120}$/;

function json(data, status = 200, extraHeaders = {}) {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'no-store',
			...extraHeaders,
		},
	});
}

export function isSameOrigin(request, url) {
	const origin = request.headers.get('origin');
	if (!origin) return true;
	return origin === url.origin;
}

function resolveToken(request, env) {
	const headerToken = request.headers.get('x-github-token')?.trim();
	if (headerToken) return { token: headerToken, source: 'user' };
	const envToken = env.GITHUB_TOKEN?.trim();
	if (envToken) return { token: envToken, source: 'server' };
	return { token: '', source: 'none' };
}

function encodeBase64Utf8(text) {
	const bytes = new TextEncoder().encode(text);
	let binary = '';
	for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
	return btoa(binary);
}

function decodeBase64Utf8(b64) {
	const clean = b64.replace(/\s+/g, '');
	const binary = atob(clean);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return new TextDecoder().decode(bytes);
}

function parseSemver(branch) {
	const m = branch.match(/^staging\/(\d+)\.(\d+)\.(\d+)$/);
	if (!m) return null;
	return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function pickNewestStagingBranch(branchNames) {
	const staging = branchNames
		.map((name) => ({ name, v: parseSemver(name) }))
		.filter((item) => item.v !== null)
		.sort((a, b) => b.v[0] - a.v[0] || b.v[1] - a.v[1] || b.v[2] - a.v[2]);
	return staging[0]?.name ?? 'main';
}

function buildStarterPenJson(id, title, route) {
	const slugBase = id.toLowerCase();
	const liveRoute = route.replace(/\/\([^)]+\)/g, '') || '/';
	const f1 = `${slugBase}-step-1`;
	const f2 = `${slugBase}-step-2`;
	const fErr = `${slugBase}-error`;
	const makeFrame = (frameId, name, x, y, eyebrow, heading, body, cta, isError = false) => ({
		id: frameId,
		type: 'frame',
		name,
		x,
		y,
		width: 393,
		height: 740,
		fill: '$nv-bg',
		stroke: { fill: '$nv-border-strong', thickness: 1 },
		cornerRadius: 36,
		layout: 'vertical',
		gap: 16,
		padding: [48, 20, 24, 20],
		children: [
			{
				id: `${frameId}-bar`,
				type: 'frame',
				name: 'Top bar',
				width: 'fill_container',
				height: 36,
				fill: '$nv-rail',
				stroke: { fill: '$nv-border', thickness: 1 },
				cornerRadius: 10,
				layout: 'horizontal',
				padding: [8, 12, 8, 12],
				children: [
					{
						id: `${frameId}-eyebrow`,
						type: 'text',
						name: 'Route label',
						content: `${id} · ${eyebrow}`,
						fontSize: 11,
						fontWeight: '600',
						fontFamily: 'Geist Mono',
						fill: '$nv-text-3',
					},
				],
			},
			{
				id: `${frameId}-heading`,
				type: 'text',
				name: 'Screen heading',
				content: heading,
				fontSize: 20,
				fontWeight: '600',
				fontFamily: 'Geist',
				fill: '$nv-text',
			},
			{
				id: `${frameId}-card`,
				type: 'frame',
				name: 'Main surface card',
				width: 'fill_container',
				height: 360,
				fill: isError ? '$nv-danger-soft' : '$nv-surface',
				stroke: { fill: isError ? '$nv-danger' : '$nv-border-strong', thickness: 1 },
				cornerRadius: 14,
				layout: 'vertical',
				gap: 12,
				padding: [18, 18, 18, 18],
				children: [
					{
						id: `${frameId}-body`,
						type: 'text',
						name: 'State description',
						content: body,
						fontSize: 13,
						fontWeight: '400',
						fontFamily: 'Geist',
						fill: '$nv-text-2',
					},
				],
			},
			{
				id: `${frameId}-cta`,
				type: 'frame',
				name: 'Primary CTA',
				width: 'fill_container',
				height: 44,
				fill: '$nv-accent',
				cornerRadius: 8,
				layout: 'horizontal',
				padding: [12, 16, 12, 16],
				children: [
					{
						id: `${frameId}-cta-label`,
						type: 'text',
						name: 'Primary CTA label',
						content: cta,
						fontSize: 14,
						fontWeight: '600',
						fontFamily: 'Geist',
						fill: '$nv-accent-ink',
					},
				],
			},
		],
	});

	return JSON.stringify(
		{
			version: '2.6',
			variables: {
				'nv-bg': { type: 'color', value: '#0E0E11' },
				'nv-rail': { type: 'color', value: '#141418' },
				'nv-surface': { type: 'color', value: '#1A1A1F' },
				'nv-surface-2': { type: 'color', value: '#232329' },
				'nv-border': { type: 'color', value: '#2B2B33' },
				'nv-border-strong': { type: 'color', value: '#3B3B45' },
				'nv-text': { type: 'color', value: '#F2F2F5' },
				'nv-text-2': { type: 'color', value: '#A8A8B3' },
				'nv-text-3': { type: 'color', value: '#73737E' },
				'nv-accent': { type: 'color', value: '#34D399' },
				'nv-accent-ink': { type: 'color', value: '#06281C' },
				'nv-accent-soft': { type: 'color', value: '#133126' },
				'nv-danger': { type: 'color', value: '#F87171' },
				'nv-danger-soft': { type: 'color', value: '#35191A' },
				'nv-warn': { type: 'color', value: '#FBBF24' },
				'nv-info': { type: 'color', value: '#60A5FA' },
			},
			children: [
				makeFrame(f1, `${id} / 1 · Entry`, 0, 0, 'Entry', title, `Open ${liveRoute} with real Indonesian builder context.`, 'Continue'),
				makeFrame(f2, `${id} / 2 · Complete`, 503, 0, 'Populated', 'Completed state', 'Action confirmed and ready for the next step.', 'Done'),
				makeFrame(fErr, `${id} / Error`, 503, 860, 'Error', 'Recoverable error', 'Koneksi terputus. Periksa internet kamu, lalu coba lagi.', 'Try again', true),
			],
			flow: {
				storyId: id,
				route,
				sections: [{ id: `${slugBase}-main`, title, frameIds: [f1, f2, fErr] }],
				frames: {
					[f1]: { state: 'populated', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
					[f2]: { state: 'populated', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
					[fErr]: { state: 'error', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
				},
				edges: [
					{ id: `${slugBase}-e1`, fromFrameId: f1, fromNodeId: `${f1}-cta`, toFrameId: f2, fromSide: 'right', toSide: 'left', label: 'Continue', kind: 'happy' },
					{ id: `${slugBase}-e2`, fromFrameId: f2, toFrameId: fErr, fromSide: 'bottom', toSide: 'top', label: 'Request fails', kind: 'error' },
				],
			},
		},
		null,
		2,
	);
}

function linkPenInMarkdown(markdown, penRel) {
	if (/^- \*\*Pen:\*\*/m.test(markdown)) {
		return markdown.replace(/^- \*\*Pen:\*\*.+$/m, `- **Pen:** \`${penRel}\``);
	}
	return markdown.replace(/^- \*\*Preview:\*\*.*$/m, (line) => `${line}\n- **Pen:** \`${penRel}\``);
}

function addStoryRowToIndex(indexMarkdown, domain, id, mdFile, title, route) {
	const row = `| [${id}](flows/${mdFile}) | ${title} | \`${route}\` | \`proposed\` |`;
	const lines = indexMarkdown.split('\n');
	const heading = lines.findIndex((l) => l === `## ${domain}` || l.startsWith(`## ${domain} `));
	if (heading === -1) {
		const body = lines.join('\n').replace(/\n+$/, '');
		return `${body}\n\n## ${domain}\n\n| ID | Story | Routes | Status |\n|---|---|---|---|\n${row}\n`;
	}
	let last = heading;
	for (let i = heading + 1; i < lines.length && !lines[i].startsWith('## '); i++) {
		if (lines[i].startsWith('|')) last = i;
	}
	lines.splice(last + 1, 0, row);
	return lines.join('\n');
}

export function createGalleryHandler({ fetcher = globalThis.fetch } = {}) {
	async function gh(repo, path, token, init = {}) {
		const headers = new Headers(init.headers);
		headers.set('accept', headers.get('accept') || 'application/vnd.github+json');
		headers.set('user-agent', 'nomi-flows-worker');
		headers.set('x-github-api-version', '2022-11-28');
		if (token) headers.set('authorization', `Bearer ${token}`);
		return fetcher(`https://api.github.com/repos/${repo}${path}`, { ...init, headers });
	}

	async function resolveBaseBranch(repo, token, requested) {
		if (requested && SAFE_REF.test(requested)) return requested;
		const res = await gh(repo, '/branches?per_page=100', token);
		if (!res.ok) return 'main';
		const list = await res.json();
		if (!Array.isArray(list)) return 'main';
		return pickNewestStagingBranch(list.map((b) => b.name).filter(Boolean));
	}

	async function getContentFile(repo, filePath, ref, token) {
		const res = await gh(repo, `/contents/${filePath}?ref=${encodeURIComponent(ref)}`, token);
		if (!res.ok) return null;
		const data = await res.json();
		if (!data || typeof data.content !== 'string') return null;
		return { sha: data.sha, text: decodeBase64Utf8(data.content) };
	}

	async function putContentFile(repo, filePath, branch, content, message, token, sha) {
		const body = {
			message,
			content: encodeBase64Utf8(content),
			branch,
			...(sha ? { sha } : {}),
		};
		const res = await gh(repo, `/contents/${filePath}`, token, {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body),
		});
		if (!res.ok) {
			const detail = await res.text().catch(() => '');
			throw new Error(`GitHub write failed for ${filePath} (${res.status}): ${detail.slice(0, 140)}`);
		}
		return res.json();
	}

	async function createBranchFrom(repo, baseBranch, newBranch, token) {
		const refRes = await gh(repo, `/git/ref/heads/${encodeURIComponent(baseBranch)}`, token);
		if (!refRes.ok) throw new Error(`Could not resolve base branch ${baseBranch}`);
		const refData = await refRes.json();
		const baseSha = refData?.object?.sha;
		if (!baseSha) throw new Error(`Missing commit SHA for ${baseBranch}`);
		const createRes = await gh(repo, '/git/refs', token, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ref: `refs/heads/${newBranch}`, sha: baseSha }),
		});
		if (!createRes.ok) throw new Error(`Could not create branch ${newBranch}`);
		return baseSha;
	}

	async function openPullRequest(repo, { title, head, base, body }, token) {
		const res = await gh(repo, '/pulls', token, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ title, head, base, body }),
		});
		if (!res.ok) return null;
		return res.json();
	}

	return {
		async fetch(request, env) {
			const url = new URL(request.url);
			const repo = env.GITHUB_REPO || 'triandamai/nomi-v2';
			const flowsEnv = env.FLOWS_ENV || 'staging';
			const appOrigin = env.PUBLIC_APP_ORIGIN || (flowsEnv === 'production' ? 'https://app.nomi.build' : 'https://app-staging.nomi.build');
			const landingOrigin = env.PUBLIC_LANDING_ORIGIN || (flowsEnv === 'production' ? 'https://nomi.build' : 'https://staging.nomi.build');

			if (url.pathname === '/' || url.pathname === '') {
				return Response.redirect(new URL('/flows', url), 302);
			}

			if (url.pathname === '/api/flows/config' && request.method === 'GET') {
				const { token, source } = resolveToken(request, env);
				return json({
					ok: true,
					env: flowsEnv,
					repo,
					appOrigin,
					landingOrigin,
					serverGitHubConfigured: Boolean(env.GITHUB_TOKEN?.trim()),
					canWrite: Boolean(token),
					tokenSource: source,
				});
			}

			if (url.pathname === '/api/flows/deploys' && request.method === 'GET') {
				const { token } = resolveToken(request, env);
				const baseBranch = await resolveBaseBranch(repo, token, url.searchParams.get('branch') || '');
				const commitsRes = await gh(repo, `/commits?sha=${encodeURIComponent(baseBranch)}&per_page=15`, token);
				if (!commitsRes.ok) {
					return json({ ok: false, message: 'Could not read deploy history from GitHub.' }, 502);
				}
				const commits = await commitsRes.json();
				const stagingUrl = env.STAGING_FLOWS_URL || 'https://nomi-gallery-staging.nomi.workers.dev/flows';
				const prodUrl = env.PROD_FLOWS_URL || 'https://nomi-gallery.nomi.workers.dev/flows';
				const deploys = (Array.isArray(commits) ? commits : []).map((c, index) => {
					const subject = String(c.commit?.message || '').split('\n')[0] || 'Commit';
					const prMatch = subject.match(/#(\d+)/);
					const sha = String(c.sha || '').slice(0, 7);
					const envName = flowsEnv === 'production' && index === 0 ? 'production' : baseBranch.startsWith('staging/') ? 'staging' : 'branch';
					return {
						id: `gh-${sha}`,
						env: envName,
						branch: baseBranch,
						sha,
						title: subject,
						author: c.author?.login || c.commit?.author?.name || 'team',
						deployedAt: c.commit?.committer?.date || new Date().toISOString(),
						prNumber: prMatch ? Number(prMatch[1]) : undefined,
						commitUrl: c.html_url,
						runUrl: `https://github.com/${repo}/actions`,
						url: envName === 'production' ? prodUrl : stagingUrl,
						deployedBy: 'github-actions[bot]',
						current: index === 0,
					};
				});
				return json({ ok: true, baseBranch, deploys });
			}

			if (url.pathname === '/api/flows/pen' && request.method === 'GET') {
				const file = url.searchParams.get('file')?.trim() || '';
				const ref = url.searchParams.get('ref')?.trim() || '';
				if (!SAFE_PEN_NAME.test(file)) {
					return json({ ok: false, message: 'Invalid .pen filename.' }, 400);
				}
				if (ref && !SAFE_REF.test(ref)) {
					return json({ ok: false, message: 'Invalid git reference.' }, 400);
				}
				const { token } = resolveToken(request, env);
				const targetRef = ref || (await resolveBaseBranch(repo, token, ''));
				const res = await gh(repo, `/contents/docs/ux/flows/${file}?ref=${encodeURIComponent(targetRef)}`, token, {
					headers: { accept: 'application/vnd.github.raw+json' },
				});
				if (!res.ok) {
					return json({ ok: false, message: 'Flow file not found on that branch.' }, res.status === 404 ? 404 : 502);
				}
				const text = await res.text();
				return json({ ok: true, file, ref: targetRef, json: text });
			}

			if (url.pathname === '/api/flows/save' && request.method === 'POST') {
				if (!isSameOrigin(request, url)) {
					return json({ ok: false, message: 'Cross-origin requests are not allowed.' }, 403);
				}
				const { token } = resolveToken(request, env);
				if (!token) {
					return json({ ok: false, message: 'Connect GitHub to save .pen edits directly to the repository.' }, 401);
				}
				let payload;
				try {
					payload = await request.json();
				} catch {
					return json({ ok: false, message: 'Invalid request body.' }, 400);
				}
				const file = String(payload?.file || '').trim();
				if (!SAFE_PEN_NAME.test(file)) {
					return json({ ok: false, message: 'Invalid .pen filename.' }, 400);
				}
				let parsed;
				try {
					parsed = JSON.parse(String(payload?.json || ''));
				} catch {
					return json({ ok: false, message: 'Invalid .pen JSON.' }, 400);
				}
				if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.children)) {
					return json({ ok: false, message: 'Invalid .pen document structure.' }, 400);
				}

				const storyId = file.split('-').slice(0, 2).join('-');
				const formatted = `${JSON.stringify(parsed, null, 2)}\n`;
				const penRel = `docs/ux/flows/${file}`;
				const mdRel = `docs/ux/flows/${file.replace(/\.pen$/, '.md')}`;

				try {
					const baseBranch = await resolveBaseBranch(repo, token, String(payload?.baseBranch || ''));
					const stamp = Date.now().toString(36);
					const branch = `flows/${storyId.toLowerCase()}-${stamp}`;
					await createBranchFrom(repo, baseBranch, branch, token);

					const existingPen = await getContentFile(repo, penRel, branch, token);
					const commitMsg = String(payload?.message || '').trim() || `feat(flows): update ${storyId} .pen flow`;
					const penCommit = await putContentFile(repo, penRel, branch, formatted, commitMsg, token, existingPen?.sha);

					const existingMd = await getContentFile(repo, mdRel, branch, token);
					if (existingMd) {
						const linked = linkPenInMarkdown(existingMd.text, penRel);
						if (linked !== existingMd.text) {
							await putContentFile(repo, mdRel, branch, linked, `docs(ux): link ${storyId} .pen file`, token, existingMd.sha);
						}
					}

					const pr = await openPullRequest(
						repo,
						{
							title: commitMsg,
							head: branch,
							base: baseBranch,
							body: `Updated \`${penRel}\` from Nomi Flows (${flowsEnv}).`,
						},
						token,
					);

					return json({
						ok: true,
						path: penRel,
						branch,
						baseBranch,
						commitUrl: penCommit?.commit?.html_url ?? null,
						prUrl: pr?.html_url ?? null,
						prNumber: pr?.number ?? null,
					});
				} catch {
					return json({ ok: false, message: 'Could not save to GitHub. Check repository permissions and try again.' }, 502);
				}
			}

			if (url.pathname === '/api/flows/create-story' && request.method === 'POST') {
				if (!isSameOrigin(request, url)) {
					return json({ ok: false, message: 'Cross-origin requests are not allowed.' }, 403);
				}
				const { token } = resolveToken(request, env);
				if (!token) {
					return json({ ok: false, message: 'Connect GitHub to create user stories from staging or production.' }, 401);
				}
				let payload;
				try {
					payload = await request.json();
				} catch {
					return json({ ok: false, message: 'Invalid request body.' }, 400);
				}
				const domain = String(payload?.domain || '').trim().toUpperCase();
				const slug = String(payload?.slug || '').trim().toLowerCase();
				const title = String(payload?.title || '').trim();
				const route = String(payload?.route || '/').trim();
				if (!SAFE_DOMAIN.test(domain) || !SAFE_SLUG.test(slug) || !title || !route.startsWith('/')) {
					return json({ ok: false, message: 'Provide a valid domain, kebab-case slug, title, and route starting with /.' }, 400);
				}

				try {
					const baseBranch = await resolveBaseBranch(repo, token, String(payload?.baseBranch || ''));
					const dirRes = await gh(repo, `/contents/docs/ux/flows?ref=${encodeURIComponent(baseBranch)}`, token);
					if (!dirRes.ok) throw new Error('Could not list stories');
					const entries = await dirRes.json();
					const usedNums = (Array.isArray(entries) ? entries : [])
						.map((e) => String(e.name || '').match(new RegExp(`^${domain}-(\\d{2})-.*\\.md$`)))
						.filter(Boolean)
						.map((m) => Number(m[1]));
					const nextNum = String((usedNums.length ? Math.max(...usedNums) : 0) + 1).padStart(2, '0');
					const id = `${domain}-${nextNum}`;
					const mdFile = `${id}-${slug}.md`;
					const penFile = `${id}-${slug}.pen`;
					const penRel = `docs/ux/flows/${penFile}`;

					const templateFile = await getContentFile(repo, 'docs/ux/flows/_TEMPLATE.md', baseBranch, token);
					const indexFile = await getContentFile(repo, 'docs/ux/INDEX.md', baseBranch, token);
					if (!templateFile || !indexFile) throw new Error('Missing story template or index');

					const storyMd = templateFile.text
						.replace(/^# .+$/m, `# ${id} — ${title}`)
						.replace(/^- \*\*Status:\*\* .+$/m, '- **Status:** `proposed`')
						.replace(/^- \*\*Domain:\*\* .+$/m, `- **Domain:** ${domain}`)
						.replace(/^- \*\*Routes:\*\* .+$/m, `- **Routes:** \`${route}\``)
						.replace(/^- \*\*Pen:\*\* .+$/m, `- **Pen:** \`${penRel}\``);
					const penJson = `${buildStarterPenJson(id, title, route)}\n`;
					const nextIndex = addStoryRowToIndex(indexFile.text, domain, id, mdFile, title, route);

					const branch = `flows/${id.toLowerCase()}-${slug}`;
					await createBranchFrom(repo, baseBranch, branch, token);
					await putContentFile(repo, `docs/ux/flows/${mdFile}`, branch, storyMd, `feat(ux): add ${id} user story`, token);
					await putContentFile(repo, penRel, branch, penJson, `feat(flows): add ${id} starter .pen flow`, token);
					await putContentFile(repo, 'docs/ux/INDEX.md', branch, nextIndex, `docs(ux): index ${id}`, token, indexFile.sha);

					const pr = await openPullRequest(
						repo,
						{
							title: `feat(flows): add ${id} — ${title}`,
							head: branch,
							base: baseBranch,
							body: `Created \`docs/ux/flows/${mdFile}\` and \`${penRel}\` from Nomi Flows (${flowsEnv}).`,
						},
						token,
					);

					return json({
						ok: true,
						story: {
							id,
							slug,
							file: mdFile,
							domain,
							title,
							status: 'proposed',
							routes: [route],
							routeFiles: [],
							previewUrl: null,
							pr: pr?.number ? `#${pr.number}` : null,
							penPath: penRel,
							penJson,
							userStory: '',
							acceptance: [],
							happyPath: [],
							states: [],
							components: [],
						},
						branch,
						baseBranch,
						prUrl: pr?.html_url ?? null,
						prNumber: pr?.number ?? null,
					});
				} catch {
					return json({ ok: false, message: 'Could not create the user story PR on GitHub.' }, 502);
				}
			}

			return env.ASSETS.fetch(request);
		},
	};
}

export default createGalleryHandler();
