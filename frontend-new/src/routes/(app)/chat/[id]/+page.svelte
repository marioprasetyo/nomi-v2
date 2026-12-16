<script lang="ts">
	import { ArrowLeft, Download, FolderInput, MoreHorizontal, Pencil, Pin, PinOff, Share, Trash2 } from '@lucide/svelte';
	import { m } from '$lib/paraglide/messages';
	import { chatHeader, type ChatAction } from '$lib/chat/header.svelte';
	import ChatView from '$lib/chat/ChatView.svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';
	import ChatWorkspaceShell from '../../ChatWorkspaceShell.svelte';
	import SupportSubChatsView from './SupportSubChatsView.svelte';

	let { data } = $props();

	const header = chatHeader();
	const id = $derived(data.chat.id);
	const title = $derived(header.shown(id, 'title', data.chat.title));
	const meta = $derived(header.shown(id, 'meta', data.chat.meta));
	const pinned = $derived(header.shown(id, 'pinned', data.chat.pinned));
	const linkedProject = $derived(header.sessionId === id ? header.project : null);

	let menuOpen = $state(false);
	let editValue = $state('');
	let renameInput = $state<HTMLInputElement>();

	$effect(() => {
		if (header.renaming) {
			editValue = title;
			requestAnimationFrame(() => {
				renameInput?.focus();
				renameInput?.select();
			});
		}
	});

	function commitRename() {
		const next = editValue.trim();
		if (next) header.handlers?.rename(next);
		header.renaming = false;
	}

	function pick(action: ChatAction) {
		menuOpen = false;
		header.handlers?.pick(action);
	}

	function onkeydown(event: KeyboardEvent) {
		if (menuOpen && event.key === 'Escape') {
			event.preventDefault();
			menuOpen = false;
		}
	}
</script>

<svelte:window {onkeydown} />
<svelte:head><title>{title} · {m.app_name()}</title></svelte:head>

<ChatWorkspaceShell
	theme={data.theme}
	recents={data.recents}
	unread={data.unread}
	usage={data.usage}
	crew={data.crew.rows}
	showBottomBar={false}
