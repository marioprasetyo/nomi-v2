import { type Domains, LANDING_ROUTE } from '$lib/domains';
import { absoluteUrl } from './seo';

const APP_PAGES = ['/register', '/sign-in'];
const LANDING_PAGES = ['/', '/manifesto', '/legal'];

type Host = 'landing' | 'app' | 'both';

function hostOf(url: URL, domains: Domains): Host {
	if (!domains.landing || !domains.app) return 'both';
	return url.hostname === domains.landing ? 'landing' : 'app';
}

function pagesFor(host: Host): string[] {
	if (host === 'landing') return LANDING_PAGES;
	if (host === 'app') return APP_PAGES;
	return [LANDING_ROUTE, ...LANDING_PAGES.filter((path) => path !== '/'), ...APP_PAGES];
}

export function robotsTxt(url: URL, domains: Domains): string {
	const host = hostOf(url, domains);
	const rules =
		host === 'landing'
			? ['Allow: /']
			: [...pagesFor(host).map((path) => `Allow: ${path}`), 'Allow: /_app/', 'Allow: /og-image.png', 'Disallow: /'];
	return ['User-agent: *', ...rules, '', `Sitemap: ${absoluteUrl(url.origin, '/sitemap.xml')}`, ''].join('\n');
}

export function sitemapXml(url: URL, domains: Domains): string {
	const entries = pagesFor(hostOf(url, domains)).map((path) => `\t<url><loc>${absoluteUrl(url.origin, path)}</loc></url>`);
	return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...entries, '</urlset>', ''].join('\n');
}
