import type { ModelOptions, ProjectSummary } from '$lib/adapters/api';
import { modelOptions } from '$lib/server/chat';
import { loadProjects } from '$lib/server/projects';
import type { PageServerLoad } from './$types';

export type HomeStream = { projects: ProjectSummary[]; models: ModelOptions };

const EMPTY_STREAM: HomeStream = { projects: [], models: { groups: [], current: null } };

export const load: PageServerLoad = (event) => {
	event.depends('app:projects');
	const ready: Promise<HomeStream> = event.locals.accessToken
		? event
				.parent()
				.then(async () => {
					const [{ list }, models] = await Promise.all([loadProjects(event), modelOptions(event)]);
					return { projects: list?.projects ?? [], models };
				})
				.catch(() => EMPTY_STREAM)
		: Promise.resolve(EMPTY_STREAM);
	return { v4: true as const, ready };
};
