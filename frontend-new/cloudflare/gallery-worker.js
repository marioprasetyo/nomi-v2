// Thin Cloudflare Worker for the static design-system gallery (build-gallery/).
// Redirects root `/` to `/design-system` and serves every static asset from env.ASSETS.

export default {
	/**
	 * @param {Request} request
	 * @param {{ ASSETS: { fetch: (request: Request) => Promise<Response> } }} env
	 */
	async fetch(request, env) {
		const url = new URL(request.url);
		if (url.pathname === '/' || url.pathname === '') {
			return Response.redirect(new URL('/design-system', url), 302);
		}
		return env.ASSETS.fetch(request);
	},
};
