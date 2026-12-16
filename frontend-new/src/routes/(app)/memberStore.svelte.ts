import { deserialize } from '$app/forms';
import { goto, invalidate } from '$app/navigation';
import { page } from '$app/state';
import type { ModelOptions, ProjectSummary, ThinkingLevel } from '$lib/adapters/api';
import type { Recent, WorkspaceRow } from '$lib/adapters/shell';
import type { CrewId } from '$lib/ds/agents/crew';
import { blockedReason, composeMessage, extensionOf, formatBytes, kindLabel, progressParts } from '$lib/chat/attachments';
import { allBoundDmSessionIds, allGroupSessionIds, findDmRecent, formatGroupName, getGroupChats, mentionedAgents, rememberGroupChat } from '$lib/chat/dmThreads';
import { startChat } from '$lib/chat/start';
import { ComposerUploads, type Chip } from '$lib/chat/uploads.svelte';
import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import { searchGroups, type SearchGroup, type SearchHit } from '$lib/search';
import { applyTheme } from '$lib/theme';
import type { ModelOption } from '$lib/ui/blocks/ModelPicker.svelte';
import { NomiRedesignStore, type AppProject, type ChatThread, type ProjectKind, type ThemeMode } from '../redesign/store.svelte';

export type MemberData = {
	person: { name: string; firstName: string };
	usage: { plan: string; used: number; share: string; resets: string } | null;
	theme: ThemeMode;
	workspaces: WorkspaceRow[];
	projectsWorkspace: { id: string; name: string } | null;
	recents: Recent[];
	projects: ProjectSummary[];
	models: ModelOptions;
	crew: { agent?: CrewId; look?: CrewId; agentType?: string; isOwn?: boolean; name: string; role: string; state?: string }[];
	chat: { enterSends: boolean; startsWith: CrewId | null };
};

const REASONS = { connection_lost: m.files_reason_connection_lost, server_error: m.files_reason_server_error, storage_full: m.files_reason_storage_full, too_large: m.files_reason_too_large, rejected: m.files_reason_server_error };

const initials = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part.charAt(0).toUpperCase())
		.join('');

const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

const CORE_CREW: CrewId[] = ['nomi', 'koda', 'dana', 'sora', 'kala'];
const ROLE_TAG: Partial<Record<CrewId, string>> = {
	nomi: 'Team lead',
	koda: 'Builder',
	dana: 'Finance',
	sora: 'Design',
	kala: 'Schedule',
};

function activeHomeChats(data: MemberData): ChatThread[] {
	const recents = data.recents;
	if (recents.length === 0) return [];

	const threads: ChatThread[] = [];
	const validChatIds = new Set(
		recents
			.filter((r) => r.kind === 'chat' && r.href.startsWith('/chat/'))
			.map((r) => r.href.slice('/chat/'.length)),
	);
	const boundDmIds = allBoundDmSessionIds(validChatIds);
	const groupIds = allGroupSessionIds(validChatIds);

	for (const recent of recents) {
		if (recent.kind === 'project') {
			threads.push({
				id: recent.href,
				title: recent.title,
				roleTag: 'App room',
				group: 'workspace',
				agent: 'koda',
				updated: recent.when,
				unread: 0,
				preview: 'App building room',
				messages: [],
			});
		}
	}

	for (const group of getGroupChats(validChatIds)) {
		const recent = recents.find((r) => r.href === `/chat/${group.id}`);
		threads.push({
			id: `/chat/${group.id}`,
			title: group.name,
			roleTag: 'Group',
			group: 'crew',
			agent: group.agents[0] ?? 'nomi',
			members: group.agents.slice(0, 3),
			updated: recent?.when ?? '',
			unread: 0,
			preview: recent?.title ?? 'Group chat',
			messages: [],
		});
	}

	const fallbackNomiDm =
		recents.find((r) => {
			if (r.kind !== 'chat' || !r.href.startsWith('/chat/')) return false;
			const sid = r.href.slice('/chat/'.length);
			return !boundDmIds.has(sid) && !groupIds.has(sid);
		}) ?? null;

	const crewById = new Map<CrewId, MemberData['crew'][number]>();
	for (const member of data.crew) {
		if (member.agent) crewById.set(member.agent, member);
	}

	const orderedMembers: MemberData['crew'] = [];
	const seen = new Set<string>();
	for (const id of CORE_CREW) {
		const m = crewById.get(id);
		if (m) {
			orderedMembers.push(m);
			seen.add(m.name.toLowerCase());
		}
	}
	for (const member of data.crew) {
		if (member.agent || seen.has(member.name.toLowerCase())) continue;
		orderedMembers.push(member);
		seen.add(member.name.toLowerCase());
	}

	for (const member of orderedMembers) {
		const isCustom = !member.agent;
		const cid: CrewId = member.agent ?? member.look ?? 'koda';
		const dmKey = isCustom ? member.name : cid;
		const dmRecent = findDmRecent(dmKey, recents) ?? (cid === 'nomi' && !isCustom ? fallbackNomiDm : null);
		if (!dmRecent) continue;
		threads.push({
			id: dmRecent.href,
			title: member.name,
			roleTag: isCustom ? 'Custom' : (ROLE_TAG[cid] ?? ''),
			group: 'crew',
			agent: cid,
			updated: dmRecent.when,
			unread: 0,
			preview: member.state ?? dmRecent.title,
			messages: [],
		});
	}

	if (threads.length === 0 && fallbackNomiDm) {
		threads.push({
			id: fallbackNomiDm.href,
			title: 'Nomi',
			roleTag: 'Team lead',
			group: 'crew',
			agent: 'nomi',
			updated: fallbackNomiDm.when,
			unread: 0,
			preview: fallbackNomiDm.title,
			messages: [],
		});
	}

	return threads;
}

