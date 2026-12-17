declare module 'virtual:nomi-flows' {
	import type { FlowCatalog } from '$lib/flows/types';
	const catalog: FlowCatalog;
	export default catalog;
}

declare module 'virtual:nomi-flow-captures' {
	export const storyCaptureLoaders: Record<string, () => Promise<{ default: Record<string, string> }>>;
}
