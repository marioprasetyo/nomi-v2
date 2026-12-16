#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const uxDir = process.env.NOMI_UX_DIR ?? join(here, '..', 'docs', 'ux');
const flowsDir = join(uxDir, 'flows');
const indexPath = join(uxDir, 'INDEX.md');

const usage = `Usage: node scripts/new-user-story.mjs <DOMAIN> <slug> "<title>" [--route <route>]...

  DOMAIN  upper-case area, existing or new: AUTH, HOME, CHAT, BUILD, APPS, INBOX, SET, SYS, MARKET…
  slug    kebab-case file slug, e.g. voice-notes
  title   short story title, e.g. "Record and send a voice note"
  --route a page under frontend-new/src/routes, e.g. /(app)/chat/[id] (repeatable)

Example: node scripts/new-user-story.mjs CHAT voice-notes "Record and send a voice note" --route "/(app)/chat/[id]"`;

function domainWidgets(domain, frameId, stepIndex, tone) {
	if (tone === 'error') {
		return [
			{
				id: `${frameId}-err-banner`,
				type: 'frame',
				name: 'Error StateBanner',
				width: 'fill_container',
				height: 88,
				fill: '$nv-danger-soft',
				stroke: { fill: '$nv-danger', thickness: 1 },
				cornerRadius: 10,
				layout: 'vertical',
				gap: 4,
				padding: [12, 14, 12, 14],
				children: [
					{
						id: `${frameId}-err-t`,
						type: 'text',
						name: 'Error heading',
						content: 'Aksi belum berhasil',
						fontSize: 13,
						fontWeight: '600',
						fontFamily: 'Geist',
						fill: '$nv-danger',
					},
					{
						id: `${frameId}-err-d`,
						type: 'text',
						name: 'Error detail',
						content: 'Periksa koneksi atau data yang dimasukkan, lalu coba lagi.',
						fontSize: 12,
						fontWeight: '400',
						fontFamily: 'Geist',
						fill: '$nv-text-2',
					},
				],
			},
		];
	}

	if (domain === 'AUTH') {
		if (stepIndex === 1) {
			return [
				{
					id: `${frameId}-otp-row`,
					type: 'frame',
					name: 'OtpInput (6 digits)',
					width: 'fill_container',
					height: 54,
					fill: '$nv-bg',
					stroke: { fill: '$nv-accent', thickness: 1 },
					cornerRadius: 10,
					layout: 'horizontal',
					padding: [14, 16, 14, 16],
					children: [
						{
							id: `${frameId}-otp-val`,
							type: 'text',
							name: 'OTP digits',
							content: '4   8   2   9   1   0',
							fontSize: 18,
							fontWeight: '600',
							fontFamily: 'Geist Mono',
							fill: '$nv-text',
						},
					],
				},
				{
					id: `${frameId}-resend`,
					type: 'text',
					name: 'Resend countdown',
					content: 'Kirim ulang dalam 45 detik · Ganti email',
					fontSize: 12,
					fontWeight: '400',
					fontFamily: 'Geist Mono',
					fill: '$nv-text-3',
				},
			];
		}
		return [
			{
				id: `${frameId}-google`,
				type: 'frame',
				name: 'Google OAuth button',
				width: 'fill_container',
				height: 44,
				fill: '$nv-surface-2',
				stroke: { fill: '$nv-border-strong', thickness: 1 },
				cornerRadius: 8,
				layout: 'horizontal',
				padding: [12, 14, 12, 14],
				children: [
					{
						id: `${frameId}-google-txt`,
						type: 'text',
						name: 'Google label',
						content: 'Lanjutkan dengan Google',
						fontSize: 13,
						fontWeight: '600',
						fontFamily: 'Geist',
						fill: '$nv-text',
					},
				],
			},
			{
				id: `${frameId}-email`,
				type: 'frame',
				name: 'Email input',
				width: 'fill_container',
				height: 44,
				fill: '$nv-bg',
				stroke: { fill: '$nv-border-strong', thickness: 1 },
				cornerRadius: 8,
				layout: 'horizontal',
				padding: [12, 14, 12, 14],
				children: [
					{
						id: `${frameId}-email-ph`,
						type: 'text',
						name: 'Email value',
						content: 'budi@warungkopi.id',
						fontSize: 13,
						fontWeight: '400',
						fontFamily: 'Geist',
						fill: '$nv-text-2',
					},
				],
			},
		];
	}

	if (domain === 'CHAT' || domain === 'HOME') {
		return [
			{
				id: `${frameId}-turn`,
				type: 'frame',
				name: 'Crew reply turn',
				width: 'fill_container',
				height: 82,
				fill: '$nv-surface-2',
				stroke: { fill: '$nv-border', thickness: 1 },
				cornerRadius: 10,
				layout: 'vertical',
				gap: 4,
				padding: [12, 14, 12, 14],
				children: [
					{
						id: `${frameId}-turn-who`,
						type: 'text',
						name: 'Crew sender',
						content: 'Koda · Reading src/routes/+page.svelte',
						fontSize: 11,
						fontWeight: '600',
						fontFamily: 'Geist Mono',
						fill: '$nv-accent',
					},
					{
						id: `${frameId}-turn-msg`,
						type: 'text',
						name: 'Crew reply',
						content: 'Kasir Warung Kopi Bu Siti siap dipakai dengan laporan Rp 249.000 hari ini.',
						fontSize: 13,
						fontWeight: '400',
						fontFamily: 'Geist',
						fill: '$nv-text',
					},
				],
			},
			{
				id: `${frameId}-composer`,
				type: 'frame',
				name: 'PromptComposer',
				width: 'fill_container',
				height: 46,
				fill: '$nv-bg',
				stroke: { fill: '$nv-border-strong', thickness: 1 },
				cornerRadius: 12,
				layout: 'horizontal',
				padding: [12, 14, 12, 14],
				children: [
					{
						id: `${frameId}-composer-ph`,
						type: 'text',
						name: 'Composer input',
						content: 'Minta Nomi ubah atau bangun fitur…',
						fontSize: 13,
						fontWeight: '400',
						fontFamily: 'Geist',
						fill: '$nv-text-3',
					},
				],
			},
		];
	}

	if (domain === 'BUILD' || domain === 'APPS') {
		return [
			{
				id: `${frameId}-tabs`,
				type: 'frame',
				name: 'PreviewBar switcher',
				width: 'fill_container',
				height: 36,
				fill: '$nv-bg',
				stroke: { fill: '$nv-border', thickness: 1 },
				cornerRadius: 8,
				layout: 'horizontal',
				padding: [8, 12, 8, 12],
				children: [
					{
						id: `${frameId}-tabs-lbl`,
						type: 'text',
						name: 'Workspace tabs',
						content: 'Preview   ·   Code   ·   Database   ·   v3 live',
						fontSize: 11,
						fontWeight: '600',
						fontFamily: 'Geist Mono',
						fill: '$nv-text-2',
					},
				],
			},
			{
				id: `${frameId}-app-card`,
				type: 'frame',
				name: 'ProjectCard',
				width: 'fill_container',
				height: 82,
				fill: '$nv-surface-2',
				stroke: { fill: '$nv-border', thickness: 1 },
				cornerRadius: 10,
				layout: 'vertical',
				gap: 4,
				padding: [12, 14, 12, 14],
				children: [
					{
						id: `${frameId}-app-name`,
						type: 'text',
						name: 'Project name',
						content: 'Warung Kopi Bu Siti POS',
						fontSize: 13,
						fontWeight: '600',
						fontFamily: 'Geist',
						fill: '$nv-text',
					},
					{
						id: `${frameId}-app-meta`,
						type: 'text',
						name: 'Project status',
						content: 'warungkopi.nomi.app · 3 deploys · Postgres OK',
						fontSize: 11,
						fontWeight: '400',
						fontFamily: 'Geist Mono',
						fill: '$nv-accent',
					},
				],
			},
		];
	}

	return [
		{
			id: `${frameId}-sample`,
			type: 'frame',
			name: 'Content row',
			width: 'fill_container',
			height: 76,
			fill: '$nv-surface-2',
			stroke: { fill: '$nv-border', thickness: 1 },
			cornerRadius: 10,
			layout: 'vertical',
			gap: 4,
			padding: [12, 14, 12, 14],
			children: [
				{
					id: `${frameId}-sample-title`,
					type: 'text',
					name: 'Row title',
					content: 'Warung Kopi Bu Siti',
					fontSize: 13,
					fontWeight: '600',
					fontFamily: 'Geist',
					fill: '$nv-text',
				},
				{
					id: `${frameId}-sample-meta`,
					type: 'text',
					name: 'Row meta',
					content: 'Rp 249.000 · 26 Jul 2026 · Budi Santoso',
					fontSize: 11,
					fontWeight: '400',
					fontFamily: 'Geist Mono',
					fill: '$nv-text-3',
				},
			],
		},
	];
}

