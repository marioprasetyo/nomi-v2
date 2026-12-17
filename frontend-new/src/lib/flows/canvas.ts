import { colorToCSS } from '@open-pencil/scene-graph/color';
import type { Color, SceneGraph, SceneNode } from '@open-pencil/scene-graph';
import type { ParsedFlowScene } from './document';
import type { FlowTheme } from './types';

export interface FlowPaintOptions {
	panX: number;
	panY: number;
	zoom: number;
	theme: FlowTheme;
	selectedNodeId: string | null;
	hoveredNodeId: string | null;
}

export interface FlowHit {
	nodeId: string;
	frameId: string;
	name: string;
	isFrame: boolean;
}

function resolveFillCss(graph: SceneGraph, node: SceneNode): string | null {
	for (let i = 0; i < node.fills.length; i++) {
		const fill = node.fills[i];
		if (!fill || fill.visible === false || fill.type !== 'SOLID') continue;
		const boundVarId =
			node.boundVariables[`fills[${i}]`] ??
			node.boundVariables[`fills[${i}].color`] ??
			node.boundVariables['fill'];
		let color: Color = fill.color;
		if (boundVarId) {
			const resolved = graph.resolveColorVariable(boundVarId);
			if (resolved) color = resolved;
		}
		return colorToCSS({ ...color, a: color.a * (fill.opacity ?? 1) });
	}
	return null;
}

function resolveStrokeCss(graph: SceneGraph, node: SceneNode): { css: string; weight: number } | null {
	for (let i = 0; i < node.strokes.length; i++) {
		const stroke = node.strokes[i];
		if (!stroke || stroke.visible === false) continue;
		const boundVarId =
			node.boundVariables[`strokes[${i}]`] ??
			node.boundVariables[`strokes[${i}].color`] ??
			node.boundVariables['stroke'];
		let color: Color = stroke.color;
		if (boundVarId) {
			const resolved = graph.resolveColorVariable(boundVarId);
			if (resolved) color = resolved;
		}
		return {
			css: colorToCSS({ ...color, a: color.a * (stroke.opacity ?? 1) }),
			weight: stroke.weight || 1,
		};
	}
	return null;
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	const rad = Math.max(0, Math.min(r, w / 2, h / 2));
	ctx.beginPath();
	ctx.moveTo(x + rad, y);
	ctx.arcTo(x + w, y, x + w, y + h, rad);
	ctx.arcTo(x + w, y + h, x, y + h, rad);
	ctx.arcTo(x, y + h, x, y, rad);
	ctx.arcTo(x, y, x + w, y, rad);
	ctx.closePath();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
	if (!text) return [];
	const paragraphs = text.split('\n');
	const lines: string[] = [];
	for (const para of paragraphs) {
		const words = para.split(/\s+/).filter(Boolean);
		if (words.length === 0) {
			lines.push('');
			continue;
		}
		let current = words[0];
		for (let i = 1; i < words.length; i++) {
			const next = `${current} ${words[i]}`;
			if (maxWidth > 20 && ctx.measureText(next).width > maxWidth) {
				lines.push(current);
				current = words[i];
			} else {
				current = next;
			}
		}
		lines.push(current);
	}
	return lines;
}

