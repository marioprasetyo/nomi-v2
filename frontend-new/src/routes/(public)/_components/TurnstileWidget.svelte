<script lang="ts">
	import { onMount } from 'svelte';

	type TurnstileApi = {
		render: (
			container: HTMLElement,
			options: {
				sitekey: string;
				theme?: 'light' | 'dark' | 'auto';
				callback?: (token: string) => void;
				'expired-callback'?: () => void;
				'error-callback'?: () => void;
			},
		) => string;
		reset: (widgetId?: string) => void;
		remove: (widgetId?: string) => void;
	};

	type Props = {
		siteKey: string;
		theme?: 'light' | 'dark' | 'auto';
		token?: string;
		resetKey?: number;
	};

	let { siteKey, theme = 'auto', token = $bindable(''), resetKey = 0 }: Props = $props();

	let container: HTMLDivElement | undefined = $state();
	let widgetId: string | undefined = $state();
	let lastReset = 0;

	const api = () => (window as Window & { turnstile?: TurnstileApi }).turnstile;

	$effect(() => {
		if (resetKey > lastReset) {
			lastReset = resetKey;
			token = '';
			if (widgetId) api()?.reset(widgetId);
		}
	});

	onMount(() => {
		if (!siteKey) return;
		let cancelled = false;
		let attempts = 0;
		const mountWidget = () => {
			if (cancelled || !container) return;
			const turnstile = api();
			if (!turnstile) {
				if (attempts < 40) {
					attempts += 1;
					setTimeout(mountWidget, 250);
				}
				return;
			}
			widgetId = turnstile.render(container, {
				sitekey: siteKey,
				theme,
				callback: (value) => {
					token = value;
				},
				'expired-callback': () => {
					token = '';
				},
				'error-callback': () => {
					token = '';
				},
			});
		};
		mountWidget();
		return () => {
			cancelled = true;
			if (widgetId) api()?.remove(widgetId);
		};
	});
</script>

{#if siteKey}
	<div class="ts-box" bind:this={container}></div>
{/if}

<style>
	.ts-box {
		min-height: 65px;
	}
</style>
