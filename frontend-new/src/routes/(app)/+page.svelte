<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import type { Theme } from '$lib/theme';
	import '$lib/ui/tokens.css';
	import HomeShell from './HomeShell.svelte';
	import HomeMain from './HomeMain.svelte';
	import { MemberStore, type MemberData, type ThemeMode } from './memberStore.svelte';
	import type { HomeStream } from './+page.server';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const resolve = (theme: Theme): ThemeMode =>
		theme === 'light' || theme === 'dark' ? theme : browser && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

	let streamed = $state<HomeStream>({ projects: [], models: { groups: [], current: null }, showcase: { items: [], failed: false } });
	let streamLoading = $state(true);

	const member = (from: typeof data, extra: HomeStream, loading: boolean): MemberData => ({
		person: from.person,
		usage: from.usage ? { plan: from.usage.card.plan, used: from.usage.card.used, ...from.usage.meter } : null,
		theme: resolve(from.theme),
		unread: from.unread,
		workspaces: from.workspaces,
		projectsWorkspace: from.projectsWorkspace,
		threads: from.threads,
		projects: extra.projects,
		models: extra.models,
		showcase: extra.showcase,
		crew: from.crew.rows,
		chat: from.chat,
		streamLoading: loading,
	});

	const store = new MemberStore(untrack(() => member(data, streamed, streamLoading)));
	if (untrack(() => page.state.search)) store.searchOpen = true;

	$effect(() => {
		let cancelled = false;
		streamLoading = true;
		void data.ready.then((resolved) => {
			if (!cancelled) {
				streamed = resolved;
				streamLoading = false;
			}
		});
		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		const next = member(data, streamed, streamLoading);
		untrack(() => store.sync(next));
	});

	$effect(() => {
		if (page.state.search) untrack(() => (store.searchOpen = true));
	});
</script>

<svelte:head><title>{m.app_name()}</title></svelte:head>

<div class="home-v4" data-nv-root data-theme={store.theme}>
	<HomeShell {store}>
		<HomeMain {store} />
	</HomeShell>
</div>

<style>
	.home-v4 {
		min-height: 100svh;
	}
</style>
