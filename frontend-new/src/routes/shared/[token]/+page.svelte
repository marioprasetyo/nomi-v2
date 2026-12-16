<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowRight, FileText, Link2Off, Lock, LockKeyhole, LogIn } from '@lucide/svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { crewIdOf } from '$lib/adapters/chat';
	import { clock } from '$lib/chat/dates';
	import Mascot from '$lib/ds/agents/Mascot.svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import { phoneView } from '$lib/phone.svelte';
	import { legalHref } from '$lib/legal/links';
	import '$lib/ui/tokens.css';
	import Badge from '$lib/ui/primitives/Badge.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';
	import PublicShell from '$lib/ui/shells/PublicShell.svelte';

	let { data } = $props();
	const phoneGuess = () => Boolean((data as { phone?: boolean }).phone);
	const phone = phoneView(phoneGuess());

	const language = getLocale();
	let timeZone = $state<string | undefined>();
	let theme = $state<'dark' | 'light'>('light');

	onMount(() => {
		timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (browser) {
			theme =
				document.documentElement.dataset.theme === 'dark' ||
				window.matchMedia('(prefers-color-scheme: dark)').matches
					? 'dark'
					: 'light';
		}
	});

	const signIn = $derived(`/sign-in?redirect_to=${encodeURIComponent(page.url.pathname)}`);
	const daysLeft = (iso: string) => Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000));
</script>

