<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Folder, House, Inbox, MessageCircle, MessageSquare, Moon, PanelLeft, Plus, Search, Settings, Sun, User, X } from '@lucide/svelte';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import type { Recent } from '$lib/adapters/shell';
	import type { CrewId } from '$lib/ds/agents/crew';
	import { chatHeader } from '$lib/chat/header.svelte';
	import { getThemeContext } from '$lib/ds/chrome/themeContext';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import Mascot from '$lib/ds/agents/Mascot.svelte';
	import { searchGroups, type SearchGroup, type SearchHit } from '$lib/search';
	import type { Theme } from '$lib/theme';
	import '$lib/ui/tokens.css';
	import AppShell from '$lib/ui/shells/AppShell.svelte';
	import PlanCard from '$lib/ui/blocks/PlanCard.svelte';

	type UsageSummary = {
		card: { plan: string; used: number; caption: string };
		meter: { share: string; resets: string };
	} | null;

	type CrewMember = {
		agent?: CrewId;
		name: string;
		role: string;
		state?: string;
	};

	type Props = {
		theme: Theme;
		recents: Recent[];
		unread?: number;
		usage?: UsageSummary;
		crew?: CrewMember[];
		showBottomBar?: boolean;
		railOpen?: boolean;
		topbar?: Snippet;
		children: Snippet;
	};

	let {
		theme,
		recents = [],
		unread = 0,
		usage = null,
		crew = [],
		showBottomBar = false,
		railOpen = $bindable(true),
		topbar,
		children,
	}: Props = $props();

	const themeCtx = getThemeContext();
	const header = chatHeader();
	let rootEl = $state<HTMLDivElement>();
	let searchOpen = $state(false);
	let searchQuery = $state('');
	let searchResults = $state<SearchGroup[] | null>(null);
	let searching = $state(false);
	let searchFailed = $state(false);
	let searchInput = $state<HTMLInputElement>();
	let searchTimer: ReturnType<typeof setTimeout> | undefined;

	const currentTheme = $derived<Theme>(themeCtx?.theme ?? theme);
	const resolvedTheme = $derived<'dark' | 'light'>(
		currentTheme === 'light' || currentTheme === 'dark'
			? currentTheme
			: browser && window.matchMedia('(prefers-color-scheme: light)').matches
				? 'light'
				: 'dark',
	);

	const path = $derived(page.url.pathname);
	const leaving = $derived(new Set(header.leaving.map((id) => `/chat/${id}`)));
	const visibleRecents = $derived(recents.filter((item) => !leaving.has(item.href)));
	const activeCrew = $derived(crew.filter((member) => member.agent));

	$effect(() => {
		if (browser && window.innerWidth < 1024) {
			railOpen = false;
		}
	});

	function toggleTheme() {
		const next: Theme = resolvedTheme === 'dark' ? 'light' : 'dark';
		if (rootEl) {
			rootEl.setAttribute('data-theme-switching', '');
			void rootEl.offsetHeight;
		}
		void themeCtx?.changeTheme(next);
		if (browser && rootEl) {
			requestAnimationFrame(() => {
				rootEl?.removeAttribute('data-theme-switching');
			});
		}
	}

	function openSearch() {
		searchOpen = true;
		requestAnimationFrame(() => searchInput?.focus());
	}

	function closeSearch() {
		searchOpen = false;
		searchQuery = '';
		searchResults = null;
		searching = false;
		searchFailed = false;
	}

	function onSearchInput(value: string) {
		clearTimeout(searchTimer);
		const wanted = value.trim();
		searchResults = null;
		searchFailed = false;
		searching = Boolean(wanted);
		if (!wanted) return;
		searchTimer = setTimeout(async () => {
			const response = await fetch(`/search?q=${encodeURIComponent(wanted)}`).catch(() => null);
			if (searchQuery.trim() !== wanted) return;
			searching = false;
			if (!response?.ok) {
				searchFailed = true;
				return;
			}
			const payload = (await response.json().catch(() => null)) as { results?: SearchHit[] } | null;
			searchResults = searchGroups(payload?.results ?? [], new Date());
		}, 200);
	}

	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			if (searchOpen) closeSearch();
			else openSearch();
		} else if (searchOpen && event.key === 'Escape') {
			event.preventDefault();
			closeSearch();
		}
	}

	const groupLabel = (kind: SearchGroup['kind']) =>
		kind === 'chat' ? m.search_group_chat() : kind === 'memory' ? m.search_group_memory() : m.search_group_file();

	const mobileTabs = $derived([
		{ href: '/', label: m.nav_home(), icon: House, active: path === '/' },
		{ href: '/chats', label: m.nav_chats(), icon: MessageCircle, active: path.startsWith('/chats') },
		{ href: '/projects', label: m.nav_projects(), icon: Folder, active: path.startsWith('/projects') },
		{ href: '/inbox', label: m.nav_inbox(), icon: Inbox, active: path.startsWith('/inbox'), badge: unread },
		{ href: '/settings', label: m.nav_you(), icon: User, active: path.startsWith('/settings') },
	]);