function modelsOf(options: ModelOptions): ModelOption[] {
	return options.groups.flatMap((group) =>
		group.models
			.filter((model) => model.enabled)
			.map((model) => ({
				id: model.key,
				label: model.label,
				provider: group.source === 'nomi' ? m.models_nomi_credits() : group.label,
				badge: '',
				note: '',
				group: group.source === 'nomi' ? ('nomi' as const) : ('byok' as const),
			})),
	);
}

function appOf(project: ProjectSummary, workspace: string): AppProject {
	const day = new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'short' });
	return {
		id: project.id,
		name: project.name,
		kind: project.kind ?? 'web',
		workspace,
		status: project.deploy_url ? 'live' : project.status === 'ready' ? 'draft' : 'building',
		agent: 'koda',
		url: project.deploy_url ? host(project.deploy_url) : '',
		version: '',
		unpublishedChanges: 0,
		updated: day.format(new Date(project.updated_at)),
		summary: project.description ?? '',
		milestones: [],
		nextSteps: [],
		chat: [],
		files: [],
		tables: [],
		issues: [],
		consoleLines: [],
		traffic: [],
		secrets: [],
		members: [],
		liveUrl: project.deploy_url ?? null,
	};
}

export class MemberStore extends NomiRedesignStore {
	data = $state<MemberData | null>(null);

	constructor(data: MemberData) {
		super();
		this.inbox = [];
		this.selectedThinking = 'Medium';
		this.voiceInput = true;
		this.uploads = new ComposerUploads({
			announce: ({ kind, name }) => (this.uploadNote = kind === 'uploaded' ? m.files_live_uploaded({ name }) : kind === 'failed' ? m.files_live_failed({ name }) : m.files_live_rejected({ name })),
			discard: (id) => void fetch(`/attachments/${id}`, { method: 'DELETE', keepalive: true }).catch(() => undefined),
		});
		this.selectedModel = data.models.current?.key ?? '';
		this.sync(data);
	}

	sync(data: MemberData) {
		this.data = data;
		this.theme = data.theme;
		this.person = { name: data.person.name, firstName: data.person.firstName, initials: initials(data.person.name), plan: data.usage?.plan ?? '' };
		this.planCard = data.usage ? { title: data.usage.plan, share: data.usage.used, usage: data.usage.share, reset: data.usage.resets } : null;
		this.workspaces = data.workspaces.map((ws) => ({ name: ws.name, meta: ws.meta }));
		this.activeWorkspace = data.projectsWorkspace?.name ?? data.workspaces[0]?.name ?? '';
		this.chats = activeHomeChats(data);
		this.apps = data.projects.map((project) => appOf(project, this.activeWorkspace));
		this.crew = data.crew.flatMap((member) => (member.agent ? [{ id: member.agent, name: member.name, role: member.role, specialty: member.role, status: member.state ? ('working' as const) : ('idle' as const) }] : []));
		this.enterSends = data.chat.enterSends;
		this.startsWith = data.chat.startsWith;
		this.models = modelsOf(data.models);
		if (!this.models.some((model) => model.id === this.selectedModel)) {
			const preferred = data.models.current?.key;
			this.selectedModel = (preferred && this.models.some((model) => model.id === preferred) ? preferred : this.models[0]?.id) ?? '';
		}
		this.mode = 'agent';
		this.agentPage = 'home';
	}

	liveSearch = true;
	#searchTimer: ReturnType<typeof setTimeout> | undefined;
	#searchingFor = '';

	lookUp(query: string) {
		clearTimeout(this.#searchTimer);
		const wanted = query.trim();
		this.#searchingFor = wanted;
		this.found = null;
		this.searchFailed = false;
		this.searching = Boolean(wanted);
		if (!wanted) return;
		this.#searchTimer = setTimeout(async () => {
			const response = await fetch(`/search?q=${encodeURIComponent(wanted)}`).catch(() => null);
			const answer = response?.ok ? ((await response.json().catch(() => null)) as { results: SearchHit[] } | null) : null;
			if (this.#searchingFor !== wanted) return;
			this.searching = false;
			if (!answer) return void (this.searchFailed = true);
			this.found = searchGroups(answer.results, new Date());
		}, 250);
	}

