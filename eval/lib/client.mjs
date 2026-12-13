/**
 * Real Nomi HTTP API client for isolated release-gate and agent-benchmark runs.
 * Exercises the exact same endpoints used by frontend-new and native clients.
 */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class NomiEvalClient {
	constructor(baseUrl) {
		this.baseUrl = baseUrl.replace(/\/+$/, '');
		this.token = null;
	}

	async request(path, { method = 'GET', body, auth = true } = {}) {
		const headers = { accept: 'application/json' };
		if (body !== undefined) headers['content-type'] = 'application/json';
		if (auth && this.token) headers.authorization = `Bearer ${this.token}`;
		const response = await fetch(`${this.baseUrl}${path}`, {
			method,
			headers,
			body: body !== undefined ? JSON.stringify(body) : undefined,
		});
		const text = await response.text();
		let json = null;
		try {
			json = text ? JSON.parse(text) : null;
		} catch {
			json = null;
		}
		if (!response.ok) {
			throw new Error(`${method} ${path} failed (${response.status}): ${text.slice(0, 300)}`);
		}
		return { status: response.status, json, text };
	}

	async waitForHealth(timeoutMs = 90_000) {
		const deadline = Date.now() + timeoutMs;
		let lastErr = '';
		while (Date.now() < deadline) {
			try {
				const res = await fetch(`${this.baseUrl}/health`);
				if (res.ok) return true;
				lastErr = `HTTP ${res.status}`;
			} catch (err) {
				lastErr = String(err?.message || err);
			}
			await sleep(1000);
		}
		throw new Error(`Nomi backend did not become healthy within ${timeoutMs}ms (${lastErr})`);
	}

	async registerAdmin({ email, password, orgName = 'Nomi Eval Org' }) {
		const { json } = await this.request('/api/auth/register', {
			method: 'POST',
			auth: false,
			body: {
				email,
				password,
				org: { type: 'create', name: orgName },
				language: 'id',
			},
		});
		this.token = json.access_token;
		return json;
	}

	async configureDefaultModel({ label, provider, modelId, apiKey, baseUrl }) {
		const { json: created } = await this.request('/api/admin/settings/llm/models', {
			method: 'POST',
			body: {
				label,
				provider,
				model_id: modelId,
				api_key: apiKey,
				base_url: baseUrl || null,
			},
		});
		const modelUuid = created.id || created.model?.id;
		if (!modelUuid) throw new Error(`Model creation did not return an id: ${JSON.stringify(created)}`);
		await this.request(`/api/admin/settings/llm/models/${modelUuid}/default`, { method: 'PUT' });
		return created;
	}

	async createSession() {
		const { json } = await this.request('/api/sessions', { method: 'POST', body: {} });
		return json.session_id || json.id;
	}

	async sendMessage(sessionId, text) {
		const { json } = await this.request(`/api/sessions/${sessionId}/messages`, {
			method: 'POST',
			body: { text },
		});
		return json;
	}

	async listMessages(sessionId) {
		const { json } = await this.request(`/api/sessions/${sessionId}/messages`);
		return Array.isArray(json) ? json : json?.messages ?? [];
	}

	async getAgentStatus(sessionId) {
		const { json } = await this.request(`/api/sessions/${sessionId}/agent-status`);
		return json;
	}

	async listAgentActivity(sessionId) {
		const { json } = await this.request(`/api/sessions/${sessionId}/agent-activity`);
		return Array.isArray(json) ? json : json?.activities ?? json?.items ?? [];
	}

	async approveMessage(sessionId, messageId, decision = 'approve') {
		await this.request(`/api/sessions/${sessionId}/messages/${messageId}/approval`, {
			method: 'POST',
			body: { decision },
		});
	}

	async getDesignStudio(sessionId) {
		const { json } = await this.request(`/api/sessions/${sessionId}/design`);
		return json;
	}

	async fetchPreviewFile(previewToken, filePath) {
		const encoded = filePath
			.split('/')
			.map((segment) => encodeURIComponent(segment))
			.join('/');
		const res = await fetch(`${this.baseUrl}/api/design/preview/${encodeURIComponent(previewToken)}/${encoded}`);
		if (!res.ok) return null;
		return res.text();
	}

	/**
	 * Sends a user prompt into a session and waits until the crew finishes its turn.
	 * Automatically approves tool-approval prompts when `autoApprove` is true.
	 */
	async runTurn(sessionId, text, { timeoutMs = 120_000, pollMs = 750, autoApprove = true } = {}) {
		const before = await this.listMessages(sessionId);
		const beforeIds = new Set(before.map((m) => m.id));
		const startedAt = Date.now();
		await this.sendMessage(sessionId, text);

		const approvedIds = new Set();
		const deadline = startedAt + timeoutMs;

		while (Date.now() < deadline) {
			await sleep(pollMs);
			const [messages, status] = await Promise.all([
				this.listMessages(sessionId),
				this.getAgentStatus(sessionId).catch(() => null),
			]);
			const newAssistant = messages.filter(
				(m) => !beforeIds.has(m.id) && (m.role === 'assistant' || !m.sender_identity_id),
			);

			if (autoApprove) {
				for (const msg of newAssistant) {
					const blocks = Array.isArray(msg.content_blocks) ? msg.content_blocks : [];
					const pendingApproval = blocks.some(
						(b) => b?.type === 'approval' && (!b.status || b.status === 'pending'),
					);
					if (pendingApproval && !approvedIds.has(msg.id)) {
						approvedIds.add(msg.id);
						await this.approveMessage(sessionId, msg.id, 'approve').catch(() => {});
					}
				}
			}

			const active =
				status?.status === 'running' ||
				status?.status === 'thinking' ||
				status?.working === true ||
				(Array.isArray(status?.agents) && status.agents.some((a) => a.status === 'running'));

			if (!active && newAssistant.length > 0) {
				const last = newAssistant[newAssistant.length - 1];
				const activity = await this.listAgentActivity(sessionId).catch(() => []);
				return {
					durationMs: Date.now() - startedAt,
					reply: last,
					assistantMessages: newAssistant,
					allMessages: messages,
					activity,
					approvalsHandled: approvedIds.size,
				};
			}
		}

		throw new Error(`Turn timed out after ${timeoutMs}ms for session ${sessionId}`);
	}
}
