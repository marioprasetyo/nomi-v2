<script lang="ts">
	import {
		Brain,
		Check,
		ChevronDown,
		ChevronRight,
		House,
		Inbox,
		Layers,
		MessageSquare,
		Moon,
		Pencil,
		Pin,
		PinOff,
		Plug,
		Plus,
		Search,
		Settings,
		Sparkles,
		SquarePen,
		Sun,
		Trash2,
	} from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import type { CrewId } from '$lib/ds/agents/crew';
	import type { AgentShapeName, AgentTone } from '$lib/ds/agents/shapes';
	import Mascot from '$lib/ds/agents/Mascot.svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import { longPress } from '$lib/longPress';
	import Dialog from '$lib/ui/primitives/Dialog.svelte';

	export type DrawerCrewEntry = {
		id: CrewId;
		dmKey: string;
		dmId: string;
		href: string;
		active: boolean;
		isCustom: boolean;
		isPinned: boolean;
		isWorking: boolean;
		member: {
			agent?: CrewId;
			look?: CrewId;
			shape?: AgentShapeName;
			tone?: AgentTone;
			agentType?: string;
			isOwn?: boolean;
			name: string;
			role: string;
		};
	};

	export type DrawerGroupEntry = {
		id: string;
		name: string;
		href: string;
		when: string;
		preview: string;
		isPinned: boolean;
		isWorking: boolean;
		members: { agent: CrewId; shape?: AgentShapeName; tone?: AgentTone; name: string }[];
	};

	export type DrawerProjectEntry = {
		href: string;
		title: string;
		when: string;
	};

	export type DrawerWorkspace = {
		id: string;
		name: string;
		chosen?: boolean;
	};

	type UsageSummary = {
		card: { plan: string; used: number; caption: string };
		meter: { share: string; resets: string };
	} | null;

	type Props = {
		open: boolean;
		personName: string;
		initials: string;
		workspaces: DrawerWorkspace[];
		activeWorkspace: string;
		directCrew: DrawerCrewEntry[];
		groups: DrawerGroupEntry[];
		projects: DrawerProjectEntry[];
		usage: UsageSummary;
		unread: number;
		streaming: boolean;
		resolvedTheme: 'dark' | 'light';
		onClose: () => void;
		onToggleTheme: () => void;
		onOpenSearch: () => void;
		onNewCrew: () => void;
		onChooseWorkspace?: (id: string) => void;
		onPinCrew: (entry: DrawerCrewEntry) => void;
		onEditCrew: (entry: DrawerCrewEntry, confirmDelete: boolean) => void;
		onPinGroup: (group: DrawerGroupEntry) => void;
		onRenameGroup: (group: DrawerGroupEntry) => void;
		onDeleteGroup: (group: DrawerGroupEntry) => void;
	};

	let {
		open = $bindable(false),
		personName,
		initials,
		workspaces,
		activeWorkspace,
		directCrew,
		groups,
		projects,
		usage,
		unread,
		streaming,
		resolvedTheme,
		onClose,
		onToggleTheme,
		onOpenSearch,
		onNewCrew,
		onChooseWorkspace,
		onPinCrew,
		onEditCrew,
		onPinGroup,
		onRenameGroup,
		onDeleteGroup,
	}: Props = $props();

	let panelEl = $state<HTMLElement>();
	let dragging = $state(false);
	let dragX = $state(0);
	let startX = 0;
	let startY = 0;
	let startTime = 0;
	let axisLocked: 'x' | 'y' | null = null;
	let wsOpen = $state(false);
	let crewSheet = $state<DrawerCrewEntry | null>(null);
	let groupSheet = $state<DrawerGroupEntry | null>(null);

	const path = $derived(page.url.pathname);
	const usagePct = $derived(usage ? Math.min(100, Math.max(0, Math.round(usage.card.used * 100))) : 0);

	$effect(() => {
		if (!open) {
			dragging = false;
			dragX = 0;
			wsOpen = false;
			return;
		}
		requestAnimationFrame(() => panelEl?.focus());
	});

	function dismiss() {
		open = false;
		dragging = false;
		dragX = 0;
		wsOpen = false;
		onClose();
	}

	function navigate(href: string) {
		dismiss();
		void goto(href);
	}

	function onPointerDown(event: PointerEvent) {
		if (!open || event.button !== 0) return;
		startX = event.clientX;
		startY = event.clientY;
		startTime = performance.now();
		axisLocked = null;
		dragging = false;
		dragX = 0;
	}

	function onPointerMove(event: PointerEvent) {
		if (!open || startTime === 0) return;
		const dx = event.clientX - startX;
		const dy = event.clientY - startY;
		if (!axisLocked) {
			if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
			axisLocked = Math.abs(dx) > Math.abs(dy) * 1.2 && dx < 0 ? 'x' : 'y';
		}
		if (axisLocked !== 'x') return;
		dragging = true;
		dragX = Math.min(0, dx);
	}

	function onPointerUp(event: PointerEvent) {
		if (!open || startTime === 0) return;
		const elapsed = Math.max(1, performance.now() - startTime);
		const dx = event.clientX - startX;
		const velocity = dx / elapsed;
		const width = panelEl?.getBoundingClientRect().width || 300;
		const wasDragging = dragging;
		startTime = 0;
		axisLocked = null;
		dragging = false;
		if (wasDragging && (Math.abs(dragX) > width * 0.34 || velocity < -0.45)) {
			dismiss();
		} else {
			dragX = 0;
		}
	}

	function onKeydown(event: KeyboardEvent) {
		if (!open) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			dismiss();
		}
	}

	const scrimOpacity = $derived.by(() => {
		if (!open) return 0;
		const width = panelEl?.getBoundingClientRect().width || 300;
		return Math.max(0, Math.min(1, 1 - Math.abs(dragX) / width));
	});
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
	<div class="mdr-layer" role="presentation">
		<div
			class="mdr-scrim"
			data-dragging={dragging ? 'true' : undefined}
			style:opacity={scrimOpacity}
			role="presentation"
			onclick={dismiss}
		></div>

		<div
			bind:this={panelEl}
			class="mdr-panel"
			role="dialog"
			aria-modal="true"
			aria-label={m.nav_main()}
			tabindex="-1"
			data-dragging={dragging ? 'true' : undefined}
			style:transform={dragX < 0 ? `translateX(${dragX}px)` : undefined}
			onpointerdown={onPointerDown}
			onpointermove={onPointerMove}
			onpointerup={onPointerUp}
			onpointercancel={onPointerUp}
		>
			<header class="mdr-head">
				<div class="mdr-ws-wrap">
					<button
						type="button"
						class="mdr-ws-btn"
						aria-expanded={wsOpen}
						aria-haspopup={workspaces.length > 1 ? 'menu' : undefined}
						onclick={() => {
							if (workspaces.length > 1) wsOpen = !wsOpen;
							else navigate('/');
						}}
					>
						<span class="mdr-brand">
							<Mascot agent="nomi" size={32} live mood={streaming ? 'thinking' : 'idle'} />
							<span class="mdr-brand-dot" aria-hidden="true"></span>
						</span>
						<span class="mdr-ws-copy">
							<span class="mdr-ws-row">
								<span class="mdr-ws-name">{activeWorkspace || 'Personal'}</span>
								{#if workspaces.length > 1}
									<Icon icon={ChevronDown} size={13} />
								{/if}
							</span>
							<span class="mdr-ws-sub">
								{workspaces.length > 1 ? `${workspaces.length} workspaces` : 'Personal workspace'}
							</span>
						</span>
					</button>

					{#if wsOpen && workspaces.length > 1}
						<div class="mdr-ws-menu" role="menu" aria-label="Workspaces">
							{#each workspaces as ws (ws.id)}
								<button
									type="button"
									role="menuitem"
									class="mdr-ws-opt"
									data-active={ws.chosen ? 'true' : undefined}
									onclick={() => {
										wsOpen = false;
										onChooseWorkspace?.(ws.id);
									}}
								>
									<span class="mdr-ws-opt-name">{ws.name}</span>
									{#if ws.chosen}
										<Icon icon={Check} size={14} />
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>

				<div class="mdr-head-actions">
					<button
						type="button"
						class="mdr-circle"
						aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
						onclick={onToggleTheme}
					>
						<Icon icon={resolvedTheme === 'dark' ? Sun : Moon} size={16} />
					</button>
					<button
						type="button"
						class="mdr-circle"
						aria-label="New crew"
						onclick={() => {
							dismiss();
							onNewCrew();
						}}
					>
						<Icon icon={Plus} size={18} />
					</button>
				</div>
			</header>

			<div class="mdr-scroll" data-nv-scroll>
				<nav class="mdr-nav" aria-label="Primary sections">
					<a
						href="/"
						class="mdr-nav-row"
						data-active={path === '/'}
						aria-current={path === '/' ? 'page' : undefined}
						onclick={(e) => {
							e.preventDefault();
							navigate('/');
						}}
					>
						<span class="mdr-nav-ic"><Icon icon={House} size={18} /></span>
						<span class="mdr-nav-label">{m.nav_home()}</span>
					</a>
					<a
						href="/chats"
						class="mdr-nav-row"
						data-active={path.startsWith('/chat')}
						aria-current={path === '/chats' ? 'page' : undefined}
						onclick={(e) => {
							e.preventDefault();
							navigate('/chats');
						}}
					>
						<span class="mdr-nav-ic"><Icon icon={MessageSquare} size={18} /></span>
						<span class="mdr-nav-label">Crew</span>
					</a>
					<a
						href="/projects"
						class="mdr-nav-row"
						data-active={path.startsWith('/projects')}
						aria-current={path.startsWith('/projects') ? 'page' : undefined}
						onclick={(e) => {
							e.preventDefault();
							navigate('/projects');
						}}
					>
						<span class="mdr-nav-ic"><Icon icon={Layers} size={18} /></span>
						<span class="mdr-nav-label">Apps</span>
					</a>
					<a
						href="/inbox"
						class="mdr-nav-row"
						data-active={path.startsWith('/inbox')}
						aria-current={path.startsWith('/inbox') ? 'page' : undefined}
						onclick={(e) => {
							e.preventDefault();
							navigate('/inbox');
						}}
					>
						<span class="mdr-nav-ic"><Icon icon={Inbox} size={18} /></span>
						<span class="mdr-nav-label">{m.nav_inbox()}</span>
						{#if unread > 0}
							<span class="mdr-nav-badge">{unread > 99 ? '99+' : unread}</span>
						{/if}
					</a>
				</nav>

				<section class="mdr-section" aria-label="Your crew">
					<div class="mdr-sec-head">
						<span class="mdr-sec-label">Crew</span>
						<button
							type="button"
							class="mdr-sec-action"
							onclick={() => {
								dismiss();
								onNewCrew();
							}}
						>
							<Icon icon={Plus} size={12} />
							<span>New</span>
						</button>
					</div>
					<div class="mdr-crew-grid">
						{#each directCrew as entry (entry.dmKey)}
							<a
								href={entry.href}
								class="mdr-crew-tile"
								data-active={entry.active ? 'true' : undefined}
								use:longPress={() => (crewSheet = entry)}
								onclick={(e) => {
									e.preventDefault();
									navigate(entry.href);
								}}
							>
								<span class="mdr-tile-mascot">
									<Mascot
										agent={entry.id}
										shape={entry.member.shape}
										tone={entry.member.tone}
										size={32}
										live
										mood={entry.isWorking ? 'thinking' : 'idle'}
									/>
									{#if entry.isWorking}
										<span class="mdr-tile-dot" aria-label="Working"></span>
									{/if}
								</span>
								<span class="mdr-tile-name">{entry.member.name}</span>
							</a>
						{/each}
					</div>
				</section>

				{#if groups.length > 0}
					<section class="mdr-section" aria-label="Groups">
						<span class="mdr-sec-label">Groups</span>
						<div class="mdr-list">
							{#each groups as group (group.id)}
								<a
									href={group.href}
									class="mdr-item"
									data-active={path === group.href ? 'true' : undefined}
									use:longPress={() => (groupSheet = group)}
									onclick={(e) => {
										e.preventDefault();
										navigate(group.href);
									}}
								>
									<span class="mdr-stack" aria-hidden="true">
										{#each group.members.slice(0, 3) as member, idx (idx)}
											<span class="mdr-stack-item">
												<Mascot
													agent={member.agent}
													shape={member.shape}
													tone={member.tone}
													size={16}
													live
													mood={group.isWorking ? 'thinking' : 'idle'}
												/>
											</span>
										{/each}
									</span>
									<span class="mdr-item-copy">
										<span class="mdr-item-title">
											<span>{group.name}</span>
											{#if group.isPinned}
												<span class="mdr-pin"><Icon icon={Pin} size={12} /></span>
											{/if}
										</span>
										<span class="mdr-item-sub">{group.preview}</span>
									</span>
									{#if group.isWorking}
										<span class="mdr-live-dot" aria-label="Working"></span>
									{/if}
								</a>
							{/each}
						</div>
					</section>
				{/if}

				{#if projects.length > 0}
					<section class="mdr-section" aria-label="Project rooms">
						<span class="mdr-sec-label">Project rooms</span>
						<div class="mdr-list">
							{#each projects.slice(0, 4) as item (item.href)}
								<a
									href={item.href}
									class="mdr-item"
									data-active={path === item.href ? 'true' : undefined}
									onclick={(e) => {
										e.preventDefault();
										navigate(item.href);
									}}
								>
									<span class="mdr-cluster" aria-hidden="true">
										<Mascot agent="nomi" size={16} live={false} />
										<Mascot agent="koda" size={16} live={false} />
										<Mascot agent="sora" size={16} live={false} />
										<Mascot agent="dana" size={16} live={false} />
									</span>
									<span class="mdr-item-copy">
										<span class="mdr-item-title"><span>{item.title}</span></span>
										<span class="mdr-item-sub">App building room</span>
									</span>
								</a>
							{/each}
						</div>
					</section>
				{/if}

				<section class="mdr-section" aria-label="More">
					<span class="mdr-sec-label">More</span>
					<div class="mdr-list">
						<a
							href="/settings/memory"
							class="mdr-nav-row mdr-nav-compact"
							data-active={path.startsWith('/settings/memory')}
							onclick={(e) => {
								e.preventDefault();
								navigate('/settings/memory');
							}}
						>
							<span class="mdr-nav-ic"><Icon icon={Brain} size={16} /></span>
							<span class="mdr-nav-label">Memory</span>
						</a>
						<a
							href="/settings/connections"
							class="mdr-nav-row mdr-nav-compact"
							data-active={path.startsWith('/settings/connections')}
							onclick={(e) => {
								e.preventDefault();
								navigate('/settings/connections');
							}}
						>
							<span class="mdr-nav-ic"><Icon icon={Plug} size={16} /></span>
							<span class="mdr-nav-label">Connections</span>
						</a>
					</div>
				</section>
			</div>

			<footer class="mdr-foot">
				{#if usage}
					<a
						href="/settings/plan"
						class="mdr-plan"
						onclick={(e) => {
							e.preventDefault();
							navigate('/settings/plan');
						}}
					>
						<span class="mdr-plan-track" aria-hidden="true">
							<span class="mdr-plan-fill" style:transform={`scaleX(${usagePct / 100})`}></span>
						</span>
						<span class="mdr-plan-meta">
							<span class="mdr-plan-left">
								<span class="mdr-plan-ic" aria-hidden="true"><Icon icon={Sparkles} size={12} /></span>
								<span class="mdr-plan-text">{usage.card.plan} · {usage.meter.share}</span>
							</span>
							{#if usage.meter.resets}
								<span class="mdr-plan-right">{usage.meter.resets}</span>
							{/if}
						</span>
					</a>
				{/if}

				<a
					href="/settings/profile"
					class="mdr-profile"
					onclick={(e) => {
						e.preventDefault();
						navigate('/settings/profile');
					}}
				>
					<span class="mdr-avatar">{initials}</span>
					<span class="mdr-profile-name">{personName || 'Account'}</span>
					<span class="mdr-profile-chev"><Icon icon={ChevronRight} size={15} /></span>
				</a>

				<div class="mdr-thumb-bar">
					<a
						href="/settings"
						class="mdr-thumb-circle"
						aria-label={m.nav_settings()}
						onclick={(e) => {
							e.preventDefault();
							navigate('/settings');
						}}
					>
						<Icon icon={Settings} size={18} />
					</a>
					<button
						type="button"
						class="mdr-thumb-search"
						onclick={() => {
							dismiss();
							onOpenSearch();
						}}
					>
						<Icon icon={Search} size={15} />
						<span>Search</span>
					</button>
					<a
						href="/chat/new"
						class="mdr-thumb-circle"
						aria-label={m.nav_new_chat()}
						onclick={(e) => {
							e.preventDefault();
							navigate('/chat/new');
						}}
					>
						<Icon icon={SquarePen} size={18} />
					</a>
				</div>
			</footer>
		</div>
	</div>
{/if}

<Dialog
	open={crewSheet !== null}
	title={crewSheet?.member.name ?? 'Crew'}
	subtitle={crewSheet?.member.role}
	onclose={() => (crewSheet = null)}
>
	{#if crewSheet}
		{@const entry = crewSheet}
		<div class="mdr-sheet-list">
			<button
				type="button"
				class="mdr-sheet-row"
				onclick={() => {
					const targetHref = entry.href;
					crewSheet = null;
					navigate(targetHref);
				}}
			>
				<span class="mdr-sheet-ic"><Icon icon={MessageSquare} size={18} /></span>
				<span class="mdr-sheet-label">Open chat</span>
			</button>
			<button
				type="button"
				class="mdr-sheet-row"
				onclick={() => {
					const chosen = entry;
					crewSheet = null;
					onPinCrew(chosen);
				}}
			>
				<span class="mdr-sheet-ic"><Icon icon={entry.isPinned ? PinOff : Pin} size={18} /></span>
				<span class="mdr-sheet-label">{entry.isPinned ? 'Unpin' : 'Pin'}</span>
			</button>
			{#if entry.member.isOwn && entry.member.agentType}
				<button
					type="button"
					class="mdr-sheet-row"
					onclick={() => {
						const chosen = entry;
						crewSheet = null;
						dismiss();
						onEditCrew(chosen, false);
					}}
				>
					<span class="mdr-sheet-ic"><Icon icon={Pencil} size={18} /></span>
					<span class="mdr-sheet-label">Edit crew</span>
				</button>
				<span class="mdr-sheet-div" role="separator"></span>
				<button
					type="button"
					class="mdr-sheet-row mdr-sheet-danger"
					onclick={() => {
						const chosen = entry;
						crewSheet = null;
						dismiss();
						onEditCrew(chosen, true);
					}}
				>
					<span class="mdr-sheet-ic"><Icon icon={Trash2} size={18} /></span>
					<span class="mdr-sheet-label">Delete {entry.member.name}</span>
				</button>
			{/if}
		</div>
	{/if}
</Dialog>

<Dialog
	open={groupSheet !== null}
	title={groupSheet?.name ?? 'Group'}
	subtitle={groupSheet?.preview}
	onclose={() => (groupSheet = null)}
>
	{#if groupSheet}
		{@const group = groupSheet}
		<div class="mdr-sheet-list">
			<button
				type="button"
				class="mdr-sheet-row"
				onclick={() => {
					const chosen = group;
					groupSheet = null;
					onPinGroup(chosen);
				}}
			>
				<span class="mdr-sheet-ic"><Icon icon={group.isPinned ? PinOff : Pin} size={18} /></span>
				<span class="mdr-sheet-label">{group.isPinned ? 'Unpin' : 'Pin'}</span>
			</button>
			<button
				type="button"
				class="mdr-sheet-row"
				onclick={() => {
					const chosen = group;
					groupSheet = null;
					dismiss();
					onRenameGroup(chosen);
				}}
			>
				<span class="mdr-sheet-ic"><Icon icon={Pencil} size={18} /></span>
				<span class="mdr-sheet-label">Rename group</span>
			</button>
			<span class="mdr-sheet-div" role="separator"></span>
			<button
				type="button"
				class="mdr-sheet-row mdr-sheet-danger"
				onclick={() => {
					const chosen = group;
					groupSheet = null;
					dismiss();
					onDeleteGroup(chosen);
				}}
			>
				<span class="mdr-sheet-ic"><Icon icon={Trash2} size={18} /></span>
				<span class="mdr-sheet-label">Delete group</span>
			</button>
		</div>
	{/if}
</Dialog>

<style>
	.mdr-layer {
		position: fixed;
		inset: 0;
		z-index: 75;
		display: flex;
	}

	.mdr-scrim {
		position: absolute;
		inset: 0;
		background: oklch(0 0 0 / 0.46);
		backdrop-filter: blur(4px);
		transition: opacity var(--nv-dur-menu) var(--nv-ease-out);
	}

	.mdr-scrim[data-dragging='true'] {
		transition: none;
	}

	.mdr-panel {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		width: min(84vw, 326px);
		height: 100dvh;
		background: var(--nv-rail);
		color: var(--nv-text);
		border-inline-end: 1px solid var(--nv-border);
		box-shadow: var(--nv-shadow-float);
		outline: none;
		transition: transform 240ms var(--nv-ease-drawer);
		will-change: transform;
	}

	.mdr-panel[data-dragging='true'] {
		transition: none;
	}

	@media (prefers-reduced-motion: no-preference) {
		@starting-style {
			.mdr-scrim {
				opacity: 0;
			}

			.mdr-panel {
				transform: translateX(-100%);
			}
		}
	}

	.mdr-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: calc(12px + env(safe-area-inset-top, 0px)) 14px 10px;
		flex-shrink: 0;
	}

	.mdr-ws-wrap {
		position: relative;
		min-width: 0;
		flex: 1;
	}

	.mdr-ws-btn {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-width: 0;
		padding: 4px 6px 4px 2px;
		border: 0;
		border-radius: var(--nv-r-md);
		background: transparent;
		color: var(--nv-text);
		text-align: left;
		cursor: pointer;
		user-select: none;
		-webkit-user-select: none;
	}

	.mdr-ws-btn:active {
		background: var(--nv-surface-2);
	}

	.mdr-brand {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 34px;
		height: 34px;
		flex-shrink: 0;
	}

	.mdr-brand-dot {
		position: absolute;
		right: -1px;
		bottom: -1px;
		width: 10px;
		height: 10px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-accent);
		border: 2px solid var(--nv-rail);
	}

	.mdr-ws-copy {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		gap: 1px;
	}

	.mdr-ws-row {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-width: 0;
	}

	.mdr-ws-name {
		font-size: 16px;
		font-weight: 600;
		letter-spacing: -0.02em;
		color: var(--nv-text);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-ws-sub {
		font-size: 11.5px;
		color: var(--nv-text-3);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-ws-menu {
		position: absolute;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		z-index: 20;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 6px;
		border-radius: var(--nv-r-lg);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		box-shadow: var(--nv-shadow-float);
	}

	.mdr-ws-opt {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		min-height: 40px;
		padding: 6px 10px;
		border: 0;
		border-radius: var(--nv-r-sm);
		background: transparent;
		color: var(--nv-text);
		font-size: 13.5px;
		font-weight: 500;
		text-align: left;
		cursor: pointer;
	}

	.mdr-ws-opt[data-active='true'] {
		background: var(--nv-surface-2);
		color: var(--nv-accent-text);
		font-weight: 600;
	}

	.mdr-ws-opt-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-head-actions {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-shrink: 0;
	}

	.mdr-circle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 38px;
		height: 38px;
		border-radius: var(--nv-r-pill);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text-2);
		cursor: pointer;
		user-select: none;
		-webkit-user-select: none;
		transition: background var(--nv-dur-fast) ease, transform var(--nv-dur-fast) ease;
	}

	.mdr-circle:active {
		background: var(--nv-surface-2);
		transform: scale(0.94);
	}

	.mdr-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		touch-action: pan-y;
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 6px 12px 16px;
	}

	.mdr-nav {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.mdr-nav-row {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 44px;
		padding: 0 12px;
		border-radius: 12px;
		color: var(--nv-text-2);
		font-size: 15px;
		font-weight: 500;
		text-decoration: none;
		user-select: none;
		-webkit-user-select: none;
		transition: background var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease;
	}

	.mdr-nav-compact {
		min-height: 40px;
		font-size: 14px;
	}

	.mdr-nav-row:active {
		background: var(--nv-surface-2);
	}

	.mdr-nav-row[data-active='true'] {
		background: var(--nv-surface);
		color: var(--nv-text);
		font-weight: 600;
		box-shadow: var(--nv-specular);
	}

	.mdr-nav-ic {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		flex-shrink: 0;
		color: inherit;
	}

	.mdr-nav-label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-nav-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 20px;
		height: 20px;
		padding: 0 6px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-accent);
		color: var(--nv-accent-ink);
		font-size: 11px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.mdr-section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.mdr-sec-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-inline: 6px;
	}

	.mdr-sec-label {
		padding-inline: 6px;
		font-size: 11.5px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--nv-text-3);
	}

	.mdr-sec-head .mdr-sec-label {
		padding-inline: 0;
	}

	.mdr-sec-action {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 26px;
		padding: 0 9px;
		border-radius: var(--nv-r-pill);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text-2);
		font-size: 11.5px;
		font-weight: 600;
		cursor: pointer;
	}

	.mdr-sec-action:active {
		background: var(--nv-surface-2);
	}

	.mdr-crew-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}

	.mdr-crew-tile {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		padding: 10px 6px 9px;
		border-radius: 14px;
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text);
		text-decoration: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		transition: background var(--nv-dur-fast) ease, transform var(--nv-dur-fast) ease;
	}

	.mdr-crew-tile:active {
		transform: scale(0.96);
		background: var(--nv-surface-2);
	}

	.mdr-crew-tile[data-active='true'] {
		border-color: var(--nv-accent);
		background: var(--nv-accent-soft);
	}

	.mdr-tile-mascot {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 34px;
		height: 34px;
	}

	.mdr-tile-dot {
		position: absolute;
		right: -2px;
		bottom: -2px;
		width: 9px;
		height: 9px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-accent);
		border: 2px solid var(--nv-surface);
	}

	.mdr-tile-name {
		width: 100%;
		text-align: center;
		font-size: 12px;
		font-weight: 600;
		color: var(--nv-text);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.mdr-item {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 46px;
		padding: 6px 10px;
		border-radius: 12px;
		color: var(--nv-text);
		text-decoration: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}

	.mdr-item:active {
		background: var(--nv-surface-2);
	}

	.mdr-item[data-active='true'] {
		background: var(--nv-surface);
	}

	.mdr-stack {
		display: inline-flex;
		align-items: center;
		flex-shrink: 0;
	}

	.mdr-stack-item {
		display: inline-flex;
	}

	.mdr-stack-item + .mdr-stack-item {
		margin-left: -6px;
	}

	.mdr-cluster {
		display: grid;
		grid-template-columns: repeat(2, 16px);
		gap: 1px;
		flex-shrink: 0;
	}

	.mdr-item-copy {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		gap: 1px;
	}

	.mdr-item-title {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-width: 0;
		font-size: 14px;
		font-weight: 600;
		color: var(--nv-text);
	}

	.mdr-item-title > span:first-child {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-pin {
		display: inline-flex;
		color: var(--nv-text-3);
		flex-shrink: 0;
	}

	.mdr-item-sub {
		font-size: 12px;
		color: var(--nv-text-3);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-live-dot {
		width: 8px;
		height: 8px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-accent);
		flex-shrink: 0;
	}

	.mdr-foot {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 10px 12px max(12px, env(safe-area-inset-bottom, 0px));
		border-top: 1px solid var(--nv-border);
		background: var(--nv-rail);
		flex-shrink: 0;
	}

	.mdr-plan {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 2px 4px;
		text-decoration: none;
		color: var(--nv-text);
	}

	.mdr-plan-track {
		display: block;
		width: 100%;
		height: 4px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-surface-2);
		overflow: hidden;
	}

	.mdr-plan-fill {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: inherit;
		background: var(--nv-accent);
		transform-origin: left center;
		transition: transform var(--nv-dur-base) var(--nv-ease-out);
	}

	.mdr-plan-meta {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		font-size: 11.5px;
		font-variant-numeric: tabular-nums;
	}

	.mdr-plan-left {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: var(--nv-text-2);
		font-weight: 500;
		min-width: 0;
		flex: 1;
	}

	.mdr-plan-ic {
		display: inline-flex;
		flex-shrink: 0;
	}

	.mdr-plan-text {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-plan-right {
		color: var(--nv-text-3);
		flex-shrink: 0;
	}

	.mdr-profile {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 40px;
		padding: 4px 6px;
		border-radius: 12px;
		color: var(--nv-text);
		text-decoration: none;
	}

	.mdr-profile:active {
		background: var(--nv-surface-2);
	}

	.mdr-avatar {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 30px;
		height: 30px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-surface-2);
		border: 1px solid var(--nv-border-strong);
		font-size: 11px;
		font-weight: 700;
		color: var(--nv-text);
		flex-shrink: 0;
	}

	.mdr-profile-name {
		flex: 1;
		min-width: 0;
		font-size: 14px;
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-profile-chev {
		display: inline-flex;
		color: var(--nv-text-3);
	}

	.mdr-thumb-bar {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.mdr-thumb-circle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		flex-shrink: 0;
		border-radius: var(--nv-r-pill);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text);
		text-decoration: none;
		user-select: none;
		-webkit-user-select: none;
		transition: background var(--nv-dur-fast) ease, transform var(--nv-dur-fast) ease;
	}

	.mdr-thumb-circle:active {
		background: var(--nv-surface-2);
		transform: scale(0.94);
	}

	.mdr-thumb-search {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: 1;
		min-width: 0;
		height: 44px;
		padding: 0 16px;
		border-radius: var(--nv-r-pill);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text-3);
		font-size: 14.5px;
		font-weight: 500;
		text-align: left;
		cursor: pointer;
		user-select: none;
		-webkit-user-select: none;
		transition: background var(--nv-dur-fast) ease, transform var(--nv-dur-fast) ease;
	}

	.mdr-thumb-search:active {
		background: var(--nv-surface-2);
		transform: scale(0.98);
	}

	.mdr-sheet-list {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.mdr-sheet-row {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 48px;
		padding: 10px 12px;
		border-radius: var(--nv-r-md);
		border: 0;
		background: transparent;
		color: var(--nv-text);
		font-size: 15px;
		font-weight: 500;
		text-align: left;
		cursor: pointer;
	}

	.mdr-sheet-row:active {
		background: var(--nv-surface-2);
	}

	.mdr-sheet-ic {
		display: inline-flex;
		color: var(--nv-text-2);
	}

	.mdr-sheet-label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.mdr-sheet-div {
		height: 1px;
		margin: 6px 4px;
		background: var(--nv-border);
	}

	.mdr-sheet-danger,
	.mdr-sheet-danger .mdr-sheet-ic {
		color: var(--nv-danger);
	}
</style>
