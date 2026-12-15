import adapterNode from '@sveltejs/adapter-node';
import adapterCloudflare from '@sveltejs/adapter-cloudflare';

const cloudflareTarget = process.env.DEPLOY_TARGET === 'cloudflare';

/** @type {import('@sveltejs/kit').Config} */
export default {
	compilerOptions: { runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true) },
	kit: {
		adapter: cloudflareTarget ? adapterCloudflare() : adapterNode(),
		// Nomi's own design system, used straight from the web app so the desk looks and behaves the same.
		alias: { $ds: '../frontend-new/src/lib/ds' },
	},
};
