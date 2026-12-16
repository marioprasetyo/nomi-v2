import { computeAllLayouts, createEditor, createLinter, renderNodesToSVG, type Editor } from '@open-pencil/core';
import { parsePenFile } from '@open-pencil/pen';
import type { SceneGraph, SceneNode } from '@open-pencil/scene-graph';
import type { Rect } from './routing';
import type {
	FlowEdge,
	FlowEdgeKind,
	FlowEdgeSide,
	FlowFrameMeta,
	FlowFrameState,
	FlowMetadata,
	FlowPlatform,
	FlowSection,
	FlowTheme,
	FlowViewport,
	NomiPenDocument,
	NomiPenNode,
} from './types';

export interface ParsedFlowFrame {
	id: string;
	name: string;
	x: number;
	y: number;
	width: number;
	height: number;
	meta: FlowFrameMeta;
}

export interface ParsedFlowScene {
	doc: NomiPenDocument;
	graph: SceneGraph;
	editor: Editor;
	pageId: string;
	frames: ParsedFlowFrame[];
	sections: FlowSection[];
	edges: FlowEdge[];
	nodeBounds: Map<string, Rect>;
	frameByNodeId: Map<string, string>;
	lintCount: number;
	parseError: string | null;
}

export const NOMI_PEN_PALETTE = {
	dark: {
		bg: '#0E0E11',
		rail: '#141418',
		surface: '#1A1A1F',
		surface2: '#232329',
		border: '#2B2B33',
		borderStrong: '#3B3B45',
		text: '#F2F2F5',
		text2: '#A8A8B3',
		text3: '#73737E',
		accent: '#34D399',
		accentInk: '#06281C',
		accentSoft: '#133126',
		danger: '#F87171',
		dangerSoft: '#35191A',
		warn: '#FBBF24',
		info: '#60A5FA',
	},
	light: {
		bg: '#FAF9F6',
		rail: '#F3F2EE',
		surface: '#FFFFFF',
		surface2: '#ECEBE7',
		border: '#E4E3DE',
		borderStrong: '#CFCec7',
		text: '#1A1A1E',
		text2: '#55555E',
		text3: '#7B7B85',
		accent: '#0E9F6E',
		accentInk: '#F4FBF6',
		accentSoft: '#E3F6EE',
		danger: '#DC2626',
		dangerSoft: '#FEE2E2',
		warn: '#D97706',
		info: '#2563EB',
	},
} as const;

export function buildNomiVariables(theme: FlowTheme = 'dark') {
	const p = NOMI_PEN_PALETTE[theme];
	return {
		'nv-bg': { type: 'color', value: p.bg },
		'nv-rail': { type: 'color', value: p.rail },
		'nv-surface': { type: 'color', value: p.surface },
		'nv-surface-2': { type: 'color', value: p.surface2 },
		'nv-border': { type: 'color', value: p.border },
		'nv-border-strong': { type: 'color', value: p.borderStrong },
		'nv-text': { type: 'color', value: p.text },
		'nv-text-2': { type: 'color', value: p.text2 },
		'nv-text-3': { type: 'color', value: p.text3 },
		'nv-accent': { type: 'color', value: p.accent },
		'nv-accent-ink': { type: 'color', value: p.accentInk },
		'nv-accent-soft': { type: 'color', value: p.accentSoft },
		'nv-danger': { type: 'color', value: p.danger },
		'nv-danger-soft': { type: 'color', value: p.dangerSoft },
		'nv-warn': { type: 'color', value: p.warn },
		'nv-info': { type: 'color', value: p.info },
	};
}

function defaultFrameMeta(node: NomiPenNode): FlowFrameMeta {
	const width = typeof node.width === 'number' ? node.width : 393;
	const viewport: FlowViewport = width >= 1024 ? 'desktop' : width >= 700 ? 'tablet' : 'mobile';
	const lower = (node.name ?? '').toLowerCase();
	const state: FlowFrameState = lower.includes('empty')
		? 'empty'
		: lower.includes('loading')
			? 'loading'
			: lower.includes('error')
				? 'error'
				: viewport === 'mobile'
					? 'mobile'
					: 'populated';
	return {
		state,
		viewport,
		theme: lower.includes('light') ? 'light' : 'dark',
		platform: lower.includes('ios') || lower.includes('android') || lower.includes('native') ? 'native' : 'web',
	};
}