>
	{#snippet topbar()}
		{#if data.chat.chatType !== 'support_parent'}
			<header class="ctb-bar">
				<div class="ctb-left">
					{#if data.chat.parentSessionId}
						<a href="/chat/{data.chat.parentSessionId}" class="ctb-parent">
							<Icon icon={ArrowLeft} size={14} />
							<span>{data.chat.parentTitle ?? 'Back'}</span>
						</a>
					{/if}
					{#if header.renaming}
						<form
							class="ctb-rename-form"
							onsubmit={(e) => {
								e.preventDefault();
								commitRename();
							}}
						>
							<input
								bind:this={renameInput}
								bind:value={editValue}
								type="text"
								aria-label={m.rename_label()}
								class="ctb-rename-input"
								onblur={commitRename}
								onkeydown={(e) => {
									if (e.key === 'Escape') {
										e.preventDefault();
										header.renaming = false;
									}
								}}
							/>
						</form>
					{:else}
						<div class="ctb-titles">
							<span class="ctb-title">{title}</span>
							{#if meta}
								<span class="ctb-meta">{meta}</span>
							{/if}
						</div>
					{/if}
				</div>

				<div class="ctb-right">
					{#if linkedProject}
						<a href={linkedProject.href} class="ctb-project" aria-label="Open {linkedProject.name}">{linkedProject.name}</a>
					{/if}
					<Button variant="secondary" size="sm" onclick={() => header.handlers?.share()}>
						<Icon icon={Share} size={13} />
						<span>{m.chat_share()}</span>
					</Button>
					<div class="ctb-menu-wrap">
						<button
							type="button"
							class="ctb-more"
							aria-label={m.chat_options()}
							aria-haspopup="menu"
							aria-expanded={menuOpen}
							onclick={() => (menuOpen = !menuOpen)}
						>
							<Icon icon={MoreHorizontal} size={16} />
						</button>
						{#if menuOpen}
							<div class="ctb-backdrop" role="presentation" onclick={() => (menuOpen = false)}></div>
							<div class="ctb-menu" role="menu" aria-label={m.chat_options()}>
								<button type="button" role="menuitem" class="ctb-item" onclick={() => pick('rename')}>
									<Icon icon={Pencil} size={14} />
									<span>{m.chat_rename()}</span>
								</button>
								<button type="button" role="menuitem" class="ctb-item" onclick={() => pick('pin')}>
									<Icon icon={pinned ? PinOff : Pin} size={14} />
									<span>{pinned ? m.chat_unpin() : m.chat_pin()}</span>
								</button>
								<button type="button" role="menuitem" class="ctb-item" onclick={() => pick('move')}>
									<Icon icon={FolderInput} size={14} />
									<span>{m.chat_move()}</span>
								</button>
								<button type="button" role="menuitem" class="ctb-item" onclick={() => pick('export')}>
									<Icon icon={Download} size={14} />
									<span>{m.chat_export()}</span>
								</button>
								<button type="button" role="menuitem" class="ctb-item" onclick={() => pick('share')}>
									<Icon icon={Share} size={14} />
									<span>{m.chat_share()}</span>
								</button>
								<span class="ctb-divider" role="separator"></span>
								<button type="button" role="menuitem" class="ctb-item ctb-danger" onclick={() => pick('delete')}>
									<Icon icon={Trash2} size={14} />
									<span>{m.chat_delete()}</span>
								</button>
							</div>
						{/if}
					</div>
				</div>
			</header>
		{/if}
	{/snippet}

	{#if data.chat.chatType === 'support_parent'}
		<SupportSubChatsView {title} sessions={data.subSessions ?? []} />
	{:else}

		<div class="ctb-body">
			<ChatView {data} />
		</div>
	{/if}
</ChatWorkspaceShell>

<style>
	.ctb-bar {
		display: flex;
		height: var(--nv-topbar-h);
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding-inline: 18px;
		border-bottom: 1px solid var(--nv-border);
		background: color-mix(in oklab, var(--nv-bg) 92%, transparent);
		backdrop-filter: blur(12px);
	}

	.ctb-left,
	.ctb-right {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 8px;
	}

	.ctb-right {
		flex-shrink: 0;
	}

	.ctb-parent {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 4px 8px;
		border-radius: var(--nv-r-sm);
		color: var(--nv-text-2);
		font-size: var(--nv-text-meta);
		text-decoration: none;
	}

	.ctb-titles {
		display: flex;
		min-width: 0;
		align-items: baseline;
		gap: 8px;
	}

	.ctb-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: var(--nv-text-body);
		font-weight: 600;
		color: var(--nv-text);
	}

	.ctb-meta {
		flex-shrink: 0;
		font-size: var(--nv-text-meta);
		color: var(--nv-text-3);
	}

	.ctb-rename-form {
		display: flex;
		min-width: 0;
		flex: 1;
	}

	.ctb-rename-input {
		width: 280px;
		max-width: 100%;
		height: 32px;
		padding: 0 10px;
		border-radius: var(--nv-r-sm);
		border: 1px solid var(--nv-accent);
		background: var(--nv-surface);
		color: var(--nv-text);
		font-size: var(--nv-text-body);
		outline: none;
		box-shadow: 0 0 0 3px var(--nv-accent-soft);
	}

	.ctb-project {
		display: inline-flex;
		height: 28px;
		align-items: center;
		padding: 0 10px;
		border-radius: var(--nv-r-pill);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text-2);
		font-size: var(--nv-text-meta);
		font-weight: 500;
		text-decoration: none;
	}

	.ctb-menu-wrap {
		position: relative;
	}

	.ctb-more {
		display: inline-flex;
		width: 32px;
		height: 32px;
		align-items: center;
		justify-content: center;
		border-radius: var(--nv-r-sm);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text-2);
		cursor: pointer;
		touch-action: manipulation;
		transition: background var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease, transform var(--nv-dur-fast) var(--nv-ease-out);
	}

	.ctb-more:active {
		transform: scale(0.95);
	}

	@media (hover: hover) and (pointer: fine) {
		.ctb-more:hover {
			background: var(--nv-surface-hover);
			color: var(--nv-text);
		}
	}

	.ctb-backdrop {
		position: fixed;
		inset: 0;
		z-index: 40;
	}

	.ctb-menu {
		position: absolute;
		top: calc(100% + 6px);
		right: 0;
		z-index: 50;
		display: flex;
		min-width: 196px;
		flex-direction: column;
		gap: 2px;
		padding: 5px;
		border-radius: var(--nv-r-md);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		box-shadow: var(--nv-shadow-float);
		transform-origin: top right;
		transition: opacity var(--nv-dur-base) var(--nv-ease-out), transform var(--nv-dur-base) var(--nv-ease-out);
	}

	@media (prefers-reduced-motion: no-preference) {
		@starting-style {
			.ctb-menu {
				opacity: 0;
				transform: scale(0.96) translateY(-4px);
			}
		}
	}

	.ctb-item {
		display: flex;
		width: 100%;
		min-height: 34px;
		align-items: center;
		gap: 9px;
		padding: 0 10px;
		border: 0;
		border-radius: var(--nv-r-sm);
		background: transparent;
		color: var(--nv-text);
		font-size: var(--nv-text-control);
		text-align: start;
		cursor: pointer;
	}

	@media (hover: hover) and (pointer: fine) {
		.ctb-item:hover {
			background: var(--nv-surface-hover);
		}
	}

	.ctb-danger {
		color: var(--nv-danger);
	}

	.ctb-divider {
		height: 1px;
		margin: 4px 6px;
		background: var(--nv-border);
	}

	.ctb-body {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		overflow: hidden;
	}

	@media (max-width: 768px) {
		.ctb-bar {
			display: none;
		}
	}
</style>