export function buildStarterPen({ id, title, routes, domain = '', previewUrl = null, userStory = '', happyPath = [], states = [] }) {
	const resolvedDomain = domain || id.split('-')[0];
	const route = routes[0] ?? '/';
	const slugBase = id.toLowerCase();
	const steps = happyPath.length > 0
		? happyPath.slice(0, 3)
		: [
				`Open ${route} with real Indonesian builder context.`,
				'Complete the primary action with clear, honest progress.',
				'Confirm the completed state or recover cleanly.',
			];
	const errorCopy =
		states.find((s) => s.name.toLowerCase() === 'error')?.behaviour ??
		'Koneksi terputus. Periksa internet kamu, lalu coba lagi.';
	const emptyCopy =
		states.find((s) => s.name.toLowerCase() === 'empty')?.behaviour ??
		'Belum ada data. Mulai langkah pertamamu di sini.';

	const frameW = 393;
	const frameH = 740;
	const gapX = 110;

	const makeFrame = (frameId, name, x, y, eyebrow, heading, body, ctaLabel, stepIndex, tone = 'default') => ({
		id: frameId,
		type: 'frame',
		name,
		x,
		y,
		width: frameW,
		height: frameH,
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
				height: 390,
				fill: tone === 'error' ? '$nv-danger-soft' : '$nv-surface',
				stroke: { fill: tone === 'error' ? '$nv-danger' : '$nv-border-strong', thickness: 1 },
				cornerRadius: 14,
				layout: 'vertical',
				gap: 12,
				padding: [18, 18, 18, 18],
				children: [
					{
						id: `${frameId}-badge`,
						type: 'frame',
						name: 'State badge',
						width: 158,
						height: 24,
						fill: tone === 'error' ? '$nv-danger' : '$nv-accent-soft',
						cornerRadius: 999,
						layout: 'horizontal',
						padding: [4, 10, 4, 10],
						children: [
							{
								id: `${frameId}-badge-txt`,
								type: 'text',
								name: 'State label',
								content: tone === 'error' ? 'Error recovery' : tone === 'empty' ? 'Empty state' : route.replace(/\/\([^)]+\)/g, '') || '/',
								fontSize: 11,
								fontWeight: '600',
								fontFamily: 'Geist Mono',
								fill: tone === 'error' ? '$nv-accent-ink' : '$nv-accent',
							},
						],
					},
					{
						id: `${frameId}-body`,
						type: 'text',
						name: 'State description',
						content: body.slice(0, 170),
						fontSize: 13,
						fontWeight: '400',
						fontFamily: 'Geist',
						fill: '$nv-text-2',
					},
					...domainWidgets(resolvedDomain, frameId, stepIndex, tone),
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
						content: ctaLabel,
						fontSize: 14,
						fontWeight: '600',
						fontFamily: 'Geist',
						fill: '$nv-accent-ink',
					},
				],
			},
		],
	});

	const f1 = `${slugBase}-step-1`;
	const f2 = `${slugBase}-step-2`;
	const f3 = `${slugBase}-step-3`;
	const fEmpty = `${slugBase}-empty`;
	const fErr = `${slugBase}-error`;
	const liveRoute = route.replace(/\/\([^)]+\)/g, '') || '/';

	return {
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
			makeFrame(f1, `${id} / 1 · Entry`, 0, 0, 'Entry', title, steps[0], resolvedDomain === 'AUTH' ? 'Lanjutkan dengan email' : 'Continue', 0, 'default'),
			makeFrame(
				f2,
				`${id} / 2 · Active`,
				frameW + gapX,
				0,
				resolvedDomain === 'AUTH' ? 'Verify' : 'In progress',
				resolvedDomain === 'AUTH' ? 'Verifikasi kode 6 digit' : 'Active step',
				steps[1] ?? 'Complete the action with clear progress and honest status.',
				resolvedDomain === 'AUTH' ? 'Verifikasi kode' : 'Confirm',
				1,
				'default',
			),
			makeFrame(
				f3,
				`${id} / 3 · Complete`,
				(frameW + gapX) * 2,
				0,
				'Populated',
				resolvedDomain === 'AUTH' ? 'Akun siap digunakan' : 'Done state',
				steps[2] ?? 'Result confirmed and ready for the next action.',
				'Open result',
				2,
				'default',
			),
			makeFrame(fEmpty, `${id} / Empty`, 0, frameH + 120, 'Empty', 'Empty state', emptyCopy, 'Start now', 3, 'empty'),
			makeFrame(fErr, `${id} / Error`, frameW + gapX, frameH + 120, 'Error', 'Recoverable error', errorCopy, 'Try again', 4, 'error'),
		],
		flow: {
			storyId: id,
			route,
			sections: [
				{ id: `${slugBase}-happy`, title, ...(userStory ? { description: userStory } : {}), frameIds: [f1, f2, f3] },
				{ id: `${slugBase}-states`, title: 'Empty & error recovery', frameIds: [fEmpty, fErr] },
			],
			frames: {
				[f1]: { state: 'populated', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
				[f2]: { state: 'loading', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
				[f3]: { state: 'populated', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
				[fEmpty]: { state: 'empty', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
				[fErr]: { state: 'error', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
			},
			edges: [
				{
					id: `${slugBase}-e1`,
					fromFrameId: f1,
					fromNodeId: `${f1}-cta`,
					toFrameId: f2,
					fromSide: 'right',
					toSide: 'left',
					label: 'Continue',
					kind: 'happy',
				},
				{
					id: `${slugBase}-e2`,
					fromFrameId: f2,
					fromNodeId: `${f2}-cta`,
					toFrameId: f3,
					fromSide: 'right',
					toSide: 'left',
					label: 'Confirm',
					kind: 'happy',
				},
				{
					id: `${slugBase}-e3`,
					fromFrameId: f2,
					toFrameId: fErr,
					fromSide: 'bottom',
					toSide: 'top',
					label: 'Request fails',
					kind: 'error',
				},
				{
					id: `${slugBase}-e4`,
					fromFrameId: fErr,
					toFrameId: f2,
					fromSide: 'left',
					toSide: 'bottom',
					label: 'Retry',
					kind: 'branch',
				},
				{
					id: `${slugBase}-e5`,
					fromFrameId: fEmpty,
					toFrameId: f1,
					fromSide: 'top',
					toSide: 'bottom',
					label: 'First action',
					kind: 'branch',
				},
			],
		},
	};
}

function fail(message) {
	console.error(`${message}\n\n${usage}`);
	process.exit(1);
}

function main() {
	const args = process.argv.slice(2);
	const routes = [];
	const positional = [];
	for (let i = 0; i < args.length; i++) {
		if (args[i] === '--route') routes.push(args[++i] ?? '');
		else if (args[i] === '-h' || args[i] === '--help') {
			console.log(usage);
			process.exit(0);
		} else positional.push(args[i]);
	}

	const [domain, slug, title] = positional;
	if (!domain || !slug || !title) fail('Missing <DOMAIN>, <slug> or "<title>".');
	if (!/^[A-Z]{2,10}$/.test(domain)) fail(`DOMAIN must be 2–10 upper-case letters, got "${domain}".`);
	if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail(`slug must be kebab-case, got "${slug}".`);
	if (title.includes('|')) fail('title cannot contain "|".');
	for (const r of routes) if (!r.startsWith('/')) fail(`route must start with "/", got "${r}".`);

	const used = readdirSync(flowsDir)
		.map((f) => f.match(new RegExp(`^${domain}-(\\d{2})-`)))
		.filter(Boolean)
		.map((m) => Number(m[1]));
	const id = `${domain}-${String((used.length ? Math.max(...used) : 0) + 1).padStart(2, '0')}`;
	const file = `${id}-${slug}.md`;
	const penFile = `${id}-${slug}.pen`;
	if (existsSync(join(flowsDir, file))) fail(`${file} already exists.`);

	const routeList = routes.length ? routes.map((r) => `\`${r}\``).join(', ') : '`/`';
	const penRel = `docs/ux/flows/${penFile}`;
	const template = readFileSync(join(flowsDir, '_TEMPLATE.md'), 'utf8');
	const story = template
		.replace(/^# .+$/m, `# ${id} — ${title}`)
		.replace(/^- \*\*Status:\*\* .+$/m, '- **Status:** `proposed`')
		.replace(/^- \*\*Domain:\*\* .+$/m, `- **Domain:** ${domain}`)
		.replace(/^- \*\*Routes:\*\* .+$/m, `- **Routes:** ${routeList}`)
		.replace(/^- \*\*Pen:\*\* .+$/m, `- **Pen:** \`${penRel}\``);

	const row = `| [${id}](flows/${file}) | ${title} | ${routeList} | \`proposed\` |`;
	const lines = readFileSync(indexPath, 'utf8').split('\n');
	const heading = lines.findIndex((l) => l === `## ${domain}` || l.startsWith(`## ${domain} `));
	let index;
	if (heading === -1) {
		const body = lines.join('\n').replace(/\n+$/, '');
		index = `${body}\n\n## ${domain}\n\n| ID | Story | Routes | Status |\n|---|---|---|---|\n${row}\n`;
	} else {
		let last = heading;
		for (let i = heading + 1; i < lines.length && !lines[i].startsWith('## '); i++) if (lines[i].startsWith('|')) last = i;
		lines.splice(last + 1, 0, row);
		index = lines.join('\n');
	}

	const penDoc = buildStarterPen({ id, title, routes: routes.length ? routes : ['/'] });
	writeFileSync(join(flowsDir, file), story);
	writeFileSync(join(flowsDir, penFile), `${JSON.stringify(penDoc, null, 2)}\n`);
	writeFileSync(indexPath, index);
	console.log(`Created docs/ux/flows/${file}, ${penRel}, and added ${id} to docs/ux/INDEX.md.
Next: write the User story and Acceptance sections, refine the frames and flow arrows in /flows, then open your PR.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	main();
}
