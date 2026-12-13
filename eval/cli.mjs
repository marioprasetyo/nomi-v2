#!/usr/bin/env node
/**
 * Nomi Release-Gate & Agent Benchmark CLI.
 *
 * Examples:
 *   # Deterministic zero-cost PR / release smoke gate (all 12 agents)
 *   node eval/cli.mjs --suite release-smoke --mode mock --api-url http://127.0.0.1:18080
 *
 *   # Live LLM release gate (all 12 agents)
 *   EVAL_LLM_API_KEY=... node eval/cli.mjs --suite release-smoke --mode live --provider openai --model gpt-5
 *
 *   # Live Sora tuning benchmark (6-prompt fast subset x 3 replicates + 5-axis rubric judge + baseline diff)
 *   EVAL_LLM_API_KEY=... node eval/cli.mjs --suite sora-fast --mode live --replicates 3 --judge --baseline eval/baselines/sora-fast.json
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NomiEvalClient } from './lib/client.mjs';
import { compareToBaseline, formatMarkdownReport, summarizeRun } from './lib/report.mjs';
import { RELEASE_SMOKE_SCENARIOS } from './suites/release-smoke.mjs';
import { SORA_BENCHMARK_SCENARIOS, judgeSoraArtifact, validateSoraArtifact } from './suites/sora-benchmark.mjs';

export function parseArgs(argv) {
	const opts = {
		suite: 'release-smoke',
		mode: 'mock',
		agent: null,
		replicates: 1,
		apiUrl: process.env.EVAL_API_URL || 'http://127.0.0.1:18080',
		provider: process.env.EVAL_LLM_PROVIDER || 'openai_compatible',
		model: process.env.EVAL_LLM_MODEL || '',
		baseUrl: process.env.EVAL_LLM_BASE_URL || '',
		apiKey: process.env.EVAL_LLM_API_KEY || '',
		mockLlmUrl: process.env.EVAL_MOCK_LLM_URL || 'http://mock-llm:4010/v1',
		judge: false,
		judgeModel: process.env.EVAL_JUDGE_MODEL || 'gpt-4o-mini',
		judgeApiUrl: process.env.EVAL_JUDGE_API_URL || 'https://api.openai.com/v1',
		judgeApiKey: process.env.EVAL_JUDGE_API_KEY || process.env.EVAL_LLM_API_KEY || '',
		baseline: null,
		saveBaseline: null,
		failOnRegression: false,
		outDir: resolve('eval/results'),
	};

	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		const next = () => argv[++i];
		if (arg === '--suite') opts.suite = next();
		else if (arg === '--mode') opts.mode = next();
		else if (arg === '--agent') opts.agent = next();
		else if (arg === '--replicates') opts.replicates = Math.max(1, Number(next()) || 1);
		else if (arg === '--api-url') opts.apiUrl = next();
		else if (arg === '--provider') opts.provider = next();
		else if (arg === '--model') opts.model = next();
		else if (arg === '--base-url') opts.baseUrl = next();
		else if (arg === '--judge') opts.judge = true;
		else if (arg === '--judge-model') opts.judgeModel = next();
		else if (arg === '--baseline') opts.baseline = next();
		else if (arg === '--save-baseline') opts.saveBaseline = next();
		else if (arg === '--fail-on-regression') opts.failOnRegression = true;
		else if (arg === '--out') opts.outDir = resolve(next());
	}

	if (opts.mode === 'mock') {
		opts.provider = 'openai_compatible';
		opts.model = opts.model || 'nomi-eval-mock';
		opts.baseUrl = opts.mockLlmUrl;
		opts.apiKey = opts.apiKey || 'eval-mock-key';
	} else {
		opts.model = opts.model || 'gpt-4o-mini';
	}
	return opts;
}

export function selectScenarios(suite, agentFilter) {
	let scenarios;
	if (suite === 'release-smoke') scenarios = RELEASE_SMOKE_SCENARIOS;
	else if (suite === 'sora-fast') scenarios = SORA_BENCHMARK_SCENARIOS.filter((s) => s.fast);
	else if (suite === 'sora-full') scenarios = SORA_BENCHMARK_SCENARIOS;
	else throw new Error(`Unknown suite: ${suite} (expected release-smoke | sora-fast | sora-full)`);

	if (agentFilter) {
		const wanted = new Set(agentFilter.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));
		scenarios = scenarios.filter((s) => wanted.has(s.agent.toLowerCase()));
	}
	if (!scenarios.length) throw new Error(`No scenarios matched suite="${suite}" agent="${agentFilter}"`);
	return scenarios;
}

async function run() {
	const opts = parseArgs(process.argv.slice(2));
	if (opts.mode === 'live' && !opts.apiKey) {
		throw new Error('EVAL_LLM_API_KEY is required in --mode live');
	}

	const scenarios = selectScenarios(opts.suite, opts.agent);
	const client = new NomiEvalClient(opts.apiUrl);

	console.log(`Waiting for isolated Nomi backend at ${opts.apiUrl}...`);
	await client.waitForHealth();

	const runId = `${opts.suite}-${opts.mode}-${new Date().toISOString().replace(/[:.]/g, '-')}`;
	const startedAt = new Date().toISOString();

	const email = `eval-${Date.now()}@nomi.local`;
	await client.registerAdmin({ email, password: 'EvalPassword123!', orgName: 'Nomi Release Eval' });
	await client.configureDefaultModel({
		label: `Eval (${opts.mode}: ${opts.model})`,
		provider: opts.provider,
		modelId: opts.model,
		apiKey: opts.apiKey,
		baseUrl: opts.baseUrl || null,
	});

	const results = [];
	const isSoraSuite = opts.suite.startsWith('sora-');

	for (const scenario of scenarios) {
		for (let rep = 1; rep <= opts.replicates; rep++) {
			const id = opts.replicates > 1 ? `${scenario.id}#${rep}` : scenario.id;
			const sessionId = await client.createSession();
			let passed = false;
			let durationMs = 0;
			let failures = [];
			let judgeScore = null;
			let notes = '';

			try {
				const turn = await client.runTurn(sessionId, scenario.prompt, {
					timeoutMs: scenario.maxMs ? Math.max(scenario.maxMs, 120_000) : 240_000,
					autoApprove: true,
				});
				durationMs = turn.durationMs;

				if (isSoraSuite) {
					const studio = await client.getDesignStudio(sessionId).catch(() => null);
					const previews = Array.isArray(studio?.previews) ? studio.previews : [];
					const latest = previews.sort((a, b) => (b.version || 0) - (a.version || 0))[0] || null;
					const entryFile = scenario.kind === 'design' || scenario.kind === 'asset' ? 'canvas.pen' : 'index.html';
					const content = latest?.preview_token ? await client.fetchPreviewFile(latest.preview_token, entryFile) : '';
					failures = validateSoraArtifact(scenario, { preview: latest, content });
					if (opts.judge && content && opts.judgeApiKey) {
						const judged = await judgeSoraArtifact({
							scenario,
							content,
							apiUrl: opts.judgeApiUrl,
							apiKey: opts.judgeApiKey,
							model: opts.judgeModel,
						});
						judgeScore = judged.total;
						notes = judged.notes || '';
					}
				} else {
					failures = scenario.check(turn);
				}
				passed = failures.length === 0;
			} catch (err) {
				failures = [String(err?.message || err)];
				passed = false;
			}

			console.log(`[${passed ? 'PASS' : 'FAIL'}] ${id} (${scenario.agent}) ${durationMs}ms${judgeScore !== null ? ` score=${judgeScore}/25` : ''}${failures.length ? ` — ${failures.join('; ')}` : ''}`);
			results.push({ id, scenarioId: scenario.id, replicate: rep, agent: scenario.agent, passed, durationMs, judgeScore, failures, notes });
		}
	}

	const finishedAt = new Date().toISOString();
	const report = summarizeRun({ suite: opts.suite, mode: opts.mode, model: opts.model, results, startedAt, finishedAt });
	const baseline = opts.baseline ? JSON.parse(readFileSync(opts.baseline, 'utf8')) : null;
	const comparison = compareToBaseline(report, baseline);
	const markdown = formatMarkdownReport(report, comparison);

	mkdirSync(opts.outDir, { recursive: true });
	const jsonPath = join(opts.outDir, `${runId}.json`);
	const mdPath = join(opts.outDir, `${runId}.md`);
	writeFileSync(jsonPath, JSON.stringify({ report, comparison }, null, 2));
	writeFileSync(mdPath, markdown);

	if (opts.saveBaseline) {
		writeFileSync(resolve(opts.saveBaseline), JSON.stringify(report, null, 2));
	}
	if (process.env.GITHUB_STEP_SUMMARY) {
		writeFileSync(process.env.GITHUB_STEP_SUMMARY, markdown, { flag: 'a' });
	}

	console.log(`\nReport written to:\n  JSON: ${jsonPath}\n  MD:   ${mdPath}`);
	if (report.summary.failed > 0) {
		process.exitCode = 1;
	}
	if (opts.failOnRegression && comparison.regressions.length > 0) {
		console.error('Baseline regressions detected:', comparison.regressions);
		process.exitCode = 1;
	}
}

if (import.meta.url === `file://${process.argv[1]}`) {
	run().catch((err) => {
		console.error(err);
		process.exit(1);
	});
}
