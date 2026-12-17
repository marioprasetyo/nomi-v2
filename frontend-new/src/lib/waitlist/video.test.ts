import { describe, expect, it } from 'vitest';
import { launchVideoFromEnv, parseLaunchVideo } from './video';

describe('parseLaunchVideo', () => {
	it('parses an R2 MP4 URL with optional WebM, poster, duration, and captions', () => {
		const video = parseLaunchVideo({
			url: 'https://media.nomi.build/waitlist/launch-2027.mp4',
			webmUrl: 'https://media.nomi.build/waitlist/launch-2027.webm',
			posterUrl: 'https://media.nomi.build/waitlist/launch-2027-poster.webp',
			duration: '1:30',
			captionIdUrl: 'https://media.nomi.build/waitlist/launch-2027-id.vtt',
			captionEnUrl: 'https://media.nomi.build/waitlist/launch-2027-en.vtt',
		});

		expect(video).toEqual({
			kind: 'file',
			src: 'https://media.nomi.build/waitlist/launch-2027.mp4',
			mime: 'video/mp4',
			webmSrc: 'https://media.nomi.build/waitlist/launch-2027.webm',
			poster: 'https://media.nomi.build/waitlist/launch-2027-poster.webp',
			duration: '1:30',
			captions: [
				{ lang: 'id', label: 'Bahasa Indonesia', src: 'https://media.nomi.build/waitlist/launch-2027-id.vtt' },
				{ lang: 'en', label: 'English', src: 'https://media.nomi.build/waitlist/launch-2027-en.vtt' },
			],
			watchUrl: 'https://media.nomi.build/waitlist/launch-2027.mp4',
		});
	});

	it('accepts root-relative and localhost video files for local testing', () => {
		expect(parseLaunchVideo({ url: '/waitlist/launch.mp4', posterUrl: '/waitlist/poster.webp' })).toEqual({
			kind: 'file',
			src: '/waitlist/launch.mp4',
			mime: 'video/mp4',
			poster: '/waitlist/poster.webp',
			captions: [],
			watchUrl: '/waitlist/launch.mp4',
		});

		expect(parseLaunchVideo({ url: 'http://127.0.0.1:4180/waitlist/launch.webm' })).toEqual({
			kind: 'file',
			src: 'http://127.0.0.1:4180/waitlist/launch.webm',
			mime: 'video/webm',
			captions: [],
			watchUrl: 'http://127.0.0.1:4180/waitlist/launch.webm',
		});
	});

	it('converts YouTube watch, short, and youtu.be URLs into privacy-enhanced embeds', () => {
		for (const url of [
			'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
			'https://youtu.be/dQw4w9WgXcQ',
			'https://www.youtube.com/shorts/dQw4w9WgXcQ',
			'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
		]) {
			expect(parseLaunchVideo({ url, duration: '2:05' })).toEqual({
				kind: 'youtube',
				id: 'dQw4w9WgXcQ',
				embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&modestbranding=1',
				watchUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
				duration: '2:05',
			});
		}
	});

	it('parses Cloudflare Stream and Vimeo URLs into iframe embeds', () => {
		expect(parseLaunchVideo({ url: 'https://customer-abc123.cloudflarestream.com/deadbeef12345678/iframe' })).toEqual({
			kind: 'iframe',
			embedUrl: 'https://customer-abc123.cloudflarestream.com/deadbeef12345678/iframe?autoplay=true',
			watchUrl: 'https://customer-abc123.cloudflarestream.com/deadbeef12345678/iframe',
		});

		expect(parseLaunchVideo({ url: 'https://vimeo.com/123456789' })).toEqual({
			kind: 'iframe',
			embedUrl: 'https://player.vimeo.com/video/123456789?autoplay=1&dnt=1',
			watchUrl: 'https://vimeo.com/123456789',
		});
	});

	it('rejects empty, non-HTTPS remote, protocol-relative, and untrusted URLs', () => {
		expect(parseLaunchVideo({ url: '' })).toBeNull();
		expect(parseLaunchVideo({ url: 'javascript:alert(1)' })).toBeNull();
		expect(parseLaunchVideo({ url: '//evil.example/launch.mp4' })).toBeNull();
		expect(parseLaunchVideo({ url: 'http://media.nomi.build/launch.mp4' })).toBeNull();
		expect(parseLaunchVideo({ url: 'https://example.com/not-a-video' })).toBeNull();
		expect(parseLaunchVideo({ url: 'https://media.nomi.build/launch.mov' })).toBeNull();
	});

	it('ignores unsafe optional poster, webm, caption, and overly long duration values', () => {
		const video = parseLaunchVideo({
			url: 'https://media.nomi.build/waitlist/launch.mp4',
			webmUrl: 'javascript:alert(1)',
			posterUrl: 'http://insecure.example/poster.webp',
			duration: 'not-a-valid-duration-string-at-all',
			captionIdUrl: '//evil.example/id.vtt',
		});

		expect(video).toEqual({
			kind: 'file',
			src: 'https://media.nomi.build/waitlist/launch.mp4',
			mime: 'video/mp4',
			captions: [],
			watchUrl: 'https://media.nomi.build/waitlist/launch.mp4',
		});
	});
});

describe('launchVideoFromEnv', () => {
	it('hides the stage when neither URL nor stage flag is set', () => {
		expect(launchVideoFromEnv({})).toEqual({ video: null, showStage: false });
	});

	it('enables the empty staging stage when PUBLIC_WAITLIST_VIDEO_STAGE=1 is set without a URL', () => {
		expect(launchVideoFromEnv({ PUBLIC_WAITLIST_VIDEO_STAGE: '1' })).toEqual({ video: null, showStage: true });
	});

	it('shows the playable video stage whenever PUBLIC_WAITLIST_VIDEO_URL is valid', () => {
		const resolved = launchVideoFromEnv({
			PUBLIC_WAITLIST_VIDEO_URL: 'https://media.nomi.build/waitlist/launch.mp4',
			PUBLIC_WAITLIST_VIDEO_DURATION: '1:45',
		});
		expect(resolved.showStage).toBe(true);
		expect(resolved.video?.kind).toBe('file');
		expect(resolved.video?.duration).toBe('1:45');
	});
});
