/**
 * Scorecard aggregation, baseline diffing, and Markdown/JSON report generation
 * for both release-gate smoke suites and live agent benchmarks.
 */

export function percentile(values, p) {
	if (!values.length) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
	return sorted[idx];
}

export function median(values) {
	if (!values.length) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function summarizeRun({ suite, mode, model, results, startedAt, finishedAt }) {
	const total = results.length;
	const passed = results.filter((r) => r.passed).length;
	const failed = total - passed;
	const latencies = results.map((r) => r.durationMs).filter((n) => Number.isFinite(n));
	const scores = results.map((r) => r.judgeScore).filter((n) => typeof n === 'number' && Number.isFinite(n));

	const byAgent = {};
	for (const row of results) {
		const key = row.agent || 'unknown';
		if (!byAgent[key]) byAgent[key] = { total: 0, passed: 0, latencies: [], scores: [] };
		byAgent[key].total += 1;
		if (row.passed) byAgent[key].passed += 1;
		if (Number.isFinite(row.durationMs)) byAgent[key].latencies.push(row.durationMs);
		if (typeof row.judgeScore === 'number') byAgent[key].scores.push(row.judgeScore);
	}

	const agentSummary = Object.fromEntries(
		Object.entries(byAgent).map(([agent, data]) => [
			agent,
			{
				total: data.total,
				passed: data.passed,
				passRate: Number((data.passed / data.total).toFixed(4)),
				p50Ms: Math.round(percentile(data.latencies, 50)),
				p95Ms: Math.round(percentile(data.latencies, 95)),
				medianScore: data.scores.length ? Number(median(data.scores).toFixed(2)) : null,
			},
		]),
	);

	return {
		suite,
		mode,
		model,
		startedAt,
		finishedAt,
		summary: {
			total,
			passed,
			failed,
			passRate: total ? Number((passed / total).toFixed(4)) : 0,
			p50Ms: Math.round(percentile(latencies, 50)),
			p95Ms: Math.round(percentile(latencies, 95)),
			medianScore: scores.length ? Number(median(scores).toFixed(2)) : null,
		},
		byAgent: agentSummary,
		results,
	};
}

/**
 * Compares a current benchmark report against a saved baseline report.
 * Flags regressions when pass rate drops, median rubric score drops by > maxScoreDrop,
 * or p95 latency increases beyond maxLatencyRatio.
 */
export function compareToBaseline(current, baseline, { maxScoreDrop = 1.0, maxLatencyRatio = 1.5 } = {}) {
	if (!baseline?.summary) return { hasBaseline: false, regressions: [], deltas: {} };
	const regressions = [];
	const passDelta = Number((current.summary.passRate - baseline.summary.passRate).toFixed(4));
	const scoreDelta =
		current.summary.medianScore !== null && baseline.summary.medianScore !== null
			? Number((current.summary.medianScore - baseline.summary.medianScore).toFixed(2))
			: null;
	const latencyRatio =
		baseline.summary.p95Ms > 0 ? Number((current.summary.p95Ms / baseline.summary.p95Ms).toFixed(2)) : null;

	if (current.summary.passRate < baseline.summary.passRate) {
		regressions.push(
			`Pass rate dropped from ${(baseline.summary.passRate * 100).toFixed(1)}% to ${(current.summary.passRate * 100).toFixed(1)}%`,
		);
	}
	if (scoreDelta !== null && scoreDelta < -maxScoreDrop) {
		regressions.push(
			`Median quality score dropped by ${Math.abs(scoreDelta)} pts (${baseline.summary.medianScore} -> ${current.summary.medianScore})`,
		);
	}
	if (latencyRatio !== null && latencyRatio > maxLatencyRatio) {
		regressions.push(
			`p95 latency regressed ${latencyRatio}x (${baseline.summary.p95Ms}ms -> ${current.summary.p95Ms}ms)`,
		);
	}

	return {
		hasBaseline: true,
		regressions,
		deltas: { passDelta, scoreDelta, latencyRatio },
	};
}

export function formatMarkdownReport(report, comparison = null) {
	const lines = [
		`# Nomi Release Eval & Benchmark Report`,
		'',
		`- **Suite:** \`${report.suite}\` | **Mode:** \`${report.mode}\` | **Model:** \`${report.model}\``,
		`- **Pass rate:** **${report.summary.passed}/${report.summary.total}** (${(report.summary.passRate * 100).toFixed(1)}%)`,
		`- **Latency:** p50 \`${report.summary.p50Ms}ms\` · p95 \`${report.summary.p95Ms}ms\``,
	];
	if (report.summary.medianScore !== null) {
		lines.push(`- **Median Rubric Score:** **${report.summary.medianScore} / 25**`);
	}
	if (comparison?.hasBaseline) {
		lines.push(
			`- **Baseline diff:** pass delta \`${comparison.deltas.passDelta >= 0 ? '+' : ''}${(comparison.deltas.passDelta * 100).toFixed(1)}%\`` +
				(comparison.deltas.scoreDelta !== null
					? ` · score delta \`${comparison.deltas.scoreDelta >= 0 ? '+' : ''}${comparison.deltas.scoreDelta}\``
					: '') +
				(comparison.deltas.latencyRatio !== null ? ` · p95 ratio \`${comparison.deltas.latencyRatio}x\`` : ''),
		);
		if (comparison.regressions.length) {
			lines.push('', '## Regressions Detected', ...comparison.regressions.map((r) => `- ${r}`));
		}
	}

	lines.push('', '## By Agent', '', '| Agent | Passed | Pass Rate | p50 | p95 | Median Score |', '|---|---:|---:|---:|---:|---:|');
	for (const [agent, stats] of Object.entries(report.byAgent)) {
		lines.push(
			`| \`${agent}\` | ${stats.passed}/${stats.total} | ${(stats.passRate * 100).toFixed(0)}% | ${stats.p50Ms}ms | ${stats.p95Ms}ms | ${stats.medianScore ?? '—'} |`,
		);
	}

	lines.push('', '## Scenario Results', '', '| Scenario | Agent | Status | Latency | Score | Notes |', '|---|---|---|---:|---:|---|');
	for (const row of report.results) {
		const status = row.passed ? 'PASS' : 'FAIL';
		const notes = row.failures?.length ? row.failures.join('; ') : row.notes || 'ok';
		lines.push(
			`| \`${row.id}\` | \`${row.agent}\` | ${status} | ${row.durationMs}ms | ${row.judgeScore ?? '—'} | ${notes.replace(/\|/g, '\\|')} |`,
		);
	}

	return lines.join('\n') + '\n';
}
