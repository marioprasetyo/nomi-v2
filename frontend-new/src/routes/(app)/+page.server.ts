import { modelOptions } from '$lib/server/chat';
import { loadProjects } from '$lib/server/projects';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	event.depends('app:projects');
	await event.parent();
	const [{ list }, models] = await Promise.all([loadProjects(event), modelOptions(event)]);
	return { v4: true as const, projects: list?.projects ?? [], models };
};