<svelte:head>
	<title>{data.state === 'open' ? (data.chat.title ?? m.shared_untitled()) : m.shared_gone_title()} · {m.app_name()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="sh-theme h-dvh overflow-y-auto" style="height: var(--viewport-height, 100dvh)" data-nv-root data-theme={theme}>
	<PublicShell homeHref="/" homeLabel="Nomi" navLabel="Shared chat navigation" nav={[]}>
		{#snippet trailing()}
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
		{/snippet}

		<div class="sh-main">
			{#if data.state === 'open'}
				{@const chat = data.chat}
				<div class="sh-thread">
					<div class="sh-meta-bar">
						<Badge tone="neutral">{m.shared_read_only()}</Badge>
						{#if chat.title}
							<h1 class="sh-chat-title">{chat.title}</h1>
						{/if}
						<span class="sh-meta-detail">
							{[
								chat.expiresAt ? m.shared_expires({ days: String(daysLeft(chat.expiresAt)) }) : m.shared_no_expiry(),
								chat.masked ? m.shared_masked() : '',
								chat.files ? m.files_meta_private() : '',
							]
								.filter(Boolean)
								.join(' · ')}
						</span>
					</div>

					{#each chat.messages as message, index (index)}
						{@const asked =
							message.sender === 'assistant' && chat.messages[index - 1]?.sender === 'user'
								? chat.messages[index - 1]
								: null}
						{#if message.sender === 'user'}
							<div class="sh-user">
								{#if message.files.length}
									<ul class="sh-files" aria-label={m.files_sent_files()}>
										{#each message.files as file, fidx (`${file.name}-${fidx}`)}
											<li class="sh-file-chip">
												<span class="sh-file-ic" aria-hidden="true">
													<Icon icon={FileText} size={14} />
												</span>
												<span class="sh-file-copy">
													<span class="sh-file-name">{file.name}</span>
													<span class="sh-file-meta">
														<Icon icon={Lock} size={12} />
														<span>{m.files_private({ type: file.type })}</span>
													</span>
												</span>
											</li>
										{/each}
									</ul>
								{/if}
								{#if message.html.trim()}
									<div class="sh-bubble">
										<div class="sh-prose sh-prose-bubble">{@html message.html}</div>
									</div>
								{/if}
							</div>
						{:else}
							<article class="sh-reply" aria-label={message.by ?? 'Nomi'}>
								<div class="sh-byline">
									<Mascot agent={crewIdOf(message.by)} size={20} live />
									<span class="sh-speaker">{message.by ?? 'Nomi'}</span>
									<span class="sh-clock">{clock(message.at, timeZone)}</span>
								</div>
								<div class="sh-prose">{@html message.html}</div>
								{#if asked?.files.length && chat.sharedBy}
									<p class="sh-lock-note">
										<span class="sh-lock-ic" aria-hidden="true"><Icon icon={Lock} size={13} /></span>
										<span>
											{phone.current
												? m.files_shared_note_phone({ name: chat.sharedBy })
												: m.files_shared_note({ name: chat.sharedBy })}
										</span>
									</p>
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
					<h1 class="sh-state-title">
						{data.state === 'signin' ? m.shared_signin_title() : m.shared_gone_title()}
					</h1>
					<p class="sh-state-body">
						{data.state === 'signin' ? m.shared_signin_body() : m.shared_gone_body()}
					</p>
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
		</div>

		{#snippet footer()}
			<div class="sh-foot-row">
				<span class="sh-foot-note">{m.shared_made_with()}</span>
				<nav aria-label={m.landing_footer_legal_title()} class="sh-legal">
					<a href={legalHref('privasi', language === 'en' ? 'en' : 'id')}>{m.landing_footer_privacy()}</a>
					<a href={legalHref('ketentuan', language === 'en' ? 'en' : 'id')}>{m.landing_footer_terms()}</a>
				</nav>
			</div>
		{/snippet}
	</PublicShell>
</div>

<style>
	.sh-theme {
		min-height: 100svh;
		background: var(--nv-bg);
		color: var(--nv-text);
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
		padding: 28px var(--ps-gutter, 20px) 56px;
	}

	.sh-thread {
		display: flex;
		width: 100%;
		max-width: 680px;
		flex-direction: column;
		gap: 26px;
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
		margin: 0;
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
		gap: 8px;
	}

	.sh-files {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
		max-width: 100%;
	}

	.sh-file-chip {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		max-width: min(280px, 100%);
		padding: 8px 12px;
		border-radius: var(--nv-r-md);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
	}

	.sh-file-ic {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		flex-shrink: 0;
		border-radius: var(--nv-r-sm);
		background: var(--nv-surface-2);
		color: var(--nv-text-2);
	}

	.sh-file-copy {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 2px;
	}

	.sh-file-name {
		font-size: 13px;
		font-weight: 500;
		color: var(--nv-text);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.sh-file-meta {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-family: var(--nv-font-mono);
		font-size: 11px;
		color: var(--nv-text-3);
	}

	.sh-bubble {
		max-width: min(84%, 560px);
		padding: 11px 15px;
		border-radius: 16px 16px 4px 16px;
		border: 1px solid var(--nv-border);
		background: var(--nv-surface-2);
		color: var(--nv-text);
	}

	.sh-reply {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
	}

	.sh-byline {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.sh-speaker {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--nv-text);
	}

	.sh-clock {
		margin-inline-start: auto;
		font-size: 11.5px;
		color: var(--nv-text-3);
		font-variant-numeric: tabular-nums;
	}

	.sh-prose {
		min-width: 0;
		font-size: 15px;
		line-height: 1.65;
		color: var(--nv-text);
		overflow-wrap: anywhere;
	}

	.sh-prose-bubble {
		font-size: 14.5px;
		line-height: 1.5;
	}

	.sh-prose :global(p) {
		margin: 0 0 10px;
	}

	.sh-prose :global(p:last-child) {
		margin-bottom: 0;
	}

	.sh-prose :global(ul),
	.sh-prose :global(ol) {
		margin: 0 0 12px;
		padding-inline-start: 20px;
	}

	.sh-prose :global(li) {
		margin: 4px 0;
	}

	.sh-prose :global(a) {
		color: var(--nv-accent-text);
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.sh-prose :global(code) {
		padding: 1px 5px;
		border-radius: 5px;
		background: var(--nv-surface-2);
		font-family: var(--nv-font-mono);
		font-size: 0.88em;
	}

	.sh-prose :global(pre) {
		margin: 10px 0;
		padding: 12px 14px;
		border-radius: var(--nv-r-md);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		overflow-x: auto;
		font-family: var(--nv-font-mono);
		font-size: 13px;
		line-height: 1.5;
	}

	.sh-prose :global(pre code) {
		padding: 0;
		background: transparent;
	}

	.sh-prose :global(table) {
		display: block;
		max-width: 100%;
		overflow-x: auto;
		border-collapse: collapse;
		margin: 10px 0;
		font-size: 13.5px;
	}

	.sh-prose :global(th),
	.sh-prose :global(td) {
		padding: 7px 10px;
		border-bottom: 1px solid var(--nv-border);
		text-align: left;
	}

	.sh-prose :global(blockquote) {
		margin: 10px 0;
		padding: 2px 0 2px 12px;
		border-inline-start: 2px solid var(--nv-border-strong);
		color: var(--nv-text-2);
	}

	.sh-lock-note {
		margin: 2px 0 0;
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font-size: 12.5px;
		color: var(--nv-text-3);
	}

	.sh-lock-ic {
		display: inline-flex;
		flex-shrink: 0;
	}

	.sh-state {
		container-type: inline-size;
		display: flex;
		width: 100%;
		max-width: 440px;
		margin-top: 32px;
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
		width: 100%;
	}

	.sh-foot-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 16px;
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

	@container (max-width: 440px) {
		.sh-state-actions {
			display: grid;
			grid-auto-flow: column;
			grid-auto-columns: minmax(0, 1fr);
		}

		.sh-state-actions :global(.nv-btn) {
			width: 100%;
			min-height: 44px;
		}
	}
</style>
