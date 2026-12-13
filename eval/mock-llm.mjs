#!/usr/bin/env node
/**
 * Deterministic OpenAI-compatible mock LLM server for isolated release-smoke testing.
 *
 * Supports both non-streaming JSON and streaming SSE on POST /v1/chat/completions.
 * When Nomi's orchestrator sends tool definitions matching a scripted scenario,
 * the server emits real structured tool_calls on the first turn so Nomi executes
 * the real Rust tool against Postgres, then returns a clean final reply once a
 * role="tool" message arrives.
 */

import http from 'node:http';
import { pathToFileURL } from 'node:url';

const PORT = Number(process.env.MOCK_LLM_PORT || 4010);

const TOOL_SCRIPTS = [
	{
		match: /expense|pengeluaran|kopi|rp\s*35\.?000|catat/i,
		toolNames: ['record_expense', 'add_expense', 'log_expense', 'record_transaction'],
		args: () => ({ amount: 35000, currency: 'IDR', category: 'food', description: 'Kopi susu di Kopi Teduh' }),
		reply: 'Tercatat: pengeluaran Rp 35.000 untuk Kopi susu di Kopi Teduh.',
	},
	{
		match: /remind|ingatkan|pengingat/i,
		toolNames: ['create_reminder', 'schedule_reminder', 'set_reminder'],
		args: () => ({ title: 'Bayar tagihan listrik', due_at: '2027-02-01T09:00:00Z' }),
		reply: 'Pengingat sudah dibuat untuk Bayar tagihan listrik pada 1 Feb 2027.',
	},
	{
		match: /health|berat badan|weight|tidur|sleep|kesehatan/i,
		toolNames: ['log_health', 'record_health', 'add_health_entry', 'record_metric'],
		args: () => ({ metric: 'weight', value: 68.5, unit: 'kg', notes: 'Pagi hari' }),
		reply: 'Data kesehatan tercatat: berat badan 68.5 kg.',
	},
	{
		match: /plan|rencana|roadmap|spec/i,
		toolNames: ['create_plan', 'save_plan', 'propose_plan'],
		args: () => ({ title: 'Rencana rilis Februari', items: ['Siapkan staging', 'Jalankan smoke test 12 agen', 'Deploy produksi'] }),
		reply: 'Rencana rilis Februari sudah dibuat dengan 3 langkah utama.',
	},
	{
		match: /design|desain|poster|canvas|deck|slide|video|sora/i,
		toolNames: ['save_preview', 'propose_directions', 'save_brief'],
		args: () => ({
			title: 'Kopi Teduh Landing',
			kind: 'design',
			files: [
				{
					path: 'canvas.pen',
					content: JSON.stringify({
						version: '1.0',
						variables: { 'color-bg': { type: 'color', value: '#F7F4EF' } },
						children: [{ type: 'frame', id: 'hero', name: 'Hero', width: 1440, height: 900, children: [] }],
					}),
				},
			],
		}),
		reply: 'Preview desain Kopi Teduh sudah disimpan dan siap ditinjau di Design Studio.',
	},
	{
		match: /personality|kepribadian|gaya bicara|tone/i,
		toolNames: ['update_personality', 'set_personality', 'save_personality'],
		args: () => ({ description: 'Ringkas, ramah, dan langsung ke inti dalam Bahasa Indonesia.' }),
		reply: 'Kepribadian Nomi sudah diperbarui menjadi ringkas dan ramah.',
	},
];

function extractLastUserText(messages = []) {
	for (let i = messages.length - 1; i >= 0; i--) {
		const msg = messages[i];
		if (msg?.role !== 'user') continue;
		if (typeof msg.content === 'string') return msg.content;
		if (Array.isArray(msg.content)) {
			return msg.content
				.filter((part) => part?.type === 'text' && typeof part.text === 'string')
				.map((part) => part.text)
				.join('\n');
		}
	}
	return '';
}

function hasToolResult(messages = []) {
	return messages.some((m) => m?.role === 'tool');
}

function pickToolCall(messages, tools) {
	if (!Array.isArray(tools) || tools.length === 0 || hasToolResult(messages)) return null;
	const available = new Map();
	for (const t of tools) {
		const name = t?.function?.name || t?.name;
		if (name) available.set(name, t);
	}
	const userText = extractLastUserText(messages);
	for (const script of TOOL_SCRIPTS) {
		if (!script.match.test(userText)) continue;
		for (const candidate of script.toolNames) {
			if (available.has(candidate)) {
				return { name: candidate, arguments: JSON.stringify(script.args()), reply: script.reply };
			}
		}
	}
	return null;
}

function buildFinalReply(messages) {
	const userText = extractLastUserText(messages);
	for (const script of TOOL_SCRIPTS) {
		if (script.match.test(userText)) return script.reply;
	}
	return `Siap! Permintaan "${userText.slice(0, 80)}" sudah diproses oleh Nomi di lingkungan evaluasi terisolasi.`;
}

