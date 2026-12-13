<script lang="ts">
	import { ArrowLeft } from '@lucide/svelte';
	import { m } from '$lib/paraglide/messages';
	import { chatHeader } from '$lib/chat/header.svelte';
	import ChatView from '$lib/chat/ChatView.svelte';
	import SupportSubChatsView from './SupportSubChatsView.svelte';

	// A chat (Flow / Chat): the thread and composer, shared with a project's workspace. The tab
	// follows a rename as it happens.
	let { data } = $props();

	const header = chatHeader();
	const title = $derived(header.shown(data.chat.id, 'title', data.chat.title));
</script>

<svelte:head><title>{title} · {m.app_name()}</title></svelte:head>

{#if data.chat.chatType === 'support_parent'}
	<SupportSubChatsView {title} sessions={data.subSessions ?? []} />
{:else if data.chat.parentSessionId}
	<div class="flex h-full min-h-0 flex-col">
		<div class="flex shrink-0 items-center gap-2 border-b border-border bg-bg px-4 py-2">
			<a
				href="/chat/{data.chat.parentSessionId}"
				class="inline-flex items-center gap-1.5 text-caption text-text-2 transition-colors hover:text-text"
			>
				<ArrowLeft size={14} />
				{data.chat.parentTitle ?? 'Back to support chats'}
			</a>
		</div>
		<div class="min-h-0 flex-1">
			<ChatView {data} />
		</div>
	</div>
{:else}
	<ChatView {data} />
{/if}
