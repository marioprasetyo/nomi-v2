<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, Link2Off, Lock, LockKeyhole, LogIn } from '@lucide/svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { crewIdOf } from '$lib/adapters/chat';
	import { clock } from '$lib/chat/dates';
	import Mascot from '$lib/ds/agents/Mascot.svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import Prose from '$lib/ds/thread/Prose.svelte';
	import SentFiles from '$lib/ds/thread/SentFiles.svelte';
	import FileNote from '$lib/ds/thread/FileNote.svelte';
	import { phoneView } from '$lib/phone.svelte';
	import { legalHref } from '$lib/legal/links';
	import '$lib/ui/tokens.css';
	import Badge from '$lib/ui/primitives/Badge.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';

	let { data } = $props();
	const phoneGuess = () => Boolean((data as { phone?: boolean }).phone);
	const phone = phoneView(phoneGuess());

	const language = getLocale();
	let timeZone = $state<string | undefined>();
	let theme = $state<'dark' | 'light'>('light');

	onMount(() => {
		timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (browser) {
			theme = document.documentElement.dataset.theme === 'dark' || window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		}
	});

	const signIn = $derived(`/sign-in?redirect_to=${encodeURIComponent(page.url.pathname)}`);
	const daysLeft = (iso: string) => Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000));
</script>

