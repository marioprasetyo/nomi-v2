<script lang="ts">
	import { ArrowLeft, ChevronRight, MessageSquare } from '@lucide/svelte';
	import type { SessionSummary } from '$lib/adapters/api';
	import { getLocale } from '$lib/paraglide/runtime';
	import { clock as timeOf, dayKey, dayLabel } from '$lib/chat/dates';
	import { clock } from '$lib/clock';
	import Search from '$lib/ds/inputs/Search.svelte';
	import EmptyState from '$lib/ds/lists/EmptyState.svelte';
	import Tag from '$lib/ds/status/Tag.svelte';

	type Props = {
		title: string;
		sessions: SessionSummary[];
	};
	let { title, sessions }: Props = $props();

	const time = clock();
	const language = getLocale();
	let query = $state('');

	const today = $derived(dayKey(time.now, time.timeZone));

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return sessions;
		return sessions.filter((s) => {
			const hay = `${s.title ?? ''} ${s.external_ref_id ?? ''} ${s.last_message?.content ?? ''}`.toLowerCase();
			return hay.includes(q);
		});
	});

	function previewOf(session: SessionSummary): string {
		return (session.last_message?.content ?? '').replace(/^🧠\s*/, '').replace(/\s+/g, ' ').trim();
	}

	function timeLabel(session: SessionSummary): string {
		const at = session.last_message?.created_at ?? session.updated_at;
		return dayKey(at, time.timeZone) === today ? timeOf(at, time.timeZone) : dayLabel(at, language, time.now, time.timeZone);
	}
</script>

<div class="h-full overflow-y-auto">
	<div class="mx-auto flex w-full max-w-220 flex-col gap-6 px-4 pt-6 pb-12 sm:px-8">
		<div class="flex flex-col gap-3">
			<a
				href="/chats"
				class="inline-flex w-fit items-center gap-1.5 text-caption text-text-3 transition-colors hover:text-text"
			>
				<ArrowLeft size={14} />
				Back to chats
			</a>

			<header class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex flex-col gap-1">
					<div class="flex flex-wrap items-center gap-2">
						<h1 class="text-display font-medium tracking-display text-text">{title}</h1>
						<Tag kind="neutral" label="{sessions.length} {sessions.length === 1 ? 'sub-chat' : 'sub-chats'}" />
					</div>
					<p class="text-caption text-text-3">
						Visitor conversations grouped under this support key. Select a sub-chat to inspect the full thread.
					</p>
				</div>
			</header>
		</div>

		{#if sessions.length > 0}
			<Search placeholder="Search visitor sessions or messages" bind:value={query} />
		{/if}

		{#if sessions.length === 0}
			<EmptyState
				icon={MessageSquare}
				title="No visitor sub-chats yet"
				body="When visitors ask questions using this support key, each external session will appear here."
			/>
		{:else if filtered.length === 0}
			<EmptyState
				icon={MessageSquare}
				title="No matching sub-chats"
				body="Try a different visitor ID, name, or message keyword."
			/>
		{:else}
			<ul class="flex flex-col divide-y divide-border border-y border-border">
				{#each filtered as sub (sub.id)}
					{@const preview = previewOf(sub)}
					<li>
						<a
							href="/chat/{sub.id}?from=support"
							class="group flex items-center gap-3.5 py-3.5 transition-colors hover:bg-surface sm:px-2"
						>
							<span class="flex size-9 shrink-0 items-center justify-center rounded-sm border border-border bg-surface text-text-2">
								<MessageSquare size={16} />
							</span>
							<div class="flex min-w-0 flex-1 flex-col gap-0.5">
								<div class="flex items-center gap-2">
									<span class="truncate text-ui font-medium text-text">{sub.title?.trim() || sub.external_ref_id || 'Visitor'}</span>
									{#if sub.external_ref_id && sub.title && !sub.title.includes(sub.external_ref_id)}
										<span class="hidden truncate font-mono text-label text-text-3 sm:inline">{sub.external_ref_id}</span>
									{/if}
								</div>
								{#if preview}
									<p class="truncate text-caption text-text-3">{preview}</p>
								{/if}
							</div>
							<span class="shrink-0 font-mono text-label text-text-3">{timeLabel(sub)}</span>
							<ChevronRight size={15} class="shrink-0 text-text-3 transition-transform group-hover:translate-x-0.5 group-hover:text-text" />
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