export function clonePenDocument(doc: NomiPenDocument): NomiPenDocument {
	return JSON.parse(JSON.stringify(doc)) as NomiPenDocument;
}

export function ensureFlowMetadata(doc: NomiPenDocument, storyId = 'FLOW-00', route = '/'): FlowMetadata {
	if (!doc.flow) {
		doc.flow = {
			storyId,
			route,
			sections: [],
			frames: {},
			edges: [],
		};
	}
	if (!Array.isArray(doc.flow.sections)) doc.flow.sections = [];
	if (!doc.flow.frames || typeof doc.flow.frames !== 'object') doc.flow.frames = {};
	if (!Array.isArray(doc.flow.edges)) doc.flow.edges = [];
	return doc.flow;
}

export function collectNodeIds(nodes: NomiPenNode[], out = new Set<string>()): Set<string> {
	for (const node of nodes) {
		if (node?.id) out.add(node.id);
		if (Array.isArray(node?.children)) collectNodeIds(node.children, out);
	}
	return out;
}

export function findPenNode(nodes: NomiPenNode[], targetId: string): NomiPenNode | null {
	for (const node of nodes) {
		if (node.id === targetId) return node;
		if (Array.isArray(node.children)) {
			const hit = findPenNode(node.children, targetId);
			if (hit) return hit;
		}
	}
	return null;
}

export function validateNomiPen(rawJson: string): string[] {
	const errors: string[] = [];
	let parsed: unknown;
	try {
		parsed = JSON.parse(rawJson);
	} catch (err) {
		errors.push(`Invalid JSON: ${err instanceof Error ? err.message : 'parse failed'}`);
		return errors;
	}
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
		errors.push('Root .pen document must be a JSON object');
		return errors;
	}
	const doc = parsed as NomiPenDocument;
	if (!Array.isArray(doc.children) || doc.children.length === 0) {
		errors.push('Document must include at least one top-level frame in children');
		return errors;
	}
	try {
		const graph = parsePenFile(rawJson);
		const pages = graph.getPages(false);
		const pageId = pages[0]?.id ?? graph.rootId;
		computeAllLayouts(graph, pageId);
	} catch (err) {
		errors.push(`OpenPencil parse error: ${err instanceof Error ? err.message : 'failed to parse'}`);
		return errors;
	}
	const topFrameIds = new Set(doc.children.map((c) => c.id));
	const allNodeIds = collectNodeIds(doc.children);
	if (doc.flow) {
		if (!Array.isArray(doc.flow.edges)) {
			errors.push('flow.edges must be an array');
		} else {
			for (const edge of doc.flow.edges) {
				if (!topFrameIds.has(edge.fromFrameId)) {
					errors.push(`Edge "${edge.id}" references missing fromFrameId "${edge.fromFrameId}"`);
				}
				if (!topFrameIds.has(edge.toFrameId)) {
					errors.push(`Edge "${edge.id}" references missing toFrameId "${edge.toFrameId}"`);
				}
				if (edge.fromNodeId && !allNodeIds.has(edge.fromNodeId)) {
					errors.push(`Edge "${edge.id}" references missing fromNodeId "${edge.fromNodeId}"`);
				}
				if (edge.toNodeId && !allNodeIds.has(edge.toNodeId)) {
					errors.push(`Edge "${edge.id}" references missing toNodeId "${edge.toNodeId}"`);
				}
			}
		}
		if (Array.isArray(doc.flow.sections)) {
			for (const section of doc.flow.sections) {
				for (const frameId of section.frameIds) {
					if (!topFrameIds.has(frameId)) {
						errors.push(`Section "${section.id}" references missing frameId "${frameId}"`);
					}
				}
			}
		}
	}
	return errors;
}

export function applyThemeToPenDocument(doc: NomiPenDocument, theme: FlowTheme): NomiPenDocument {
	const next = clonePenDocument(doc);
	const merged = { ...(next.variables ?? {}), ...buildNomiVariables(theme) };
	next.variables = merged as NomiPenDocument['variables'];
	return next;
}