<svelte:head>
	<title>{data.state === 'open' ? (data.chat.title ?? m.shared_untitled()) : m.shared_gone_title()} · {m.app_name()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="sh-root" data-nv-root data-theme={theme}>
	<header class="sh-head">
		<a href="/" class="sh-brand">
			<Mascot agent="nomi" size={20} live />
			<span class="sh-brand-name">Nomi</span>
		</a>
		<div class="sh-head-actions">
			<Button variant="ghost" size="sm" href={signIn}>
				<Icon icon={LogIn} size={14} />
				<span>{m.shared_sign_in()}</span>
			</Button>
			<Button variant="primary" size="sm" href="/register">
				<span>{m.shared_try()}</span>
				<Icon icon={ArrowRight} size={14} />
			</Button>
		</div>
	</header>

	<main class="sh-main">
		{#if data.state === 'open'}
			{@const chat = data.chat}
			<div class="sh-thread">
				<div class="sh-meta-bar">
					<Badge tone="neutral">{m.shared_read_only()}</Badge>
					{#if chat.title}<span class="sh-chat-title">{chat.title}</span>{/if}
					<span class="sh-meta-detail">
						{[chat.expiresAt ? m.shared_expires({ days: String(daysLeft(chat.expiresAt)) }) : m.shared_no_expiry(), chat.masked ? m.shared_masked() : '', chat.files ? m.files_meta_private() : ''].filter(Boolean).join(' · ')}
					</span>
				</div>
				{#each chat.messages as message, index (index)}
					{@const asked = message.sender === 'assistant' && chat.messages[index - 1]?.sender === 'user' ? chat.messages[index - 1] : null}
					{#if message.sender === 'user'}
						<div class="sh-user">
							{#if message.files.length}
								<SentFiles phone={phone.current} files={message.files.map((file) => ({ name: file.name, meta: m.files_private({ type: file.type }), locked: true }))} />
							{/if}
							{#if message.html.trim()}
								<div class="sh-bubble"><Prose html={message.html} /></div>
							{/if}
						</div>
					{:else}
						<article class="sh-reply" aria-label={message.by ?? 'Nomi'}>
							<div class="sh-byline">
								<Mascot agent={crewIdOf(message.by)} size={20} live />
								<span class="sh-speaker">{message.by ?? 'Nomi'}</span>
								<span class="sh-clock">{clock(message.at, timeZone)}</span>
							</div>
							<Prose html={message.html} />
							{#if asked?.files.length && chat.sharedBy}
								<FileNote icon={Lock} phone={phone.current} text={phone.current ? m.files_shared_note_phone({ name: chat.sharedBy }) : m.files_shared_note({ name: chat.sharedBy })} />
							{/if}
						</article>
					{/if}
				{/each}
			</div>
		{:else}
			<div class="sh-state">
				<span class="sh-state-icon" aria-hidden="true">
					<Icon icon={data.state === 'signin' ? LockKeyhole : Link2Off} size={20} />
				</span>
				<h1 class="sh-state-title">{data.state === 'signin' ? m.shared_signin_title() : m.shared_gone_title()}</h1>
				<p class="sh-state-body">{data.state === 'signin' ? m.shared_signin_body() : m.shared_gone_body()}</p>
				<div class="sh-state-actions">
					{#if data.state === 'signin'}
						<Button variant="secondary" size="md" href={signIn}>
							<Icon icon={LogIn} size={14} />
							<span>{m.shared_sign_in()}</span>
						</Button>
					{/if}
					<Button variant="primary" size="md" href="/register">
						<span>{m.shared_try()}</span>
						<Icon icon={ArrowRight} size={14} />
					</Button>
				</div>
			</div>
		{/if}
	</main>

	<footer class="sh-foot">
		<span class="sh-foot-note">{m.shared_made_with()}</span>
		<nav aria-label={m.landing_footer_legal_title()} class="sh-legal">
			<a href={legalHref('privasi', language === 'en' ? 'en' : 'id')}>{m.landing_footer_privacy()}</a>
			<a href={legalHref('ketentuan', language === 'en' ? 'en' : 'id')}>{m.landing_footer_terms()}</a>
		</nav>
	</footer>
</div>

<style>
	.sh-root {
		display: flex;
		min-height: 100dvh;
		flex-direction: column;
		background: var(--nv-bg);
		color: var(--nv-text);
	}

	.sh-head {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		height: 56px;
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding-inline: 20px;
		border-bottom: 1px solid var(--nv-border);
		background: color-mix(in oklab, var(--nv-bg) 92%, transparent);
		backdrop-filter: blur(12px);
	}

	.sh-brand {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--nv-text);
		text-decoration: none;
	}

	.sh-brand-name {
		font-size: var(--nv-text-body);
		font-weight: 600;
	}

	.sh-head-actions {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.sh-main {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		padding: 40px 16px 56px;
	}

	.sh-thread {
		display: flex;
		width: 100%;
		max-width: 720px;
		flex-direction: column;
		gap: 28px;
	}

	.sh-meta-bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 10px;
		padding-bottom: 16px;
		border-bottom: 1px solid var(--nv-border);
	}

	.sh-chat-title {
		font-size: var(--nv-text-body);
		font-weight: 600;
		color: var(--nv-text);
	}

	.sh-meta-detail {
		font-size: var(--nv-text-meta);
		color: var(--nv-text-3);
		font-variant-numeric: tabular-nums;
	}

	.sh-user {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 6px;
	}

	.sh-bubble {
		max-width: 82%;
		padding: 11px 15px;
		border-radius: 16px 16px 4px 16px;
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		color: var(--nv-text);
	}

	.sh-reply {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.sh-byline {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.sh-speaker {
		font-size: var(--nv-text-body);
		font-weight: 600;
		color: var(--nv-text);
	}

	.sh-clock {
		font-size: var(--nv-text-meta);
		color: var(--nv-text-3);
		font-variant-numeric: tabular-nums;
	}

	.sh-state {
		display: flex;
		width: 100%;
		max-width: 440px;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
		padding: 24px;
		border-radius: var(--nv-r-lg);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		box-shadow: var(--nv-specular);
	}

	.sh-state-icon {
		display: inline-flex;
		width: 40px;
		height: 40px;
		align-items: center;
		justify-content: center;
		border-radius: var(--nv-r-md);
		border: 1px solid var(--nv-border);
		background: var(--nv-rail);
		color: var(--nv-text-2);
	}

	.sh-state-title {
		margin: 0;
		font-size: var(--nv-text-title);
		font-weight: 600;
		color: var(--nv-text);
	}

	.sh-state-body {
		margin: 0;
		font-size: var(--nv-text-body);
		line-height: 1.5;
		color: var(--nv-text-2);
	}

	.sh-state-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding-top: 6px;
	}

	.sh-foot {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 14px 20px max(14px, env(safe-area-inset-bottom, 0px));
		border-top: 1px solid var(--nv-border);
		background: var(--nv-rail);
	}

	.sh-foot-note {
		font-size: var(--nv-text-meta);
		color: var(--nv-text-3);
	}

	.sh-legal {
		display: flex;
		align-items: center;
		gap: 16px;
		font-size: var(--nv-text-meta);
	}

	.sh-legal a {
		color: var(--nv-text-3);
		text-decoration: none;
	}

	@media (hover: hover) and (pointer: fine) {
		.sh-legal a:hover {
			color: var(--nv-text);
		}
	}
</style>