export function createMockLlmServer() {
	const stats = { requests: 0, toolCalls: [], promptTokens: 0, completionTokens: 0 };

	const server = http.createServer((req, res) => {
		if (req.method === 'GET' && req.url === '/health') {
			res.writeHead(200, { 'content-type': 'application/json' });
			res.end(JSON.stringify({ ok: true }));
			return;
		}
		if (req.method === 'GET' && req.url === '/_stats') {
			res.writeHead(200, { 'content-type': 'application/json' });
			res.end(JSON.stringify(stats));
			return;
		}
		if (req.method === 'POST' && req.url === '/_reset') {
			stats.requests = 0;
			stats.toolCalls = [];
			stats.promptTokens = 0;
			stats.completionTokens = 0;
			res.writeHead(200, { 'content-type': 'application/json' });
			res.end(JSON.stringify({ ok: true }));
			return;
		}
		if (req.method === 'GET' && req.url === '/v1/models') {
			res.writeHead(200, { 'content-type': 'application/json' });
			res.end(JSON.stringify({ object: 'list', data: [{ id: 'nomi-eval-mock', object: 'model' }] }));
			return;
		}
		if (req.method === 'POST' && req.url?.startsWith('/v1/chat/completions')) {
			let body = '';
			req.on('data', (chunk) => (body += chunk));
			req.on('end', () => {
				let payload = {};
				try {
					payload = JSON.parse(body || '{}');
				} catch {
					res.writeHead(400, { 'content-type': 'application/json' });
					res.end(JSON.stringify({ error: { message: 'Invalid JSON' } }));
					return;
				}
				stats.requests += 1;
				const messages = payload.messages || [];
				const tools = payload.tools || [];
				const model = payload.model || 'nomi-eval-mock';
				const stream = Boolean(payload.stream);
				const id = `chatcmpl-eval-${stats.requests}`;
				const created = Math.floor(Date.now() / 1000);
				const toolCall = pickToolCall(messages, tools);

				stats.promptTokens += Math.max(10, Math.ceil(body.length / 4));

				if (toolCall) {
					stats.toolCalls.push(toolCall.name);
					stats.completionTokens += 24;
					const callId = `call_eval_${stats.requests}`;
					if (stream) {
						res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
						const chunk1 = {
							id,
							object: 'chat.completion.chunk',
							created,
							model,
							choices: [
								{
									index: 0,
									delta: {
										role: 'assistant',
										content: null,
										tool_calls: [{ index: 0, id: callId, type: 'function', function: { name: toolCall.name, arguments: toolCall.arguments } }],
									},
									finish_reason: null,
								},
							],
						};
						const chunk2 = {
							id,
							object: 'chat.completion.chunk',
							created,
							model,
							choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
							usage: { prompt_tokens: 64, completion_tokens: 24, total_tokens: 88 },
						};
						res.write(`data: ${JSON.stringify(chunk1)}\n\n`);
						res.write(`data: ${JSON.stringify(chunk2)}\n\n`);
						res.write('data: [DONE]\n\n');
						res.end();
						return;
					}
					res.writeHead(200, { 'content-type': 'application/json' });
					res.end(
						JSON.stringify({
							id,
							object: 'chat.completion',
							created,
							model,
							choices: [
								{
									index: 0,
									message: {
										role: 'assistant',
										content: null,
										tool_calls: [{ id: callId, type: 'function', function: { name: toolCall.name, arguments: toolCall.arguments } }],
									},
									finish_reason: 'tool_calls',
								},
							],
							usage: { prompt_tokens: 64, completion_tokens: 24, total_tokens: 88 },
						}),
					);
					return;
				}

				const text = buildFinalReply(messages);
				stats.completionTokens += Math.max(8, Math.ceil(text.length / 4));
				if (stream) {
					res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
					const chunk1 = {
						id,
						object: 'chat.completion.chunk',
						created,
						model,
						choices: [{ index: 0, delta: { role: 'assistant', content: text }, finish_reason: null }],
					};
					const chunk2 = {
						id,
						object: 'chat.completion.chunk',
						created,
						model,
						choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
						usage: { prompt_tokens: 64, completion_tokens: 20, total_tokens: 84 },
					};
					res.write(`data: ${JSON.stringify(chunk1)}\n\n`);
					res.write(`data: ${JSON.stringify(chunk2)}\n\n`);
					res.write('data: [DONE]\n\n');
					res.end();
					return;
				}
				res.writeHead(200, { 'content-type': 'application/json' });
				res.end(
					JSON.stringify({
						id,
						object: 'chat.completion',
						created,
						model,
						choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }],
						usage: { prompt_tokens: 64, completion_tokens: 20, total_tokens: 84 },
					}),
				);
			});
			return;
		}
		res.writeHead(404, { 'content-type': 'application/json' });
		res.end(JSON.stringify({ error: { message: 'Not found' } }));
	});

	return { server, stats };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
	const { server } = createMockLlmServer();
	server.listen(PORT, '0.0.0.0', () => {
		console.log(`nomi-eval mock-llm listening on :${PORT}`);
	});
}