export function parseNomiPen(rawJson: string, theme: FlowTheme = 'dark'): ParsedFlowScene {
	try {
		const rawDoc = JSON.parse(rawJson) as NomiPenDocument;
		const themedDoc = applyThemeToPenDocument(rawDoc, theme);
		const graph = parsePenFile(JSON.stringify(themedDoc));
		const pages = graph.getPages(false);
		const pageId = pages[0]?.id ?? graph.rootId;
		computeAllLayouts(graph, pageId);
		const editor = createEditor({ graph });

		const nodeBounds = new Map<string, Rect>();
		const frameByNodeId = new Map<string, string>();
		const topNodes = graph.getChildren(pageId);
		const frames: ParsedFlowFrame[] = [];

		for (const top of topNodes) {
			const penTop = rawDoc.children.find((c) => c.id === top.id);
			const b = graph.getAbsoluteBounds(top.id);
			nodeBounds.set(top.id, b);
			frameByNodeId.set(top.id, top.id);
			for (const entry of graph.flattenTree(top.id)) {
				const eb = graph.getAbsoluteBounds(entry.node.id);
				nodeBounds.set(entry.node.id, eb);
				frameByNodeId.set(entry.node.id, top.id);
			}
			const meta = rawDoc.flow?.frames?.[top.id] ?? (penTop ? defaultFrameMeta(penTop) : defaultFrameMeta({ id: top.id, type: 'frame', name: top.name, width: b.width, height: b.height }));
			frames.push({
				id: top.id,
				name: top.name || top.id,
				x: b.x,
				y: b.y,
				width: b.width,
				height: b.height,
				meta,
			});
		}

		const sections: FlowSection[] =
			rawDoc.flow?.sections && rawDoc.flow.sections.length > 0
				? rawDoc.flow.sections
				: [{ id: 'sec-main', title: rawDoc.flow?.storyId ?? 'Main flow', frameIds: frames.map((f) => f.id) }];

		const edges: FlowEdge[] = rawDoc.flow?.edges ?? [];

		let lintCount = 0;
		try {
			const linter = createLinter({ preset: 'recommended' });
			lintCount = linter.lintGraph(graph).messages.length;
		} catch {
			lintCount = 0;
		}

		return {
			doc: rawDoc,
			graph,
			editor,
			pageId,
			frames,
			sections,
			edges,
			nodeBounds,
			frameByNodeId,
			lintCount,
			parseError: null,
		};
	} catch (err) {
		const fallback: NomiPenDocument = { version: '2.6', variables: buildNomiVariables(theme) as NomiPenDocument['variables'], children: [] };
		const graph = parsePenFile(JSON.stringify(fallback));
		const pageId = graph.getPages(false)[0]?.id ?? graph.rootId;
		return {
			doc: fallback,
			graph,
			editor: createEditor({ graph }),
			pageId,
			frames: [],
			sections: [],
			edges: [],
			nodeBounds: new Map(),
			frameByNodeId: new Map(),
			lintCount: 0,
			parseError: err instanceof Error ? err.message : 'Unable to parse .pen file',
		};
	}
}

export function moveFrame(doc: NomiPenDocument, frameId: string, x: number, y: number): NomiPenDocument {
	const next = clonePenDocument(doc);
	const frame = next.children.find((c) => c.id === frameId);
	if (frame) {
		frame.x = Math.round(x);
		frame.y = Math.round(y);
	}
	return next;
}

export function resizeFrame(doc: NomiPenDocument, frameId: string, width: number, height: number): NomiPenDocument {
	const next = clonePenDocument(doc);
	const frame = next.children.find((c) => c.id === frameId);
	if (frame) {
		frame.width = Math.max(240, Math.round(width));
		frame.height = Math.max(200, Math.round(height));
	}
	return next;
}

export function applyViewportPreview(
	doc: NomiPenDocument,
	targetWidth: number,
	targetHeight: number,
	viewport: FlowViewport,
): NomiPenDocument {
	const next = clonePenDocument(doc);
	if (next.children.length === 0) return next;
	const origXs = [...new Set(next.children.map((f) => Math.round(f.x ?? 0)))].sort((a, b) => a - b);
	const origYs = [...new Set(next.children.map((f) => Math.round(f.y ?? 0)))].sort((a, b) => a - b);
	const gapX = viewport === 'desktop' ? 140 : 110;
	const gapY = viewport === 'desktop' ? 140 : 120;
	const radius = viewport === 'mobile' ? 36 : 14;
	const pad = viewport === 'mobile' ? [48, 20, 24, 20] : [28, 36, 32, 36];

	for (const frame of next.children) {
		const col = Math.max(0, origXs.indexOf(Math.round(frame.x ?? 0)));
		const row = Math.max(0, origYs.indexOf(Math.round(frame.y ?? 0)));
		frame.x = col * (targetWidth + gapX);
		frame.y = row * (targetHeight + gapY);
		frame.width = targetWidth;
		frame.height = targetHeight;
		frame.cornerRadius = radius;
		frame.padding = pad;
		if (next.flow?.frames?.[frame.id]) {
			next.flow.frames[frame.id] = { ...next.flow.frames[frame.id], viewport };
		}
	}
	return next;
}

