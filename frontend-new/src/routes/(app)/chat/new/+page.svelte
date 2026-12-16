<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { m } from '$lib/paraglide/messages';
	import { mentionOptions, modelMenu, phoneStarters, starters } from '$lib/adapters/chat';
	import { chatHeader } from '$lib/chat/header.svelte';
	import { startChat } from '$lib/chat/start';
	import { toasts } from '$lib/ds/overlays/toasts.svelte';
	import ChatComposer from '$lib/ds/thread/ChatComposer.svelte';
	import Starters from '$lib/ds/thread/Starters.svelte';
	import PhoneStarters from '$lib/ds/thread/PhoneStarters.svelte';
	import PhoneComposer from '$lib/ds/thread/PhoneComposer.svelte';
	import NavBar from '$lib/ds/thread/PhoneChatNavBar.svelte';
	import Mascot from '$lib/ds/agents/Mascot.svelte';
	import { phoneView } from '$lib/phone.svelte';
	import ChatWorkspaceShell from '../../ChatWorkspaceShell.svelte';

	let { data } = $props();
	const guess = () => data.phone;
	const phone = phoneView(guess());

	const header = chatHeader();
	const startingDraft = () => data.draft ?? '';
	let draft = $state(startingDraft());
	let field: HTMLTextAreaElement | undefined = $state();
	let modelKey = $state<string | null>(null);
	let busy = $state(false);

	const crew = $derived(mentionOptions(data.crew.rows));
	const models = $derived(modelMenu(data.models, modelKey ?? data.models.current?.key ?? null));
	const modelLabel = $derived(models.flatMap((group) => group.models).find((option) => option.chosen)?.label ?? data.models.current?.label);
	const picks = $derived(starters(data.crew.rows));
	const phonePicks = $derived(phoneStarters(data.crew.rows));

	async function start(text: string) {
		if (busy) return;
		busy = true;
		const started = await startChat(text, { model: modelKey });
		busy = false;
		if (started.kind === 'opened') return void goto(started.href, { replaceState: true });
		draft = text;
		if (started.kind === 'offline') toasts.show({ kind: 'error', title: m.home_start_failed(), detail: m.home_start_offline() });
		else if (started.kind === 'signed_out') header.signedOutDraft = text;
		else toasts.show({ kind: 'error', title: m.home_start_failed() });
	}

	onMount(() => {
		if (!matchMedia('(pointer: coarse)').matches) field?.focus();
	});
</script>

<svelte:head><title>{m.nav_new_chat()} · {m.app_name()}</title></svelte:head>

<ChatWorkspaceShell
	theme={data.theme}
	recents={data.recents}
	unread={data.unread}
	usage={data.usage}
	crew={data.crew.rows}
	showBottomBar={false}
>
	{#if phone.current}
		<div class="flex h-full flex-col">
			<NavBar title={m.nav_new_chat()} who={{ agent: 'nomi', name: 'Nomi' }} onback={() => void goto('/chats')} />
			<div class="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pt-4 pb-5">
				<div class="nc-empty-mobile">
					<div class="nc-lead">
						<Mascot agent="nomi" size={32} live />
						<h1 class="text-center text-phone-display font-semibold text-text">{m.chat_blank_title()}</h1>
						<p class="text-center text-body leading-comfy text-text-2">{m.home_intro()}</p>
					</div>
					<div class="nc-support">
						<PhoneStarters items={phonePicks} onpick={(index) => start(phonePicks[index].text)} />
					</div>
				</div>
			</div>
			<PhoneComposer bind:value={draft} bind:field placeholder={m.mobile_message()} {crew} model={modelLabel} onsend={start} />
		</div>
	{:else}
		<header class="nc-topbar">
			<span class="nc-topbar-title">{m.nav_new_chat()}</span>
		</header>
		<div class="flex min-h-0 flex-1 flex-col">
			<div class="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pt-6 lg:px-12 lg:pt-10">
				<div class="mx-auto flex min-h-full w-full max-w-180 flex-col justify-center gap-6 pb-8">
					<div class="nc-lead-desktop">
						<Mascot agent="nomi" size={32} live />
						<h1 class="text-display font-medium tracking-display text-text">{m.chat_blank_title()}</h1>
					</div>
					{#if picks.length > 0}
						<div class="nc-support">
							<Starters items={picks} onpick={(index) => start(picks[index].text)} />
						</div>
					{/if}
				</div>
			</div>
			<div class="px-4 pb-4 lg:px-12 lg:pb-6">
				<div class="mx-auto w-full max-w-180">
					<ChatComposer
						bind:value={draft}
						bind:field
						placeholder={m.chat_placeholder()}
						{busy}
						pickerAbove
						{crew}
						model={modelLabel}
						{models}
						onsend={start}
						onmodel={(key) => (modelKey = key)}
					/>
				</div>
			</div>
		</div>
	{/if}
</ChatWorkspaceShell>

<style>
	.nc-topbar {
		display: flex;
		height: var(--nv-topbar-h);
		flex-shrink: 0;
		align-items: center;
		padding-inline: 18px;
		border-bottom: 1px solid var(--nv-border);
		background: color-mix(in oklab, var(--nv-bg) 92%, transparent);
		backdrop-filter: blur(12px);
	}

	.nc-topbar-title {
		font-size: var(--nv-text-body);
		font-weight: 600;
		color: var(--nv-text);
	}

	.nc-empty-mobile {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 20px;
		padding-top: 40px;
	}

	.nc-lead {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		transition: opacity var(--nv-dur-menu) var(--nv-ease-out), transform var(--nv-dur-menu) var(--nv-ease-out);
	}

	.nc-lead-desktop {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
		transition: opacity var(--nv-dur-menu) var(--nv-ease-out), transform var(--nv-dur-menu) var(--nv-ease-out);
	}

	.nc-support {
		width: 100%;
		transition: opacity var(--nv-dur-menu) var(--nv-ease-out) 60ms, transform var(--nv-dur-menu) var(--nv-ease-out) 60ms;
	}

	@media (prefers-reduced-motion: no-preference) {
		@starting-style {
			.nc-lead,
			.nc-lead-desktop,
			.nc-support {
				opacity: 0;
				transform: translateY(8px);
			}
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.nc-lead,
		.nc-lead-desktop,
		.nc-support {
			transition: opacity var(--nv-dur-fast) ease;
			transition-delay: 0ms;
		}
	}
</style>