	searchLabel(kind: SearchGroup['kind']): string {
		return kind === 'chat' ? m.search_group_chat() : kind === 'memory' ? m.search_group_memory() : m.search_group_file();
	}

	openFound(href: string) {
		this.#searchingFor = '';
		this.searchOpen = false;
		this.found = null;
		void goto(href);
	}

	get uploadsBlocked(): boolean {
		return blockedReason(this.uploads?.chips ?? []) !== null;
	}

	get uploadHint(): string {
		const blocked = blockedReason(this.uploads?.chips ?? []);
		if (blocked?.kind === 'rejected') return m.files_hint_rejected({ name: blocked.name });
		if (blocked?.kind === 'failed') return blocked.count === 1 ? m.files_hint_failed_one() : m.files_hint_failed_many({ count: String(blocked.count) });
		return '';
	}

	fileDetail(chip: Chip): string {
		if (chip.status === 'uploading') {
			const progress = m.files_progress(progressParts(chip.progress ?? 0, chip.size));
			return chip.again ? m.files_again({ progress }) : progress;
		}
		if (chip.status === 'failed') return m.files_upload_failed({ reason: REASONS[chip.failure ?? 'server_error']() });
		if (chip.status === 'rejected') return extensionOf(chip.name) ? m.files_rejected({ ext: extensionOf(chip.name) }) : m.files_rejected_plain();
		return `${kindLabel({ name: chip.name, kind: chip.uploaded?.kind ?? '' })} · ${formatBytes(chip.size)}`;
	}

	#withFiles(text: string): string {
		return composeMessage(text, this.uploads?.uploaded.map((file) => file.reference) ?? []);
	}

	openHome() {
		super.openHome();
		if (page.url.pathname !== '/') void goto('/');
	}

	openCrewList() {
		void goto('/chats');
	}

	openChat(id: string) {
		void goto(id.startsWith('/') ? id : '/chats');
	}

	openAppsList() {
		void goto('/projects');
	}

	openInbox() {
		void goto('/inbox');
	}

	openSettings() {
		void goto('/settings');
	}

	openApp(id: string) {
		void goto(this.apps.some((app) => app.id === id) ? `/projects/${id}` : '/projects');
	}

	toggleTheme() {
		super.toggleTheme();
		applyTheme(this.theme);
		void fetch('/preferences', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ theme: this.theme }) });
	}

	async switchWorkspace(name: string) {
		const row = this.data?.workspaces.find((ws) => ws.name === name);
		if (!row) return;
		const response = await fetch('/preferences/project-org', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ org_id: row.id }) }).catch(() => null);
		if (!response?.ok) return this.toast(m.action_failed());
		await invalidate('app:shell');
	}

	async startNewChat(text: string) {
		this.streaming = true;
		const crewLookup = (this.data?.crew ?? []).flatMap((member) => {
			const mascot = member.agent ?? member.look;
			return mascot ? [{ agent: mascot, name: member.name }] : [];
		});
		const mentioned = mentionedAgents(text, crewLookup);
		const started = await startChat(this.#withFiles(text), { model: this.selectedModel || null, thinking: this.selectedThinking.toLowerCase() as ThinkingLevel });
		this.streaming = false;
		if (started.kind === 'opened') {
			this.uploads?.clear();
			const sessionId = started.href.startsWith('/chat/') ? started.href.slice('/chat/'.length) : '';
			if (sessionId && mentioned.length >= 2) {
				rememberGroupChat(
					sessionId,
					mentioned.map((a) => a.agent),
					formatGroupName(mentioned.map((a) => a.name)),
					mentioned.map((a) => a.name),
					true,
				);
			}
			return void goto(started.href);
		}
		this.toast(m.home_start_failed(), started.kind === 'offline' ? m.home_start_offline() : started.kind === 'failed' ? started.message || undefined : undefined);
	}

	async startNewApp(_name: string, kind: ProjectKind, prompt: string) {
		const body = new FormData();
		body.set('description', this.#withFiles(prompt));
		body.set('kind', kind);
		if (this.data?.projectsWorkspace) body.set('org', this.data.projectsWorkspace.id);
		this.streaming = true;
		const response = await fetch('/projects?/start', { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } }).catch(() => null);
		this.streaming = false;
		const result = response ? deserialize(await response.text()) : null;
		if (result?.type === 'redirect') {
			this.uploads?.clear();
			return void goto(result.location);
		}
		const message = result?.type === 'failure' ? (result.data as { message?: string } | undefined)?.message : undefined;
		this.toast(m.projects_start_failed(), message);
	}
}