export type InsertElementKind = 'text' | 'button' | 'input' | 'card' | 'badge';

export function addElementNode(
	doc: NomiPenDocument,
	frameId: string,
	kind: InsertElementKind,
): { doc: NomiPenDocument; nodeId: string } {
	const next = clonePenDocument(doc);
	const frame = next.children.find((c) => c.id === frameId);
	const nodeId = `${kind}-${Date.now().toString(36)}`;
	if (!frame) return { doc: next, nodeId };
	if (!Array.isArray(frame.children)) frame.children = [];

	if (kind === 'text') {
		frame.children.push({
			id: nodeId,
			type: 'text',
			name: 'Text block',
			content: 'New copy block',
			fontSize: 14,
			fontWeight: '400',
			fontFamily: 'Geist',
			fill: '$nv-text-2',
		});
	} else if (kind === 'button') {
		frame.children.push({
			id: nodeId,
			type: 'frame',
			name: 'Button',
			width: 'fill_container',
			height: 44,
			fill: '$nv-accent',
			cornerRadius: 8,
			layout: 'horizontal',
			padding: [12, 16, 12, 16],
			children: [
				{
					id: `${nodeId}-lbl`,
					type: 'text',
					name: 'Button label',
					content: 'Lanjutkan',
					fontSize: 14,
					fontWeight: '600',
					fontFamily: 'Geist',
					fill: '$nv-accent-ink',
				},
			],
		});
	} else if (kind === 'input') {
		frame.children.push({
			id: nodeId,
			type: 'frame',
			name: 'Input field',
			width: 'fill_container',
			height: 44,
			fill: '$nv-bg',
			stroke: { fill: '$nv-border-strong', thickness: 1 },
			cornerRadius: 8,
			layout: 'horizontal',
			padding: [12, 14, 12, 14],
			children: [
				{
					id: `${nodeId}-ph`,
					type: 'text',
					name: 'Placeholder',
					content: 'cth. budi@warungkopi.id',
					fontSize: 14,
					fontWeight: '400',
					fontFamily: 'Geist',
					fill: '$nv-text-3',
				},
			],
		});
	} else if (kind === 'card') {
		frame.children.push({
			id: nodeId,
			type: 'frame',
			name: 'Surface card',
			width: 'fill_container',
			height: 112,
			fill: '$nv-surface',
			stroke: { fill: '$nv-border', thickness: 1 },
			cornerRadius: 12,
			layout: 'vertical',
			gap: 6,
			padding: [14, 16, 14, 16],
			children: [
				{
					id: `${nodeId}-title`,
					type: 'text',
					name: 'Card title',
					content: 'Warung Kopi Bu Siti',
					fontSize: 14,
					fontWeight: '600',
					fontFamily: 'Geist',
					fill: '$nv-text',
				},
				{
					id: `${nodeId}-sub`,
					type: 'text',
					name: 'Card meta',
					content: 'Rp 249.000 · 26 Jul 2026',
					fontSize: 12,
					fontWeight: '400',
					fontFamily: 'Geist Mono',
					fill: '$nv-text-3',
				},
			],
		});
	} else {
		frame.children.push({
			id: nodeId,
			type: 'frame',
			name: 'Status badge',
			width: 120,
			height: 24,
			fill: '$nv-accent-soft',
			cornerRadius: 999,
			layout: 'horizontal',
			padding: [4, 10, 4, 10],
			children: [
				{
					id: `${nodeId}-txt`,
					type: 'text',
					name: 'Badge text',
					content: 'Ready',
					fontSize: 11,
					fontWeight: '600',
					fontFamily: 'Geist Mono',
					fill: '$nv-accent',
				},
			],
		});
	}
	return { doc: next, nodeId };
}

export function exportSceneToSVG(scene: ParsedFlowScene, frameId?: string): string | null {
	const ids = frameId ? [frameId] : scene.frames.map((f) => f.id);
	if (ids.length === 0) return null;
	return renderNodesToSVG(scene.graph, scene.pageId, ids, { xmlDeclaration: true });
}

