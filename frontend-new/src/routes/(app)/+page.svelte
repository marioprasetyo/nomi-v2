<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import type { Theme } from '$lib/theme';
	import { getThemeContext } from '$lib/ds/chrome/themeContext';
	import HomeView from '../redesign/views/HomeView.svelte';
	import ChatWorkspaceShell from './ChatWorkspaceShell.svelte';
	import { MemberStore, type MemberData } from './memberStore.svelte';
	import type { HomeStream } from './+page.server';
	import type { ThemeMode } from '../redesign/store.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const themeCtx = getThemeContext();

	const resolve = (theme: Theme): ThemeMode =>
		theme === 'light' || theme === 'dark' ? theme : browser && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

	let streamed = $state<HomeStream>({ projects: [], models: { groups: [], current: null } });
	let drawerOpen = $state(false);

	const member = (from: typeof data, extra: HomeStream): MemberData => ({
		person: from.person,
		usage: from.usage ? { plan: from.usage.card.plan, used: from.usage.card.used, ...from.usage.meter } : null,
		theme: resolve(themeCtx?.theme ?? from.theme),
		workspaces: from.workspaces,
		projectsWorkspace: from.projectsWorkspace,
		recents: from.recents,
		projects: extra.projects,
		models: extra.models,
		crew: from.crew.rows,
		chat: from.chat,
	});

	const store = new MemberStore(untrack(() => member(data, streamed)));
	const baseToggle = store.toggleTheme.bind(store);
	store.toggleTheme = () => {
		const next: ThemeMode = store.theme === 'dark' ? 'light' : 'dark';
		if (themeCtx) {
			store.theme = next;
			void themeCtx.changeTheme(next);
		} else {
			baseToggle();
		}
	};

	$effect(() => {
		if (themeCtx) store.theme = resolve(themeCtx.theme);
	});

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

<ChatWorkspaceShell
	theme={data.theme}
	personName={data.person.name}
	recents={data.recents}
	unread={data.unread}
	usage={data.usage}
	crew={data.crew.rows}
	streaming={store.streaming}
	crewScope="active"
	bind:searchOpen={store.searchOpen}
	bind:drawerOpen
	onNewChat={() => store.focusComposer()}
>
	<HomeView {store} crew={data.crew.rows} unread={data.unread} onOpenDrawer={() => (drawerOpen = true)} />
</ChatWorkspaceShell>
