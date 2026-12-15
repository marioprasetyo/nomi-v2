<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import type { Theme } from '$lib/theme';
	import AppShellV4 from '../redesign/components/AppShellV4.svelte';
	import HomeView from '../redesign/views/HomeView.svelte';
	import '../redesign/redesign.css';
	import { MemberStore, type MemberData } from './memberStore.svelte';
	import type { HomeStream } from './+page.server';
	import type { ThemeMode } from '../redesign/store.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const resolve = (theme: Theme): ThemeMode =>
		theme === 'light' || theme === 'dark' ? theme : browser && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

	let streamed = $state<HomeStream>({ projects: [], models: { groups: [], current: null } });

	const member = (from: typeof data, extra: HomeStream): MemberData => ({
		person: from.person,
		usage: from.usage ? { plan: from.usage.card.plan, used: from.usage.card.used, ...from.usage.meter } : null,
		theme: resolve(from.theme),
		workspaces: from.workspaces,
		projectsWorkspace: from.projectsWorkspace,
		recents: from.recents,
		projects: extra.projects,
		models: extra.models,
		crew: from.crew.rows,
		chat: from.chat,
	});

	const store = new MemberStore(untrack(() => member(data, streamed)));

	$effect(() => {
		let cancelled = false;
		void data.ready.then((resolved) => {
			if (!cancelled) streamed = resolved;
		});
		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		const next = member(data, streamed);
		untrack(() => store.sync(next));
	});

	$effect(() => {
		if (page.state.search) untrack(() => (store.searchOpen = true));
	});
</script>

<svelte:head><title>{m.app_name()}</title></svelte:head>

<div class="home-v4" data-nv-root data-theme={store.theme}>
	<AppShellV4 {store}>
		<HomeView {store} />
	</AppShellV4>
</div>

<style>
	.home-v4 {
		min-height: 100svh;
	}
</style>