export function importRawPenIntoStory(
	rawJson: string,
	storyId: string,
	route: string,
): { doc: NomiPenDocument | null; errors: string[] } {
	const errors = validateNomiPen(rawJson);
	if (errors.length > 0) return { doc: null, errors };
	const parsed = JSON.parse(rawJson) as NomiPenDocument;
	const flow = ensureFlowMetadata(parsed, storyId, route);
	flow.storyId = storyId;
	flow.route = route;
	if (flow.sections.length === 0) {
		flow.sections = [{ id: `${storyId.toLowerCase()}-imported`, title: storyId, frameIds: parsed.children.map((c) => c.id) }];
	}
	for (const frame of parsed.children) {
		if (!flow.frames[frame.id]) {
			flow.frames[frame.id] = defaultFrameMeta(frame);
		}
	}
	return { doc: parsed, errors: [] };
}

export function updateNodeProps(
	doc: NomiPenDocument,
	nodeId: string,
	patch: Partial<Pick<NomiPenNode, 'name' | 'x' | 'y' | 'width' | 'height' | 'fill' | 'stroke' | 'cornerRadius' | 'content' | 'fontSize' | 'opacity'>>,
): NomiPenDocument {
	const next = clonePenDocument(doc);
	const target = findPenNode(next.children, nodeId);
	if (!target) return next;
	Object.assign(target, patch);
	return next;
}

export function updateFrameMeta(doc: NomiPenDocument, frameId: string, patch: Partial<FlowFrameMeta>): NomiPenDocument {
	const next = clonePenDocument(doc);
	const flow = ensureFlowMetadata(next);
	const penNode = next.children.find((c) => c.id === frameId);
	const existing = flow.frames[frameId] ?? (penNode ? defaultFrameMeta(penNode) : { state: 'populated', viewport: 'mobile', theme: 'dark', platform: 'web' });
	flow.frames[frameId] = { ...existing, ...patch };
	return next;
}

export function addFrame(
	doc: NomiPenDocument,
	options: {
		id?: string;
		name: string;
		x: number;
		y: number;
		width: number;
		height: number;
		state: FlowFrameState;
		viewport: FlowViewport;
		platform: FlowPlatform;
		theme: FlowTheme;
		liveRoute?: string;
		sectionId?: string;
	},
): { doc: NomiPenDocument; frameId: string } {
	const next = clonePenDocument(doc);
	const flow = ensureFlowMetadata(next);
	const frameId = options.id ?? `frame-${Date.now().toString(36)}`;
	const frame: NomiPenNode = {
		id: frameId,
		type: 'frame',
		name: options.name,
		x: Math.round(options.x),
		y: Math.round(options.y),
		width: options.width,
		height: options.height,
		fill: '$nv-surface',
		stroke: { fill: '$nv-border-strong', thickness: 1 },
		cornerRadius: options.viewport === 'mobile' ? 36 : 14,
		layout: 'vertical',
		gap: 16,
		padding: options.viewport === 'mobile' ? [48, 20, 24, 20] : [24, 28, 28, 28],
		children: [
			{
				id: `${frameId}-title`,
				type: 'text',
				name: 'Heading',
				content: options.name,
				fontSize: options.viewport === 'mobile' ? 20 : 24,
				fontWeight: '600',
				fontFamily: 'Geist',
				fill: '$nv-text',
			},
			{
				id: `${frameId}-body`,
				type: 'text',
				name: 'Body copy',
				content: 'Describe the screen state and next user action here.',
				fontSize: 14,
				fontWeight: '400',
				fontFamily: 'Geist',
				fill: '$nv-text-2',
			},
			{
				id: `${frameId}-cta`,
				type: 'frame',
				name: 'Primary CTA',
				width: 'fill_container',
				height: 44,
				fill: '$nv-accent',
				cornerRadius: 8,
				layout: 'horizontal',
				padding: [12, 16, 12, 16],
				children: [
					{
						id: `${frameId}-cta-label`,
						type: 'text',
						name: 'CTA Label',
						content: 'Continue',
						fontSize: 14,
						fontWeight: '600',
						fontFamily: 'Geist',
						fill: '$nv-accent-ink',
					},
				],
			},
		],
	};
	next.children.push(frame);
	flow.frames[frameId] = {
		state: options.state,
		viewport: options.viewport,
		platform: options.platform,
		theme: options.theme,
		liveRoute: options.liveRoute,
	};
	const targetSection =
		(options.sectionId ? flow.sections.find((s) => s.id === options.sectionId) : null) ?? flow.sections[0];
	if (targetSection) {
		targetSection.frameIds.push(frameId);
	} else {
		flow.sections.push({ id: 'sec-main', title: flow.storyId, frameIds: [frameId] });
	}
	return { doc: next, frameId };
}