function paintNode(
	ctx: CanvasRenderingContext2D,
	graph: SceneGraph,
	node: SceneNode,
	depth: number,
	theme: FlowTheme,
	maxRight: number,
) {
	if (node.visible === false || node.opacity <= 0) return;
	const b = graph.getAbsoluteBounds(node.id);
	const fill = resolveFillCss(graph, node);
	const stroke = resolveStrokeCss(graph, node);
	const radius = node.cornerRadius || 0;

	ctx.save();
	ctx.globalAlpha = node.opacity;

	if (node.type === 'TEXT') {
		const fontSize = node.fontSize || 14;
		const fontWeight = node.fontWeight || 400;
		const family = node.fontFamily?.toLowerCase().includes('mono')
			? '"Geist Mono Variable", "Geist Mono", ui-monospace, monospace'
			: '"Geist Variable", "Geist", ui-sans-serif, system-ui, sans-serif';
		ctx.font = `${fontWeight} ${fontSize}px ${family}`;
		ctx.fillStyle = fill ?? (theme === 'dark' ? '#F2F2F5' : '#1A1A1E');
		ctx.textBaseline = 'top';
		const availW = Math.max(8, maxRight - b.x);
		const maxW = b.width > 1 ? Math.min(b.width, availW) : availW;
		const lines = wrapTextLines(ctx, node.text || '', maxW);
		const lineH = Math.round(fontSize * 1.42);
		const totalH = Math.max(fontSize, (lines.length - 1) * lineH + fontSize);
		const boxW = b.width > 1 ? b.width : maxW;
		let drawX = b.x;
		if (node.textAlignHorizontal === 'CENTER') {
			ctx.textAlign = 'center';
			drawX = b.x + boxW / 2;
		} else if (node.textAlignHorizontal === 'RIGHT') {
			ctx.textAlign = 'right';
			drawX = b.x + boxW;
		} else {
			ctx.textAlign = 'left';
		}
		let startY = b.y;
		if (node.textAlignVertical === 'CENTER' && b.height > totalH) {
			startY = b.y + (b.height - totalH) / 2;
		} else if (node.textAlignVertical === 'BOTTOM' && b.height > totalH) {
			startY = b.y + (b.height - totalH);
		}
		for (let i = 0; i < lines.length; i++) {
			ctx.fillText(lines[i], drawX, startY + i * lineH);
		}
		ctx.restore();
		return;
	}

	if (node.type === 'ELLIPSE') {
		ctx.beginPath();
		ctx.ellipse(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, b.height / 2, 0, 0, Math.PI * 2);
		if (fill) {
			ctx.fillStyle = fill;
			ctx.fill();
		}
		if (stroke) {
			ctx.strokeStyle = stroke.css;
			ctx.lineWidth = stroke.weight;
			ctx.stroke();
		}
	} else {
		if (depth === 0) {
			ctx.save();
			ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.12)';
			ctx.shadowBlur = 28;
			ctx.shadowOffsetY = 10;
			roundedRectPath(ctx, b.x, b.y, b.width, b.height, radius);
			ctx.fillStyle = fill ?? (theme === 'dark' ? '#141418' : '#FFFFFF');
			ctx.fill();
			ctx.restore();
		}

		roundedRectPath(ctx, b.x, b.y, b.width, b.height, radius);
		if (fill) {
			ctx.fillStyle = fill;
			ctx.fill();
		}
		if (stroke) {
			ctx.strokeStyle = stroke.css;
			ctx.lineWidth = stroke.weight;
			ctx.stroke();
		}

		if (depth === 0 && radius >= 30) {
			const pillW = 84;
			const pillH = 22;
			roundedRectPath(ctx, b.x + (b.width - pillW) / 2, b.y + 12, pillW, pillH, 11);
			ctx.fillStyle = theme === 'dark' ? '#070709' : '#18181B';
			ctx.fill();
		}

		const shouldClip = depth <= 1 || node.clipsContent;
		if (shouldClip) {
			ctx.save();
			roundedRectPath(ctx, b.x, b.y, b.width, b.height, radius);
			ctx.clip();
		}

		const padRight = typeof node.paddingRight === 'number' ? node.paddingRight : depth === 0 ? 20 : 0;
		const childMaxRight = Math.min(maxRight, b.x + b.width - padRight);
		for (const child of graph.getChildren(node.id)) {
			paintNode(ctx, graph, child, depth + 1, theme, childMaxRight);
		}

		if (shouldClip) {
			ctx.restore();
		}
	}

	ctx.restore();
}

export function paintFlowScene(canvas: HTMLCanvasElement, scene: ParsedFlowScene, options: FlowPaintOptions) {
	const ctx = canvas.getContext('2d');
	if (!ctx) return;
	const rect = canvas.getBoundingClientRect();
	const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
	const width = Math.max(1, Math.round(rect.width * dpr));
	const height = Math.max(1, Math.round(rect.height * dpr));
	if (canvas.width !== width || canvas.height !== height) {
		canvas.width = width;
		canvas.height = height;
	}

	ctx.save();
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	ctx.clearRect(0, 0, rect.width, rect.height);

	ctx.translate(options.panX, options.panY);
	ctx.scale(options.zoom, options.zoom);

	for (const frame of scene.frames) {
		const topNode = scene.graph.getNode(frame.id);
		if (!topNode) continue;
		paintNode(ctx, scene.graph, topNode, 0, options.theme, frame.x + frame.width - 20);
	}

	const accent = options.theme === 'dark' ? '#34D399' : '#0E9F6E';

	if (options.hoveredNodeId && options.hoveredNodeId !== options.selectedNodeId) {
		const hb = scene.nodeBounds.get(options.hoveredNodeId);
		if (hb) {
			ctx.save();
			ctx.strokeStyle = accent;
			ctx.globalAlpha = 0.55;
			ctx.lineWidth = Math.max(1, 1.5 / options.zoom);
			ctx.strokeRect(hb.x, hb.y, hb.width, hb.height);
			ctx.restore();
		}
	}

	if (options.selectedNodeId) {
		const sb = scene.nodeBounds.get(options.selectedNodeId);
		if (sb) {
			ctx.save();
			ctx.strokeStyle = accent;
			ctx.lineWidth = Math.max(1.5, 2 / options.zoom);
			ctx.strokeRect(sb.x, sb.y, sb.width, sb.height);
			ctx.restore();
		}
	}

	ctx.restore();
}

export function hitTestFlowScene(scene: ParsedFlowScene, worldX: number, worldY: number, deep = true): FlowHit | null {
	if (deep) {
		const raw = scene.graph.hitTestDeep(worldX, worldY, scene.pageId, 2);
		if (raw) {
			const frameId = scene.frameByNodeId.get(raw.id) ?? raw.id;
			return {
				nodeId: raw.id,
				frameId,
				name: raw.name || raw.id,
				isFrame: raw.id === frameId,
			};
		}
	}
	for (let i = scene.frames.length - 1; i >= 0; i--) {
		const f = scene.frames[i];
		if (worldX >= f.x && worldX <= f.x + f.width && worldY >= f.y && worldY <= f.y + f.height) {
			return { nodeId: f.id, frameId: f.id, name: f.name, isFrame: true };
		}
	}
	return null;
}
