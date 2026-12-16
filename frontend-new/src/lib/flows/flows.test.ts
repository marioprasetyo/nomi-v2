import { describe, expect, it } from 'vitest';
import {
	addEdge,
	addElementNode,
	addFrame,
	addTextNode,
	applyViewportPreview,
	createStarterPenForStory,
	deleteEdge,
	deleteNodeOrFrame,
	exportSceneToSVG,
	importRawPenIntoStory,
	moveFrame,
	parseNomiPen,
	resizeFrame,
	routeToLivePath,
	updateEdge,
	updateFrameMeta,
	updateNodeProps,
	validateNomiPen,
} from './document';
import { anchorPoint, buildRoundedPolylinePath, inferBestSides, routeFlowEdge } from './routing';

describe('nomi flows .pen document model', () => {
	it('creates a valid starter .pen with frames and connected flow arrows', () => {
		const doc = createStarterPenForStory({
			id: 'AUTH-02',
			slug: 'register-and-verify',
			title: 'Create an account and verify my email',
			domain: 'AUTH',
			routes: ['/(auth)/register', '/(auth)/verify'],
		});
		const json = JSON.stringify(doc);
		expect(validateNomiPen(json)).toEqual([]);

		const scene = parseNomiPen(json, 'dark');
		expect(scene.parseError).toBeNull();
		expect(scene.frames.length).toBe(5);
		expect(scene.edges.length).toBe(5);
		expect(scene.sections.length).toBe(2);
	});

	it('rejects malformed JSON and dangling arrow references', () => {
		expect(validateNomiPen('{bad').length).toBeGreaterThan(0);

		const doc = createStarterPenForStory({
			id: 'CHAT-01',
			slug: 'send-and-watch',
			title: 'Send a message',
			domain: 'CHAT',
			routes: ['/(app)/chat/[id]'],
		});
		doc.flow!.edges.push({
			id: 'broken',
			fromFrameId: 'missing-frame',
			toFrameId: doc.children[0].id,
			fromSide: 'right',
			toSide: 'left',
			label: 'Broken',
			kind: 'error',
		});
		const issues = validateNomiPen(JSON.stringify(doc));
		expect(issues.some((m) => m.includes('missing-frame'))).toBe(true);
	});

	it('mutates frames, nodes, and edges cleanly without mutating the source', () => {
		const base = createStarterPenForStory({
			id: 'HOME-01',
			slug: 'home-composer',
			title: 'Start from one calm composer',
			domain: 'HOME',
			routes: ['/(app)'],
		});
		const firstId = base.children[0].id;
		const moved = moveFrame(base, firstId, 240, 120);
		expect(base.children[0].x).toBe(0);
		expect(moved.children[0].x).toBe(240);
		expect(moved.children[0].y).toBe(120);

		const renamed = updateNodeProps(moved, `${firstId}-heading`, { content: 'Updated heading' });
		const parsed = parseNomiPen(JSON.stringify(renamed));
		expect(parsed.graph.getNode(`${firstId}-heading`)?.text).toBe('Updated heading');

		const withMeta = updateFrameMeta(renamed, firstId, { state: 'loading', liveRoute: '/(app)' });
		expect(withMeta.flow?.frames[firstId]?.state).toBe('loading');

		const { doc: withFrame, frameId } = addFrame(withMeta, {
			name: 'Extra mobile state',
			x: 1600,
			y: 0,
			width: 393,
			height: 740,
			state: 'mobile',
			viewport: 'mobile',
			platform: 'web',
			theme: 'dark',
		});
		expect(withFrame.children.some((c) => c.id === frameId)).toBe(true);

		const { doc: withText, nodeId } = addTextNode(withFrame, frameId, 'Helper note');
		expect(validateNomiPen(JSON.stringify(withText))).toEqual([]);
		expect(nodeId).toBeTruthy();

		const { doc: withEdge, edgeId } = addEdge(withText, {
			fromFrameId: firstId,
			toFrameId: frameId,
			fromSide: 'right',
			toSide: 'left',
			label: 'Open sheet',
			kind: 'branch',
		});
		const editedEdge = updateEdge(withEdge, edgeId, { label: 'Tap CTA', kind: 'happy' });
		expect(editedEdge.flow?.edges.find((e) => e.id === edgeId)?.label).toBe('Tap CTA');

		const withoutEdge = deleteEdge(editedEdge, edgeId);
		expect(withoutEdge.flow?.edges.some((e) => e.id === edgeId)).toBe(false);

		const pruned = deleteNodeOrFrame(withEdge, frameId);
		expect(pruned.children.some((c) => c.id === frameId)).toBe(false);
		expect(pruned.flow?.edges.some((e) => e.toFrameId === frameId)).toBe(false);
	});

	it('maps SvelteKit grouped routes to live paths cleanly', () => {
		expect(routeToLivePath('/(auth)/register')).toBe('/register');
		expect(routeToLivePath('/(app)')).toBe('/');
		expect(routeToLivePath('/(app)/projects')).toBe('/projects');
	});

	it('resizes frames, inserts UI elements, reflows viewports, exports SVG, and imports external .pen files', () => {
		const base = createStarterPenForStory({
			id: 'AUTH-02',
			slug: 'register-and-verify',
			title: 'Create an account and verify my email',
			domain: 'AUTH',
			routes: ['/(auth)/register'],
		});
		const fId = base.children[0].id;
		const resized = resizeFrame(base, fId, 1280, 800);
		expect(resized.children[0].width).toBe(1280);
		expect(resized.children[0].height).toBe(800);

		const withBtn = addElementNode(resized, fId, 'button');
		const withInput = addElementNode(withBtn.doc, fId, 'input');
		const withCard = addElementNode(withInput.doc, fId, 'card');
		const withBadge = addElementNode(withCard.doc, fId, 'badge');
		expect(validateNomiPen(JSON.stringify(withBadge.doc))).toEqual([]);

		const desktopPreview = applyViewportPreview(withBadge.doc, 1280, 800, 'desktop');
		expect(desktopPreview.children[0].width).toBe(1280);
		expect(desktopPreview.children[0].cornerRadius).toBe(14);
		expect(desktopPreview.children[1].x).toBe(1280 + 140);

		const scene = parseNomiPen(JSON.stringify(desktopPreview), 'dark');
		const svg = exportSceneToSVG(scene, fId);
		expect(svg).toContain('<svg');

		const externalRaw = JSON.stringify({
			version: '2.6',
			children: [{ id: 'ext-1', type: 'frame', name: 'Imported screen', x: 0, y: 0, width: 393, height: 852, children: [] }],
		});
		const imported = importRawPenIntoStory(externalRaw, 'AUTH-02', '/(auth)/register');
		expect(imported.errors).toEqual([]);
		expect(imported.doc?.flow?.storyId).toBe('AUTH-02');
		expect(imported.doc?.flow?.frames['ext-1']).toBeDefined();
	});
});

describe('orthogonal flow arrow router', () => {
	it('routes right-to-left and bottom-to-top edges with rounded corners', () => {
		const a = { x: 0, y: 0, width: 393, height: 740 };
		const b = { x: 503, y: 0, width: 393, height: 740 };
		expect(inferBestSides(a, b)).toEqual({ fromSide: 'right', toSide: 'left' });
		expect(anchorPoint(a, 'right')).toEqual({ x: 393, y: 370 });

		const routed = routeFlowEdge(
			{
				id: 'e1',
				fromFrameId: 'a',
				toFrameId: 'b',
				fromSide: 'right',
				toSide: 'left',
				label: 'Next',
				kind: 'happy',
			},
			a,
			b,
		);
		expect(routed.path.startsWith('M ')).toBe(true);
		expect(routed.end).toEqual({ x: 503, y: 370 });
		expect(routed.arrowAngle).toBeCloseTo(0, 1);

		const curved = buildRoundedPolylinePath([
			{ x: 0, y: 0 },
			{ x: 100, y: 0 },
			{ x: 100, y: 100 },
		]);
		expect(curved).toContain('Q ');
	});
});