export function addTextNode(
	doc: NomiPenDocument,
	frameId: string,
	content = 'New label',
): { doc: NomiPenDocument; nodeId: string } {
	const next = clonePenDocument(doc);
	const frame = next.children.find((c) => c.id === frameId);
	const nodeId = `txt-${Date.now().toString(36)}`;
	if (frame) {
		if (!Array.isArray(frame.children)) frame.children = [];
		frame.children.push({
			id: nodeId,
			type: 'text',
			name: content,
			content,
			fontSize: 14,
			fontWeight: '500',
			fontFamily: 'Geist',
			fill: '$nv-text',
		});
	}
	return { doc: next, nodeId };
}

function removeNodeRecursive(nodes: NomiPenNode[], nodeId: string): NomiPenNode[] {
	return nodes
		.filter((n) => n.id !== nodeId)
		.map((n) => (Array.isArray(n.children) ? { ...n, children: removeNodeRecursive(n.children, nodeId) } : n));
}

export function deleteNodeOrFrame(doc: NomiPenDocument, nodeId: string): NomiPenDocument {
	const next = clonePenDocument(doc);
	next.children = removeNodeRecursive(next.children, nodeId);
	if (next.flow) {
		delete next.flow.frames[nodeId];
		next.flow.edges = next.flow.edges.filter(
			(e) => e.fromFrameId !== nodeId && e.toFrameId !== nodeId && e.fromNodeId !== nodeId && e.toNodeId !== nodeId,
		);
		next.flow.sections = next.flow.sections.map((s) => ({
			...s,
			frameIds: s.frameIds.filter((id) => id !== nodeId),
		}));
	}
	return next;
}

export function addEdge(
	doc: NomiPenDocument,
	input: Omit<FlowEdge, 'id'> & { id?: string },
): { doc: NomiPenDocument; edgeId: string } {
	const next = clonePenDocument(doc);
	const flow = ensureFlowMetadata(next);
	const edgeId = input.id ?? `edge-${Date.now().toString(36)}`;
	flow.edges.push({ ...input, id: edgeId });
	return { doc: next, edgeId };
}

export function updateEdge(
	doc: NomiPenDocument,
	edgeId: string,
	patch: Partial<Pick<FlowEdge, 'label' | 'kind' | 'fromSide' | 'toSide' | 'fromNodeId' | 'toNodeId'>>,
): NomiPenDocument {
	const next = clonePenDocument(doc);
	if (!next.flow) return next;
	const edge = next.flow.edges.find((e) => e.id === edgeId);
	if (edge) Object.assign(edge, patch);
	return next;
}

export function deleteEdge(doc: NomiPenDocument, edgeId: string): NomiPenDocument {
	const next = clonePenDocument(doc);
	if (!next.flow) return next;
	next.flow.edges = next.flow.edges.filter((e) => e.id !== edgeId);
	return next;
}

export function getSceneBounds(frames: ParsedFlowFrame[]): Rect {
	if (frames.length === 0) return { x: 0, y: 0, width: 1200, height: 800 };
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const f of frames) {
		minX = Math.min(minX, f.x);
		minY = Math.min(minY, f.y);
		maxX = Math.max(maxX, f.x + f.width);
		maxY = Math.max(maxY, f.y + f.height);
	}
	return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

export function listFrameNodes(graph: SceneGraph, frameId: string): { node: SceneNode; depth: number }[] {
	if (!graph.getNode(frameId)) return [];
	return graph.flattenTree(frameId);
}

export function routeToLivePath(route: string): string {
	const cleaned = route.replace(/\/\([^)]+\)/g, '');
	return cleaned === '' ? '/' : cleaned;
}

