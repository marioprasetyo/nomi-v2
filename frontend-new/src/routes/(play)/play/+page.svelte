<script lang="ts">
	import { untrack } from 'svelte';
	import { m } from '$lib/paraglide/messages';
	import AppShellV4 from '../../redesign/components/AppShellV4.svelte';
	import BuildWorkspaceView from '../../redesign/views/BuildWorkspaceView.svelte';
	import HomeView from '../../redesign/views/HomeView.svelte';
	import '../../redesign/redesign.css';
	import { PlayStore } from './playStore.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const store = new PlayStore(
		untrack(() => data),
		untrack(() => data.theme),
	);

	$effect(() => {
		const next = data;
		untrack(() => store.sync(next));
	});

	$effect(() => {
		const sessionId = data.build?.sessionId;
		if (!sessionId) return;
		return untrack(() => store.follow(sessionId));
	});
</script>

<svelte:head>
	<title>{m.play_title()}</title>
	<meta name="description" content={m.play_description()} />
	<meta property="og:title" content={m.play_title()} />
	<meta property="og:description" content={m.play_description()} />
</svelte:head>

<div data-nv-root data-theme={store.theme}>
	<AppShellV4 {store}>
		{#if store.mode === 'app' && store.apps.length > 0}
			<BuildWorkspaceView {store} />
		{:else}
			<HomeView {store} />
		{/if}
	</AppShellV4>
</div>
