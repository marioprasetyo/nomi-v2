<script lang="ts">
	import CodeBlock from '$lib/ds/chat/CodeBlock.svelte';
	import { detectFallbackLanguage, splitCodeSegments, tokenizeCode } from './codeHighlight';

	type Props = {
		text: string;
		phone?: boolean;
		compact?: boolean;
		fallbackAsCode?: boolean;
	};

	let { text, phone = false, compact = false, fallbackAsCode = false }: Props = $props();

	const segments = $derived(splitCodeSegments(text));
	const hasFence = $derived(segments.some((segment) => segment.kind === 'code'));
	const fallbackLang = $derived(detectFallbackLanguage(text));
</script>

<div class="hr-stack" data-compact={compact ? 'true' : undefined}>
	{#if fallbackAsCode && !hasFence && text.trim()}
		<div class="hr-bubble">
			<CodeBlock
				code={text.trim()}
				language={fallbackLang}
				tokens={tokenizeCode(text.trim(), fallbackLang)}
			/>
		</div>
	{:else}
		{#each segments as segment, index (index)}
			{#if segment.kind === 'code'}
				<div class="hr-bubble">
					<CodeBlock
						code={segment.code}
						language={segment.language}
						file={segment.file}
						tokens={tokenizeCode(segment.code, segment.language)}
					/>
				</div>
			{:else}
				<p class="hr-text" data-phone={phone ? 'true' : undefined} data-compact={compact ? 'true' : undefined}>
					{segment.text}
				</p>
			{/if}
		{/each}
	{/if}
</div>

<style>
	.hr-stack {
		display: flex;
		width: 100%;
		min-width: 0;
		flex-direction: column;
		gap: 12px;
	}

	.hr-stack[data-compact='true'] {
		gap: 8px;
	}

	.hr-bubble {
		width: 100%;
		min-width: 0;
	}

	.hr-text {
		margin: 0;
		font-size: var(--nm-size-body);
		line-height: 1.6;
		color: var(--nm-text-2);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.hr-text[data-phone='true'] {
		font-size: var(--nm-size-phone);
		line-height: 1.55;
		color: var(--nm-text);
	}

	.hr-text[data-compact='true'] {
		font-size: var(--nm-size-caption);
		line-height: 1.5;
	}
</style>
