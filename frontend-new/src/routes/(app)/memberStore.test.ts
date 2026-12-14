import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchHit } from '$lib/search';
import { MemberStore, type MemberData } from './memberStore.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(), invalidate: vi.fn() }));
vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/') } }));
vi.mock('$app/forms', () => ({ deserialize: vi.fn() }));

const data: MemberData = {
	person: { name: 'Budi Santoso', firstName: 'Budi' },
	usage: null,
	theme: 'light',
	workspaces: [],
	projectsWorkspace: null,
	recents: [],
	projects: [],
	models: { groups: [], current: null },
	crew: [],
	chat: { enterSends: true, startsWith: null },
};

const chat = (title: string): SearchHit => ({ kind: 'chat', id: title, title, snippet: null, session_id: title, updated_at: '2026-12-14T09:00:00Z' });

describe('MemberStore search', () => {
	const answers = new Map<string, (response: Response) => void>();

	beforeEach(() => {
		vi.useFakeTimers();
		answers.clear();
		vi.stubGlobal(
			'fetch',
			vi.fn((url: string) => new Promise<Response>((resolve) => answers.set(new URL(url, 'http://localhost').searchParams.get('q') ?? '', resolve))),
		);
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('lets go of an answer for what is no longer typed, and shows the one for what is', async () => {
		const store = new MemberStore(data);

		store.lookUp('Okt');
		await vi.advanceTimersByTimeAsync(250);
		store.lookUp('Oktober');
		answers.get('Okt')?.(Response.json({ results: [chat('Okt draft')] }));
		await vi.advanceTimersByTimeAsync(0);
		expect(store.found).toBeNull();
		expect(store.searching).toBe(true);

		await vi.advanceTimersByTimeAsync(250);
		answers.get('Oktober')?.(Response.json({ results: [chat('Budget belanja Oktober')] }));
		await vi.advanceTimersByTimeAsync(0);
		expect(store.searching).toBe(false);
		expect(store.found?.[0].rows.map((row) => row.title)).toEqual(['Budget belanja Oktober']);
	});

	it('says the search failed when the answer for what is typed fails', async () => {
		const store = new MemberStore(data);

		store.lookUp('Oktober');
		await vi.advanceTimersByTimeAsync(250);
		answers.get('Oktober')?.(new Response(null, { status: 502 }));
		await vi.advanceTimersByTimeAsync(0);
		expect(store.searchFailed).toBe(true);
		expect(store.found).toBeNull();
	});
});