export function createStarterPenForStory(story: {
	id: string;
	slug: string;
	title: string;
	domain: string;
	routes: string[];
	previewUrl?: string | null;
	userStory?: string;
	happyPath?: string[];
	states?: { name: string; behaviour: string }[];
}): NomiPenDocument {
	const route = story.routes[0] ?? '/';
	const liveRoute = routeToLivePath(route);
	const steps = story.happyPath && story.happyPath.length > 0
		? story.happyPath.slice(0, 3)
		: [
				`Open ${route} with real Indonesian builder context`,
				'Complete the primary action and review feedback',
				'Confirm the updated state or recover cleanly',
			];
	const errorText =
		story.states?.find((s) => s.name.toLowerCase() === 'error')?.behaviour ??
		'Koneksi terputus. Periksa internet kamu, lalu coba lagi.';
	const emptyText =
		story.states?.find((s) => s.name.toLowerCase() === 'empty')?.behaviour ??
		'Belum ada data. Mulai langkah pertamamu di sini.';

	const frameW = 393;
	const frameH = 740;
	const gapX = 110;
	const slugBase = story.id.toLowerCase();

	const makePhoneFrame = (
		id: string,
		name: string,
		x: number,
		y: number,
		eyebrow: string,
		heading: string,
		body: string,
		ctaLabel: string,
		tone: 'default' | 'error' | 'empty' = 'default',
	): NomiPenNode => ({
		id,
		type: 'frame',
		name,
		x,
		y,
		width: frameW,
		height: frameH,
		fill: '$nv-bg',
		stroke: { fill: '$nv-border-strong', thickness: 1 },
		cornerRadius: 36,
		layout: 'vertical',
		gap: 16,
		padding: [48, 20, 24, 20],
		children: [
			{
				id: `${id}-bar`,
				type: 'frame',
				name: 'Top bar',
				width: 'fill_container',
				height: 36,
				fill: '$nv-rail',
				stroke: { fill: '$nv-border', thickness: 1 },
				cornerRadius: 10,
				layout: 'horizontal',
				padding: [8, 12, 8, 12],
				children: [
					{
						id: `${id}-eyebrow`,
						type: 'text',
						name: 'Route label',
						content: `${story.id} · ${eyebrow}`,
						fontSize: 11,
						fontWeight: '600',
						fontFamily: 'Geist Mono',
						fill: '$nv-text-3',
					},
				],
			},
			{
				id: `${id}-heading`,
				type: 'text',
				name: 'Screen heading',
				content: heading,
				fontSize: 20,
				fontWeight: '600',
				fontFamily: 'Geist',
				fill: '$nv-text',
			},
			{
				id: `${id}-card`,
				type: 'frame',
				name: 'Main surface card',
				width: 'fill_container',
				height: 360,
				fill: tone === 'error' ? '$nv-danger-soft' : '$nv-surface',
				stroke: { fill: tone === 'error' ? '$nv-danger' : '$nv-border-strong', thickness: 1 },
				cornerRadius: 14,
				layout: 'vertical',
				gap: 12,
				padding: [18, 18, 18, 18],
				children: [
					{
						id: `${id}-badge`,
						type: 'frame',
						name: 'State badge',
						width: 132,
						height: 24,
						fill: tone === 'error' ? '$nv-danger' : '$nv-accent-soft',
						cornerRadius: 999,
						layout: 'horizontal',
						padding: [4, 10, 4, 10],
						children: [
							{
								id: `${id}-badge-txt`,
								type: 'text',
								name: 'State label',
								content: tone === 'error' ? 'Error recovery' : tone === 'empty' ? 'Empty state' : route,
								fontSize: 11,
								fontWeight: '600',
								fontFamily: 'Geist Mono',
								fill: tone === 'error' ? '$nv-accent-ink' : '$nv-accent',
							},
						],
					},
					{
						id: `${id}-body`,
						type: 'text',
						name: 'State description',
						content: body.slice(0, 180),
						fontSize: 14,
						fontWeight: '400',
						fontFamily: 'Geist',
						fill: '$nv-text-2',
					},
					{
						id: `${id}-sample`,
						type: 'frame',
						name: 'Indonesian fixture row',
						width: 'fill_container',
						height: 76,
						fill: '$nv-surface-2',
						stroke: { fill: '$nv-border', thickness: 1 },
						cornerRadius: 10,
						layout: 'vertical',
						gap: 4,
						padding: [12, 14, 12, 14],
						children: [
							{
								id: `${id}-sample-title`,
								type: 'text',
								name: 'Fixture title',
								content: 'Warung Kopi Bu Siti',
								fontSize: 13,
								fontWeight: '600',
								fontFamily: 'Geist',
								fill: '$nv-text',
							},
							{
								id: `${id}-sample-meta`,
								type: 'text',
								name: 'Fixture meta',
								content: 'Rp 249.000 · 26 Jul 2026 · Budi Santoso',
								fontSize: 11,
								fontWeight: '400',
								fontFamily: 'Geist Mono',
								fill: '$nv-text-3',
							},
						],
					},
				],
			},
			{
				id: `${id}-cta`,
				type: 'frame',
				name: 'Primary CTA',
				width: 'fill_container',
				height: 44,
				fill: '$nv-accent',
				cornerRadius: 8,
				layout: 'horizontal',
				padding: [12, 16, 12, 16],
				children: [
					{
						id: `${id}-cta-label`,
						type: 'text',
						name: 'Primary CTA label',
						content: ctaLabel,
						fontSize: 14,
						fontWeight: '600',
						fontFamily: 'Geist',
						fill: '$nv-accent-ink',
					},
				],
			},
		],
	});

	const f1 = `${slugBase}-step-1`;
	const f2 = `${slugBase}-step-2`;
	const f3 = `${slugBase}-step-3`;
	const fErr = `${slugBase}-error`;
	const fEmpty = `${slugBase}-empty`;

	const frames: NomiPenNode[] = [
		makePhoneFrame(f1, `${story.id} / 1 · Entry`, 0, 0, 'Entry', story.title, steps[0] ?? story.title, 'Continue', 'default'),
		makePhoneFrame(
			f2,
			`${story.id} / 2 · Active`,
			frameW + gapX,
			0,
			'In progress',
			'Active step',
			steps[1] ?? 'Complete the action with clear progress and honest status.',
			'Confirm',
			'default',
		),
		makePhoneFrame(
			f3,
			`${story.id} / 3 · Complete`,
			(frameW + gapX) * 2,
			0,
			'Populated',
			'Done state',
			steps[2] ?? 'Result confirmed and ready for the next action.',
			'Open result',
			'default',
		),
		makePhoneFrame(
			fEmpty,
			`${story.id} / Empty`,
			0,
			frameH + 120,
			'Empty',
			'First-time empty state',
			emptyText,
			'Start now',
			'empty',
		),
		makePhoneFrame(
			fErr,
			`${story.id} / Error`,
			frameW + gapX,
			frameH + 120,
			'Error',
			'Recoverable error',
			errorText,
			'Try again',
			'error',
		),
	];

	const edges: FlowEdge[] = [
		{
			id: `${slugBase}-e1`,
			fromFrameId: f1,
			fromNodeId: `${f1}-cta`,
			toFrameId: f2,
			fromSide: 'right',
			toSide: 'left',
			label: 'Continue',
			kind: 'happy',
		},
		{
			id: `${slugBase}-e2`,
			fromFrameId: f2,
			fromNodeId: `${f2}-cta`,
			toFrameId: f3,
			fromSide: 'right',
			toSide: 'left',
			label: 'Confirm',
			kind: 'happy',
		},
		{
			id: `${slugBase}-e3`,
			fromFrameId: f2,
			toFrameId: fErr,
			fromSide: 'bottom',
			toSide: 'top',
			label: 'Request fails',
			kind: 'error',
		},
		{
			id: `${slugBase}-e4`,
			fromFrameId: fErr,
			toFrameId: f2,
			fromSide: 'left',
			toSide: 'bottom',
			label: 'Retry',
			kind: 'branch',
		},
		{
			id: `${slugBase}-e5`,
			fromFrameId: fEmpty,
			toFrameId: f1,
			fromSide: 'top',
			toSide: 'bottom',
			label: 'First action',
			kind: 'branch',
		},
	];

	const frameMeta: Record<string, FlowFrameMeta> = {
		[f1]: { state: 'populated', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
		[f2]: { state: 'loading', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
		[f3]: { state: 'populated', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
		[fEmpty]: { state: 'empty', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
		[fErr]: { state: 'error', viewport: 'mobile', theme: 'dark', platform: 'web', liveRoute },
	};

	return {
		version: '2.6',
		variables: buildNomiVariables('dark') as NomiPenDocument['variables'],
		children: frames,
		flow: {
			storyId: story.id,
			route,
			sections: [
				{ id: `${slugBase}-happy`, title: story.title, description: story.userStory, frameIds: [f1, f2, f3] },
				{ id: `${slugBase}-states`, title: 'Empty & error recovery', frameIds: [fEmpty, fErr] },
			],
			frames: frameMeta,
			edges,
		},
	};
}