</script>

<svelte:window {onkeydown} />

<div bind:this={rootEl} class="cws-root" data-nv-root data-theme={resolvedTheme}>
	<AppShell {railOpen} {topbar}>
		{#snippet spine()}
			<div class="cws-spine-group">
				<a href="/" class="cws-brand" aria-label={m.app_name()}>
					<Mascot agent="nomi" size={20} live />
				</a>
				<button
					type="button"
					class="cws-spine-btn"
					aria-label={railOpen ? 'Hide sidebar' : 'Show sidebar'}
					aria-pressed={railOpen}
					onclick={() => (railOpen = !railOpen)}
				>
					<Icon icon={PanelLeft} size={18} />
				</button>
				<a href="/" class="cws-spine-btn" data-active={path === '/'} aria-label={m.nav_home()} aria-current={path === '/' ? 'page' : undefined}>
					<Icon icon={House} size={18} />
				</a>
				<a
					href="/chats"
					class="cws-spine-btn"
					data-active={path.startsWith('/chat')}
					aria-label={m.nav_chats()}
					aria-current={path.startsWith('/chats') ? 'page' : undefined}
				>
					<Icon icon={MessageSquare} size={18} />
				</a>
				<a
					href="/projects"
					class="cws-spine-btn"
					data-active={path.startsWith('/projects')}
					aria-label={m.nav_projects()}
					aria-current={path.startsWith('/projects') ? 'page' : undefined}
				>
					<Icon icon={Folder} size={18} />
				</a>
				<a
					href="/inbox"
					class="cws-spine-btn"
					data-active={path.startsWith('/inbox')}
					aria-label={m.nav_inbox()}
					aria-current={path.startsWith('/inbox') ? 'page' : undefined}
				>
					<Icon icon={Inbox} size={18} />
					{#if unread > 0}
						<span class="cws-dot" aria-hidden="true"></span>
					{/if}
				</a>
			</div>

			<div class="cws-spine-group">
				<button type="button" class="cws-spine-btn" aria-label={m.search_field()} onclick={openSearch}>
					<Icon icon={Search} size={18} />
				</button>
				<button
					type="button"
					class="cws-spine-btn"
					aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
					onclick={toggleTheme}
				>
					<Icon icon={resolvedTheme === 'dark' ? Sun : Moon} size={18} />
				</button>
				<a
					href="/settings"
					class="cws-spine-btn"
					data-active={path.startsWith('/settings')}
					aria-label={m.nav_settings()}
					aria-current={path.startsWith('/settings') ? 'page' : undefined}
				>
					<Icon icon={Settings} size={18} />
				</a>
			</div>
		{/snippet}

		{#snippet rail()}
			<div class="cws-rail" role="navigation" aria-label={m.nav_main()}>
				<div class="cws-rail-top">
					<a href="/chat/new" class="cws-new-chat">
						<Icon icon={Plus} size={15} />
						<span>{m.nav_new_chat()}</span>
					</a>
					<button type="button" class="cws-search-trigger" onclick={openSearch}>
						<Icon icon={Search} size={14} />
						<span>{m.search_field()}</span>
						<kbd class="cws-kbd">⌘K</kbd>
					</button>
				</div>

				<div class="cws-rail-scroll" data-nv-scroll>
					<div class="cws-section">
						<div class="cws-sec-head">
							<span class="cws-sec-label">{m.nav_chats()}</span>
							<a href="/chats" class="cws-sec-all">All</a>
						</div>
						{#if visibleRecents.length === 0}
							<p class="cws-empty">{m.chats_empty_title()}</p>
						{:else}
							<ul class="cws-list">
								{#each visibleRecents as item (item.href)}
									{@const active = item.href === path}
									<li>
										<a
											href={item.href}
											class="cws-chat-link"
											data-active={active}
											aria-current={active ? 'page' : undefined}
										>
											<Mascot agent={item.kind === 'project' ? 'koda' : 'nomi'} size={16} />
											<span class="cws-chat-title">{header.shown(item.href.split('/').pop() ?? '', 'title', item.title)}</span>
											{#if item.when}
												<span class="cws-chat-when">{item.when}</span>
											{/if}
										</a>
									</li>
								{/each}
							</ul>
						{/if}
					</div>

					{#if activeCrew.length > 0}
						<div class="cws-section">
							<div class="cws-sec-head">
								<span class="cws-sec-label">Crew</span>
							</div>
							<ul class="cws-crew-list">
								{#each activeCrew as member (member.name)}
									<li class="cws-crew-item">
										<Mascot agent={member.agent ?? 'nomi'} size={20} mood={member.state ? 'thinking' : 'idle'} />
										<span class="cws-crew-name">{member.name}</span>
										<span class="cws-crew-role">{member.state || member.role}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</div>

				{#if usage}
					<div class="cws-rail-foot">
						<PlanCard
							plan={usage.card.plan}
							percent={usage.card.used}
							resetDate={usage.meter.resets}
							onclick={() => void goto('/settings/plan')}
						/>
					</div>
				{/if}
			</div>
		{/snippet}

		{#snippet bottomBar()}
			{#if showBottomBar}
				<nav class="cws-mobile-tabs" aria-label={m.nav_main()}>
					{#each mobileTabs as tab (tab.href)}
						<a
							href={tab.href}
							class="cws-mobile-tab"
							data-active={tab.active}
							aria-current={tab.active ? 'page' : undefined}
						>
							<span class="cws-mobile-icon">
								<Icon icon={tab.icon} size={18} />
								{#if tab.badge && tab.badge > 0}
									<span class="cws-mobile-badge">{tab.badge}</span>
								{/if}
							</span>
							<span>{tab.label}</span>
						</a>
					{/each}
				</nav>
			{/if}
		{/snippet}

		<div class="cws-stage">
			{@render children()}
		</div>
	</AppShell>

	{#if searchOpen}
		<div class="cws-cmd-backdrop" role="presentation" onpointerdown={(e) => e.target === e.currentTarget && closeSearch()}>
			<div class="cws-cmd-panel" role="dialog" aria-modal="true" aria-label={m.search_field()}>
				<div class="cws-cmd-head">
					<Icon icon={Search} size={15} />
					<input
						bind:this={searchInput}
						bind:value={searchQuery}
						type="search"
						placeholder={m.search_field()}
						aria-label={m.search_field()}
						class="cws-cmd-input"
						oninput={(e) => onSearchInput(e.currentTarget.value)}
					/>
					<button type="button" class="cws-cmd-close" aria-label="Close search" onclick={closeSearch}>
						<Icon icon={X} size={15} />
					</button>
				</div>
				<div class="cws-cmd-body" data-nv-scroll>
					{#if searching}
						<p class="cws-cmd-note">{m.search_searching()}</p>
					{:else if searchFailed}
						<p class="cws-cmd-note">{m.search_failed()}</p>
					{:else if searchResults && searchResults.length > 0}
						{#each searchResults as group (group.kind)}
							<div class="cws-cmd-group">
								<span class="cws-cmd-group-label">{groupLabel(group.kind)}</span>
								{#each group.rows as row (row.href)}
									<button
										type="button"
										class="cws-cmd-row"
										onclick={() => {
											closeSearch();
											void goto(row.href);
										}}
									>
										<span class="cws-cmd-row-title">{row.title}</span>
										{#if row.snippet ?? row.meta}
											<span class="cws-cmd-row-meta">{row.snippet ?? row.meta}</span>
										{/if}
									</button>
								{/each}
							</div>
						{/each}
					{:else if searchQuery.trim()}
						<p class="cws-cmd-note">{m.search_empty({ query: searchQuery.trim() })}</p>
					{:else}
						<div class="cws-cmd-group">
							<span class="cws-cmd-group-label">{m.nav_chats()}</span>
							<button
								type="button"
								class="cws-cmd-row"
								onclick={() => {
									closeSearch();
									void goto('/chat/new');
								}}
							>
								<span class="cws-cmd-row-title">{m.nav_new_chat()}</span>
							</button>
							{#each visibleRecents.slice(0, 6) as item (item.href)}
								<button
									type="button"
									class="cws-cmd-row"
									onclick={() => {
										closeSearch();
										void goto(item.href);
									}}
								>
									<span class="cws-cmd-row-title">{item.title}</span>
									{#if item.when}
										<span class="cws-cmd-row-meta">{item.when}</span>
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.cws-root {
		height: 100dvh;
		width: 100%;
		overflow: hidden;
	}

	.cws-stage {
		display: flex;
		min-height: 0;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		overflow: hidden;
	}

	.cws-spine-group {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}

	.cws-brand {
		display: inline-flex;
		width: 36px;
		height: 36px;
		align-items: center;
		justify-content: center;
		margin-bottom: 4px;
		border-radius: var(--nv-r-md);
		text-decoration: none;
	}

	.cws-spine-btn {
		position: relative;
		display: inline-flex;
		width: 36px;
		height: 36px;
		align-items: center;
		justify-content: center;
		border-radius: var(--nv-r-sm);
		border: 0;
		background: transparent;
		color: var(--nv-text-3);
		text-decoration: none;
		cursor: pointer;
		touch-action: manipulation;
		transition: background var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease, transform var(--nv-dur-fast) var(--nv-ease-out);
	}

	.cws-spine-btn:active {
		transform: scale(0.95);
	}

	@media (hover: hover) and (pointer: fine) {
		.cws-spine-btn:hover {
			background: var(--nv-surface-hover);
			color: var(--nv-text);
		}
	}

	.cws-spine-btn[data-active='true'] {
		background: var(--nv-surface);
		color: var(--nv-text);
		box-shadow: 0 0 0 1px var(--nv-border);
	}

	.cws-dot {
		position: absolute;
		top: 7px;
		right: 7px;
		width: 6px;
		height: 6px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-accent);
	}

	.cws-rail {
		display: flex;
		height: 100%;
		min-height: 0;
		flex-direction: column;
		padding: 6px 8px;
		gap: 10px;
	}

	.cws-rail-top {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.cws-new-chat {
		display: inline-flex;
		height: 36px;
		align-items: center;
		justify-content: center;
		gap: 7px;
		padding: 0 12px;
		border-radius: var(--nv-r-md);
		background: var(--nv-accent);
		color: var(--nv-accent-ink);
		font-size: var(--nv-text-control);
		font-weight: 600;
		text-decoration: none;
		touch-action: manipulation;
		transition: opacity var(--nv-dur-fast) ease, transform var(--nv-dur-fast) var(--nv-ease-out);
	}

	.cws-new-chat:active {
		transform: scale(0.97);
	}

	.cws-search-trigger {
		display: flex;
		height: 34px;
		align-items: center;
		gap: 8px;
		padding: 0 10px;
		border-radius: var(--nv-r-sm);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text-3);
		font-size: var(--nv-text-meta);
		cursor: pointer;
		text-align: start;
		transition: border-color var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease;
	}

	@media (hover: hover) and (pointer: fine) {
		.cws-search-trigger:hover {
			border-color: var(--nv-border-strong);
			color: var(--nv-text-2);
		}
	}

	.cws-kbd {
		margin-inline-start: auto;
		padding: 1px 5px;
		border-radius: 5px;
		border: 1px solid var(--nv-border);
		background: var(--nv-rail);
		font-family: inherit;
		font-size: 11px;
		color: var(--nv-text-3);
	}

	.cws-rail-scroll {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		gap: 16px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.cws-section {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.cws-sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 6px;
	}

	.cws-sec-label {
		font-size: 11.5px;
		font-weight: 600;
		color: var(--nv-text-3);
	}

	.cws-sec-all {
		font-size: 11.5px;
		font-weight: 500;
		color: var(--nv-text-3);
		text-decoration: none;
	}

	@media (hover: hover) and (pointer: fine) {
		.cws-sec-all:hover {
			color: var(--nv-text);
		}
	}

	.cws-empty {
		margin: 4px 6px;
		font-size: var(--nv-text-meta);
		color: var(--nv-text-3);
	}

	.cws-list,
	.cws-crew-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.cws-chat-link {
		display: flex;
		min-height: 36px;
		align-items: center;
		gap: 8px;
		padding: 6px 8px;
		border-radius: var(--nv-r-sm);
		color: var(--nv-text-2);
		font-size: var(--nv-text-control);
		text-decoration: none;
		transition: background var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease;
	}

	@media (hover: hover) and (pointer: fine) {
		.cws-chat-link:hover {
			background: var(--nv-surface-hover);
			color: var(--nv-text);
		}
	}

	.cws-chat-link[data-active='true'] {
		background: var(--nv-surface);
		color: var(--nv-text);
		font-weight: 500;
		box-shadow: 0 0 0 1px var(--nv-border);
	}

	.cws-chat-title {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.cws-chat-when {
		flex-shrink: 0;
		font-size: 11px;
		color: var(--nv-text-3);
		font-variant-numeric: tabular-nums;
	}

	.cws-crew-item {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 5px 8px;
		font-size: var(--nv-text-meta);
		color: var(--nv-text-2);
	}

	.cws-crew-name {
		font-weight: 500;
		color: var(--nv-text);
	}

	.cws-crew-role {
		margin-inline-start: auto;
		font-size: 11px;
		color: var(--nv-text-3);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.cws-rail-foot {
		flex-shrink: 0;
		padding-top: 6px;
	}

	.cws-mobile-tabs {
		display: grid;
		width: 100%;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		padding: 6px 6px max(8px, env(safe-area-inset-bottom, 0px));
		border-top: 1px solid var(--nv-border);
		background: color-mix(in oklab, var(--nv-rail) 94%, transparent);
		backdrop-filter: blur(14px);
	}

	.cws-mobile-tab {
		display: flex;
		min-height: 48px;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		border-radius: var(--nv-r-md);
		color: var(--nv-text-3);
		font-size: 11px;
		font-weight: 500;
		text-decoration: none;
		-webkit-tap-highlight-color: transparent;
	}

	.cws-mobile-tab[data-active='true'] {
		color: var(--nv-accent-text);
		font-weight: 600;
	}

	.cws-mobile-icon {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.cws-mobile-badge {
		position: absolute;
		top: -5px;
		right: -9px;
		min-width: 15px;
		height: 15px;
		padding: 0 4px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-accent);
		color: var(--nv-accent-ink);
		font-size: 9.5px;
		font-weight: 700;
		line-height: 15px;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}

	.cws-cmd-backdrop {
		position: fixed;
		inset: 0;
		z-index: 90;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		padding: 12vh 16px 20px;
		background: oklch(0 0 0 / 0.48);
		backdrop-filter: blur(6px);
	}

	.cws-cmd-panel {
		display: flex;
		width: 100%;
		max-width: 520px;
		flex-direction: column;
		overflow: hidden;
		border-radius: var(--nv-r-xl);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		color: var(--nv-text);
		box-shadow: var(--nv-shadow-float);
	}

	.cws-cmd-head {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		border-bottom: 1px solid var(--nv-border);
		color: var(--nv-text-3);
	}

	.cws-cmd-input {
		flex: 1;
		min-width: 0;
		border: 0;
		background: transparent;
		color: var(--nv-text);
		font-size: var(--nv-text-body);
		outline: none;
	}

	.cws-cmd-close {
		display: inline-flex;
		width: 30px;
		height: 30px;
		align-items: center;
		justify-content: center;
		border-radius: var(--nv-r-sm);
		border: 0;
		background: transparent;
		color: var(--nv-text-3);
		cursor: pointer;
	}

	.cws-cmd-body {
		display: flex;
		max-height: 360px;
		flex-direction: column;
		gap: 10px;
		padding: 10px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.cws-cmd-group {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.cws-cmd-group-label {
		padding: 2px 8px 4px;
		font-size: 11px;
		font-weight: 600;
		color: var(--nv-text-3);
	}

	.cws-cmd-row {
		display: flex;
		width: 100%;
		min-height: 38px;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 0 10px;
		border-radius: var(--nv-r-sm);
		border: 0;
		background: transparent;
		color: var(--nv-text);
		font-size: var(--nv-text-control);
		text-align: start;
		cursor: pointer;
	}

	@media (hover: hover) and (pointer: fine) {
		.cws-cmd-row:hover {
			background: var(--nv-surface-hover);
		}
	}

	.cws-cmd-row-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 500;
	}

	.cws-cmd-row-meta {
		flex-shrink: 0;
		font-size: 11.5px;
		color: var(--nv-text-3);
	}

	.cws-cmd-note {
		margin: 0;
		padding: 18px 10px;
		text-align: center;
		font-size: var(--nv-text-control);
		color: var(--nv-text-3);
	}

	@media (max-width: 640px) {
		.cws-cmd-input {
			font-size: 16px;
		}
	}
</style>
