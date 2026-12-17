<script lang="ts">
	import {
		ArrowRight,
		Camera,
		Eye,
		Hand,
		Maximize2,
		Minus,
		MousePointer2,
		Pencil,
		Plus,
		Redo2,
		Save,
		SlidersHorizontal,
		SquarePlus,
		Undo2,
	} from '@lucide/svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import Badge from '$lib/ui/primitives/Badge.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';
	import { getSceneBounds, resolveFrameCapturePath, type ParsedFlowScene } from '$lib/flows/document';
	import { anchorPoint, inferBestSides, routeDraftArrow, routeFlowEdge, type Point, type RoutedEdge } from '$lib/flows/routing';
	import type { FlowEdgeSide, FlowFrame, FlowTheme } from '$lib/flows/types';
	import FlowMinimap from './FlowMinimap.svelte';

	type CanvasTool = 'select' | 'pan' | 'connect';

	type Props = {
		scene: ParsedFlowScene;
		theme: FlowTheme;
		captures: Record<string, string>;
		capturesLoading: boolean;
		presetKey: string;
		devMode: boolean;
		editMode: boolean;
		dirty: boolean;
		saving: boolean;
		saveLabel: string;
		appOrigin: string;
		landingOrigin: string;
		selectedFrameId: string | null;
		selectedEdgeId: string | null;
		liveFrameIds: string[];
		canUndo: boolean;
		canRedo: boolean;
		inspectorOpen: boolean;
		onselectFrame: (frameId: string | null) => void;
		onselectEdge: (edgeId: string | null) => void;
		onbeginGesture: () => void;
		onmoveFrame: (frameId: string, x: number, y: number) => void;
		onresizeFrame: (frameId: string, width: number, height: number) => void;
		oncreateEdge: (fromFrameId: string, toFrameId: string, fromSide: FlowEdgeSide, toSide: FlowEdgeSide) => void;
		onaddFrame: () => void;
		ondeleteSelected: () => void;
		ontoggleEdit: () => void;
		ontoggleInspector: () => void;
		ontoggleLiveFrame: (frameId: string) => void;
		onundo: () => void;
		onredo: () => void;
		onsave: () => void;
	};

	let {
		scene,
		theme,
		captures,
		capturesLoading,
		presetKey,
		devMode,
		editMode,
		dirty,
		saving,
		saveLabel,
		appOrigin,
		landingOrigin,
		selectedFrameId,
		selectedEdgeId,
		liveFrameIds,
		canUndo,
		canRedo,
		inspectorOpen,
		onselectFrame,
		onselectEdge,
		onbeginGesture,
		onmoveFrame,
		onresizeFrame,
		oncreateEdge,
		onaddFrame,
		ondeleteSelected,
		ontoggleEdit,
		ontoggleInspector,
		ontoggleLiveFrame,
		onundo,
		onredo,
		onsave,
	}: Props = $props();

	const MIN_ZOOM = 0.08;
	const MAX_ZOOM = 2.0;

	let hostEl = $state<HTMLDivElement>();
	let stageSize = $state({ w: 0, h: 0 });
	let panX = $state(80);
	let panY = $state(96);
	let zoom = $state(0.5);
	let tool = $state<CanvasTool>('select');
	let spaceHeld = $state(false);
	let hoveredFrameId = $state<string | null>(null);
	let hoveredEdgeId = $state<string | null>(null);
	let fps = $state(60);

	let panDrag = $state<{ pointerId: number; x: number; y: number; originX: number; originY: number; moved: boolean } | null>(null);
	let frameDrag = $state<{ pointerId: number; frameId: string; startWorldX: number; startWorldY: number; origX: number; origY: number; moved: boolean; recorded: boolean } | null>(null);
	let resizeDrag = $state<{ pointerId: number; frameId: string; startWorldX: number; startWorldY: number; origW: number; origH: number; recorded: boolean } | null>(null);
	let connectDrag = $state<{ fromFrameId: string; fromSide: FlowEdgeSide; start: Point; cursor: Point } | null>(null);
	let fittedKey = $state('');

	const activeTool = $derived<CanvasTool>(spaceHeld ? 'pan' : editMode ? tool : 'pan');

	const routedEdges = $derived.by<RoutedEdge[]>(() => {
		const out: RoutedEdge[] = [];
		for (const edge of scene.edges) {
			const fromRect = scene.frameBounds.get(edge.fromFrameId);
			const toRect = scene.frameBounds.get(edge.toFrameId);
			if (!fromRect || !toRect) continue;
			out.push(routeFlowEdge(edge, fromRect, toRect));
		}
		return out;
	});

	const draftArrow = $derived(
		connectDrag ? routeDraftArrow(connectDrag.start, connectDrag.fromSide, connectDrag.cursor) : null,
	);

	const sectionHeaders = $derived.by(() => {
		const out: { id: string; title: string; x: number; y: number }[] = [];
		for (const sec of scene.sections) {
			let minX = Infinity;
			let minY = Infinity;
			for (const fid of sec.frameIds) {
				const f = scene.frames.find((item) => item.id === fid);
				if (!f) continue;
				minX = Math.min(minX, f.x);
				minY = Math.min(minY, f.y);
			}
			if (Number.isFinite(minX) && Number.isFinite(minY)) {
				out.push({ id: sec.id, title: sec.title, x: minX, y: minY - 56 });
			}
		}
		return out;
	});

	function hitTestFrame(worldX: number, worldY: number): FlowFrame | null {
		for (let i = scene.frames.length - 1; i >= 0; i--) {
			const f = scene.frames[i];
			if (worldX >= f.x && worldX <= f.x + f.width && worldY >= f.y && worldY <= f.y + f.height) {
				return f;
			}
		}
		return null;
	}

	function frameImageSrc(frame: FlowFrame): string | null {
		const rel = resolveFrameCapturePath(frame, theme);
		if (!rel) return null;
		return captures[rel] ?? null;
	}

	export function fitToScreen() {
		if (stageSize.w < 10 || stageSize.h < 10) return;
		const bounds = getSceneBounds(scene.frames);
		const padX = Math.min(96, Math.max(24, stageSize.w * 0.06));
		const padY = Math.min(120, Math.max(64, stageSize.h * 0.1));
		const zx = (stageSize.w - padX * 2) / Math.max(1, bounds.width);
		const zy = (stageSize.h - padY * 2) / Math.max(1, bounds.height);
		const nextZoom = Math.max(MIN_ZOOM, Math.min(1, Math.min(zx, zy)));
		zoom = Math.round(nextZoom * 100) / 100;
		panX = Math.round((stageSize.w - bounds.width * zoom) / 2 - bounds.x * zoom);
		panY = Math.round((stageSize.h - bounds.height * zoom) / 2 - bounds.y * zoom + 16);
	}

	export function focusFrame(frameId: string) {
		const b = scene.frameBounds.get(frameId);
		if (!b || stageSize.w < 10) return;
		const targetZoom = Math.max(zoom, Math.min(0.85, (stageSize.w * 0.72) / Math.max(1, b.width)));
		zoom = Math.round(targetZoom * 100) / 100;
		panX = Math.round(stageSize.w / 2 - (b.x + b.width / 2) * zoom);
		panY = Math.round(stageSize.h / 2 - (b.y + b.height / 2) * zoom);
	}

	$effect(() => {
		if (!hostEl) return;
		const obs = new ResizeObserver(([entry]) => {
			stageSize = { w: entry.contentRect.width, h: entry.contentRect.height };
		});
		obs.observe(hostEl);
		return () => obs.disconnect();
	});

	$effect(() => {
		const storyKey = `${scene.doc.storyId}:${presetKey}:${scene.frames.length}`;
		if (stageSize.w > 40 && storyKey !== fittedKey) {
			fittedKey = storyKey;
			fitToScreen();
		}
	});

	$effect(() => {
		if (!devMode) return;
		let framesCount = 0;
		let start = performance.now();
		let raf = 0;
		const tick = (now: number) => {
			framesCount += 1;
			if (now - start >= 1000) {
				fps = Math.round((framesCount * 1000) / (now - start));
				framesCount = 0;
				start = now;
			}
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	function toWorld(clientX: number, clientY: number): { localX: number; localY: number; worldX: number; worldY: number } {
		const rect = hostEl!.getBoundingClientRect();
		const localX = clientX - rect.left;
		const localY = clientY - rect.top;
		return {
			localX,
			localY,
			worldX: (localX - panX) / zoom,
			worldY: (localY - panY) / zoom,
		};
	}

	function handleWheel(event: WheelEvent) {
		event.preventDefault();
		if (event.ctrlKey || event.metaKey) {
			const at = toWorld(event.clientX, event.clientY);
			const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
			const nextZoom = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor)) * 100) / 100;
			panX = at.localX - at.worldX * nextZoom;
			panY = at.localY - at.worldY * nextZoom;
			zoom = nextZoom;
		} else {
			panX -= event.shiftKey ? event.deltaY : event.deltaX;
			panY -= event.shiftKey ? 0 : event.deltaY;
		}
	}

	function handlePointerDown(event: PointerEvent) {
		if (!hostEl) return;
		if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1) return;
		const at = toWorld(event.clientX, event.clientY);
		const hit = hitTestFrame(at.worldX, at.worldY);

		if (event.button === 1 || activeTool === 'pan' || !hit) {
			hostEl.setPointerCapture(event.pointerId);
			panDrag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, originX: panX, originY: panY, moved: false };
			return;
		}

		if (editMode && tool === 'connect') {
			const rect = scene.frameBounds.get(hit.id);
			if (rect) {
				hostEl.setPointerCapture(event.pointerId);
				const start = anchorPoint(rect, 'right');
				connectDrag = {
					fromFrameId: hit.id,
					fromSide: 'right',
					start,
					cursor: { x: at.worldX, y: at.worldY },
				};
				return;
			}
		}

		if (editMode && tool === 'select') {
			hostEl.setPointerCapture(event.pointerId);
			frameDrag = {
				pointerId: event.pointerId,
				frameId: hit.id,
				startWorldX: at.worldX,
				startWorldY: at.worldY,
				origX: hit.x,
				origY: hit.y,
				moved: false,
				recorded: false,
			};
			onselectEdge(null);
			onselectFrame(hit.id);
			return;
		}

		onselectEdge(null);
		onselectFrame(hit.id);
	}

	function startResize(event: PointerEvent, frameId: string, width: number, height: number) {
		event.stopPropagation();
		if (!hostEl) return;
		const at = toWorld(event.clientX, event.clientY);
		hostEl.setPointerCapture(event.pointerId);
		resizeDrag = {
			pointerId: event.pointerId,
			frameId,
			startWorldX: at.worldX,
			startWorldY: at.worldY,
			origW: width,
			origH: height,
			recorded: false,
		};
	}

	function handlePointerMove(event: PointerEvent) {
		if (!hostEl) return;
		const at = toWorld(event.clientX, event.clientY);

		if (connectDrag) {
			connectDrag = { ...connectDrag, cursor: { x: at.worldX, y: at.worldY } };
			return;
		}

		if (resizeDrag && resizeDrag.pointerId === event.pointerId) {
			const dx = at.worldX - resizeDrag.startWorldX;
			const dy = at.worldY - resizeDrag.startWorldY;
			if (!resizeDrag.recorded) {
				onbeginGesture();
				resizeDrag.recorded = true;
			}
			onresizeFrame(resizeDrag.frameId, resizeDrag.origW + dx, resizeDrag.origH + dy);
			return;
		}

		if (frameDrag && frameDrag.pointerId === event.pointerId) {
			const dx = at.worldX - frameDrag.startWorldX;
			const dy = at.worldY - frameDrag.startWorldY;
			if (!frameDrag.moved && Math.hypot(dx, dy) > 3) frameDrag.moved = true;
			if (frameDrag.moved) {
				if (!frameDrag.recorded) {
					onbeginGesture();
					frameDrag.recorded = true;
				}
				onmoveFrame(frameDrag.frameId, frameDrag.origX + dx, frameDrag.origY + dy);
			}
			return;
		}

		if (panDrag && panDrag.pointerId === event.pointerId) {
			const dx = event.clientX - panDrag.x;
			const dy = event.clientY - panDrag.y;
			if (!panDrag.moved && Math.hypot(dx, dy) > 4) panDrag.moved = true;
			if (panDrag.moved) {
				panX = panDrag.originX + dx;
				panY = panDrag.originY + dy;
			}
			return;
		}

		if (activeTool !== 'pan') {
			hoveredFrameId = hitTestFrame(at.worldX, at.worldY)?.id ?? null;
		}
	}

	function handlePointerUp(event: PointerEvent) {
		if (hostEl?.hasPointerCapture(event.pointerId)) {
			hostEl.releasePointerCapture(event.pointerId);
		}
		const at = toWorld(event.clientX, event.clientY);

		if (connectDrag) {
			const target = hitTestFrame(at.worldX, at.worldY);
			if (target && target.id !== connectDrag.fromFrameId) {
				const fromRect = scene.frameBounds.get(connectDrag.fromFrameId);
				const toRect = scene.frameBounds.get(target.id);
				const sides = fromRect && toRect ? inferBestSides(fromRect, toRect) : { fromSide: connectDrag.fromSide, toSide: 'left' as FlowEdgeSide };
				oncreateEdge(connectDrag.fromFrameId, target.id, connectDrag.fromSide, sides.toSide);
			}
			connectDrag = null;
			return;
		}

		if (resizeDrag) {
			resizeDrag = null;
			return;
		}

		if (frameDrag) {
			frameDrag = null;
			return;
		}

		if (panDrag) {
			const wasMoved = panDrag.moved;
			panDrag = null;
			if (!wasMoved) {
				const hit = hitTestFrame(at.worldX, at.worldY);
				if (hit) {
					onselectEdge(null);
					onselectFrame(hit.id);
				} else {
					onselectEdge(null);
					onselectFrame(null);
				}
			}
		}
	}

	function startPortConnect(event: PointerEvent, frameId: string, side: FlowEdgeSide) {
		event.stopPropagation();
		const rect = scene.frameBounds.get(frameId);
		if (!rect || !hostEl) return;
		hostEl.setPointerCapture(event.pointerId);
		const start = anchorPoint(rect, side);
		connectDrag = {
			fromFrameId: frameId,
			fromSide: side,
			start,
			cursor: start,
		};
	}

	function stepZoom(delta: number) {
		const nextZoom = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + delta)) * 100) / 100;
		const cx = stageSize.w / 2;
		const cy = stageSize.h / 2;
		const wx = (cx - panX) / zoom;
		const wy = (cy - panY) / zoom;
		panX = cx - wx * nextZoom;
		panY = cy - wy * nextZoom;
		zoom = nextZoom;
	}

	function isTypingTarget(target: EventTarget | null): boolean {
		const el = target as HTMLElement | null;
		const tag = el?.tagName?.toLowerCase();
		return tag === 'input' || tag === 'textarea' || tag === 'select' || !!el?.isContentEditable;
	}

	function resolveLiveIframeUrl(rawRoute: string): string {
		const sep = rawRoute.includes('?') ? '&' : '?';
		if (rawRoute.startsWith('http://') || rawRoute.startsWith('https://')) {
			return `${rawRoute}${sep}theme=${theme}`;
		}
		const isLanding = /^\/(welcome|waitlist|manifesto|beta-closed|legal)(\/|$)/.test(rawRoute);
		const origin = isLanding ? landingOrigin : appOrigin;
		return `${origin}${rawRoute}${sep}theme=${theme}`;
	}

	function onkeydown(event: KeyboardEvent) {
		if (isTypingTarget(event.target)) return;
		if (event.code === 'Space') {
			spaceHeld = true;
			event.preventDefault();
			return;
		}
		if (!editMode) return;
		const key = event.key.toLowerCase();
		if (key === 'v') tool = 'select';
		else if (key === 'h') tool = 'pan';
		else if (key === 'a') tool = 'connect';
		else if (event.key === 'Delete' || event.key === 'Backspace') {
			event.preventDefault();
			ondeleteSelected();
		} else if ((event.metaKey || event.ctrlKey) && key === 'z') {
			event.preventDefault();
			if (event.shiftKey) onredo();
			else onundo();
		} else if ((event.metaKey || event.ctrlKey) && key === 's') {
			event.preventDefault();
			onsave();
		}
	}

	function onkeyup(event: KeyboardEvent) {
		if (event.code === 'Space') spaceHeld = false;
	}
</script>

<svelte:window {onkeydown} {onkeyup} />

<div
	bind:this={hostEl}
	class="fc-stage"
	data-nv-dot-canvas
	data-cursor={connectDrag ? 'crosshair' : panDrag?.moved ? 'grabbing' : activeTool === 'pan' ? 'grab' : tool === 'connect' ? 'crosshair' : 'default'}
	role="application"
	aria-label="Interactive UI flow canvas"
	onwheel={handleWheel}
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
>
	<div class="fc-world" style={`transform: translate(${panX}px, ${panY}px) scale(${zoom});`}>
		{#each sectionHeaders as sec (sec.id)}
			<div class="fc-sec-title" style={`transform: translate(${sec.x}px, ${sec.y}px);`}>
				{sec.title}
			</div>
		{/each}

		{#each scene.frames as frame (frame.id)}
			{@const isSelected = selectedFrameId === frame.id}
			{@const isHovered = hoveredFrameId === frame.id && activeTool !== 'pan'}
			{@const isLive = liveFrameIds.includes(frame.id)}
			{@const captureSrc = frameImageSrc(frame)}
			{@const hasCaptureRef = Boolean(frame.captures?.dark || frame.captures?.light)}
			{@const radius = frame.viewport === 'mobile' ? 36 : 14}

			<div
				class="fc-frame-head"
				style={`transform: translate(${frame.x}px, ${frame.y - 28}px); width: ${frame.width}px;`}
			>
				<span class="fc-frame-name" data-selected={isSelected}>{frame.name}</span>
				<span class="fc-frame-meta">{frame.state}</span>
				<span class="fc-frame-dims">{frame.width}×{frame.height}</span>
				{#if frame.liveRoute}
					<button
						type="button"
						class="fc-live-btn"
						data-active={isLive}
						aria-label={`Toggle live route for ${frame.name}`}
						onpointerdown={(e) => e.stopPropagation()}
						onclick={() => ontoggleLiveFrame(frame.id)}
					>
						<Icon icon={Eye} size={12} />
						<span>{isLive ? 'Live' : 'Sync'}</span>
					</button>
				{/if}
			</div>

			<div
				class="fc-frame-card"
				data-selected={isSelected}
				data-hovered={isHovered}
				data-viewport={frame.viewport}
				data-captured={Boolean(captureSrc)}
				style={`transform: translate(${frame.x}px, ${frame.y}px); width: ${frame.width}px; height: ${frame.height}px; border-radius: ${radius}px;`}
			>
				{#if isLive && frame.liveRoute}
					<div class="fc-live-box" role="region" aria-label={`Live preview frame ${frame.name}`} onpointerdown={(e) => e.stopPropagation()}>
						<iframe
							title={`Live preview for ${frame.name}`}
							src={resolveLiveIframeUrl(frame.liveRoute)}
							class="fc-live-iframe"
						></iframe>
					</div>
				{:else if captureSrc}
					<img
						src={captureSrc}
						alt={frame.name}
						draggable="false"
						class="fc-shot"
					/>
				{:else if hasCaptureRef && capturesLoading}
					<div class="fc-spec-card">
						<div class="fc-spec-head">
							<span class="fc-spec-badge">{scene.doc.storyId}</span>
							<span class="fc-spec-state">{frame.state}</span>
						</div>
						<div class="fc-spec-body">
							<p class="fc-spec-title">{frame.name}</p>
							<p class="fc-spec-caption">Loading captured screen…</p>
						</div>
					</div>
				{:else}
					<div class="fc-spec-card">
						<div class="fc-spec-head">
							<span class="fc-spec-badge">{scene.doc.storyId}</span>
							<span class="fc-spec-route">{frame.liveRoute ?? scene.doc.route}</span>
							<span class="fc-spec-state">{frame.state}</span>
						</div>
						<div class="fc-spec-body">
							<div class="fc-spec-icon">
								<Icon icon={Camera} size={22} />
							</div>
							<p class="fc-spec-title">{frame.name}</p>
							{#if frame.caption}
								<p class="fc-spec-caption">{frame.caption}</p>
							{/if}
							<p class="fc-spec-hint">Run <code>npm run flows:snap</code> after building this screen on <code>$lib/ui/</code> to capture live Dark &amp; Light screenshots.</p>
						</div>
					</div>
				{/if}
			</div>
		{/each}

		<svg class="fc-arrows" aria-label="Flow connections">
			{#each routedEdges as re (re.edge.id)}
				{@const active = selectedEdgeId === re.edge.id || hoveredEdgeId === re.edge.id}
				<g
					class="fc-edge-group"
					role="button"
					tabindex="0"
					aria-label={`Flow arrow ${re.edge.label || re.edge.id}`}
					data-kind={re.edge.kind}
					data-active={active}
					onpointerdown={(e) => {
						e.stopPropagation();
						onselectFrame(null);
						onselectEdge(re.edge.id);
					}}
					onkeydown={(e) => {
						if (e.key === 'Enter' || e.key === ' ') {
							e.preventDefault();
							onselectFrame(null);
							onselectEdge(re.edge.id);
						}
					}}
					onpointerenter={() => (hoveredEdgeId = re.edge.id)}
					onpointerleave={() => (hoveredEdgeId = null)}
				>
					<path d={re.path} class="fc-edge-hit" />
					<path d={re.path} class="fc-edge-line" />
					<circle cx={re.start.x} cy={re.start.y} r="4" class="fc-edge-origin" />
					<polygon
						points="-9,-4.5 0,0 -9,4.5"
						transform={`translate(${re.end.x}, ${re.end.y}) rotate(${re.arrowAngle})`}
						class="fc-edge-tip"
					/>
				</g>
			{/each}

			{#if draftArrow && connectDrag}
				<g class="fc-edge-group" data-kind="happy" data-active="true">
					<path d={draftArrow.path} class="fc-edge-draft" />
					<polygon
						points="-9,-4.5 0,0 -9,4.5"
						transform={`translate(${connectDrag.cursor.x}, ${connectDrag.cursor.y}) rotate(${draftArrow.angle})`}
						class="fc-edge-tip"
					/>
				</g>
			{/if}
		</svg>

		{#each routedEdges as re (re.edge.id)}
			{#if re.edge.label}
				<button
					type="button"
					class="fc-edge-label"
					data-kind={re.edge.kind}
					data-active={selectedEdgeId === re.edge.id || hoveredEdgeId === re.edge.id}
					style={`transform: translate(${re.labelX}px, ${re.labelY}px) translate(-50%, -50%);`}
					onpointerdown={(e) => {
						e.stopPropagation();
						onselectFrame(null);
						onselectEdge(re.edge.id);
					}}
					onpointerenter={() => (hoveredEdgeId = re.edge.id)}
					onpointerleave={() => (hoveredEdgeId = null)}
				>
					{re.edge.label}
				</button>
			{/if}
		{/each}

		{#if editMode}
			{#each scene.frames as frame (frame.id)}
				{#each (['top', 'right', 'bottom', 'left'] as const) as side (side)}
					{@const pt = anchorPoint(frame, side)}
					<button
						type="button"
						class="fc-port"
						aria-label={`Connect arrow from ${frame.name} ${side}`}
						style={`transform: translate(${pt.x - 6}px, ${pt.y - 6}px);`}
						onpointerdown={(e) => startPortConnect(e, frame.id, side)}
					></button>
				{/each}
				{#if selectedFrameId === frame.id}
					<button
						type="button"
						class="fc-resize-handle"
						aria-label={`Resize ${frame.name}`}
						style={`transform: translate(${frame.x + frame.width - 7}px, ${frame.y + frame.height - 7}px);`}
						onpointerdown={(e) => startResize(e, frame.id, frame.width, frame.height)}
					></button>
				{/if}
			{/each}
		{/if}
	</div>

	<div class="fc-top-left" role="toolbar" tabindex="-1" aria-label="Canvas quick actions" onpointerdown={(e) => e.stopPropagation()}>
		<button type="button" class="fc-float-btn" data-active={editMode} onclick={ontoggleEdit}>
			<Icon icon={Pencil} size={13} />
			<span>{editMode ? 'Editing flow' : 'Edit flow'}</span>
		</button>
		<span class="fc-float-sep" aria-hidden="true"></span>
		<button
			type="button"
			class="fc-float-btn"
			data-active={inspectorOpen}
			aria-label="Toggle inspector"
			onclick={ontoggleInspector}
		>
			<Icon icon={SlidersHorizontal} size={13} />
			<span>Inspector</span>
		</button>
	</div>

	{#if devMode}
		<div class="fc-hud" role="region" aria-label="Canvas diagnostics" onpointerdown={(e) => e.stopPropagation()}>
			<div><span>fps</span><strong>{fps}</strong></div>
			<div><span>frames</span><strong>{scene.frames.length}</strong></div>
			<div><span>captured</span><strong>{scene.capturedCount}/{scene.frames.length}</strong></div>
			<div><span>arrows</span><strong>{scene.edges.length}</strong></div>
			<div><span>zoom</span><strong>{Math.round(zoom * 100)}%</strong></div>
		</div>
	{/if}

	<div class="fc-zoom-rail" role="toolbar" tabindex="-1" aria-label="Zoom controls" onpointerdown={(e) => e.stopPropagation()}>
		<button type="button" class="fc-z-btn" aria-label="Zoom in" onclick={() => stepZoom(0.15)}>
			<Icon icon={Plus} size={14} />
		</button>
		<span class="fc-z-val">{Math.round(zoom * 100)}%</span>
		<button type="button" class="fc-z-btn" aria-label="Zoom out" onclick={() => stepZoom(-0.15)}>
			<Icon icon={Minus} size={14} />
		</button>
		<button type="button" class="fc-z-btn" aria-label="Fit canvas" onclick={fitToScreen}>
			<Icon icon={Maximize2} size={13} />
		</button>
	</div>

	{#if editMode}
		<div class="fc-edit-bar" data-compact={stageSize.w < 820} role="toolbar" tabindex="-1" aria-label="Flow editor tools" onpointerdown={(e) => e.stopPropagation()}>
			<button type="button" class="fc-tool" data-active={tool === 'select'} title="Select & move frames (V)" onclick={() => (tool = 'select')}>
				<Icon icon={MousePointer2} size={14} />
				<span>Select</span>
			</button>
			<button type="button" class="fc-tool" data-active={tool === 'pan'} title="Pan canvas (H)" onclick={() => (tool = 'pan')}>
				<Icon icon={Hand} size={14} />
				<span>Pan</span>
			</button>
			<button type="button" class="fc-tool" data-active={tool === 'connect'} title="Draw flow arrow (A)" onclick={() => (tool = 'connect')}>
				<Icon icon={ArrowRight} size={14} />
				<span>Arrow</span>
			</button>
			<span class="fc-float-sep" aria-hidden="true"></span>
			<button type="button" class="fc-tool" title="Add screen frame" onclick={onaddFrame}>
				<Icon icon={SquarePlus} size={14} />
				<span>Frame</span>
			</button>
			<span class="fc-float-sep" aria-hidden="true"></span>
			<button type="button" class="fc-tool" disabled={!canUndo} aria-label="Undo" onclick={onundo}>
				<Icon icon={Undo2} size={14} />
			</button>
			<button type="button" class="fc-tool" disabled={!canRedo} aria-label="Redo" onclick={onredo}>
				<Icon icon={Redo2} size={14} />
			</button>
			<span class="fc-float-sep" aria-hidden="true"></span>
			{#if dirty}
				<Badge tone="warn">Unsaved</Badge>
			{/if}
			<Button variant="primary" size="sm" loading={saving} onclick={onsave}>
				<Icon icon={Save} size={13} />
				<span>{saveLabel}</span>
			</Button>
		</div>
	{/if}

	{#if !editMode || stageSize.w >= 1040}
		<FlowMinimap
			frames={scene.frames}
			{routedEdges}
			{panX}
			{panY}
			{zoom}
			viewportW={stageSize.w}
			viewportH={stageSize.h}
			onpan={(nx, ny) => {
				panX = nx;
				panY = ny;
			}}
		/>
	{/if}
</div>

<style>
	.fc-stage {
		position: relative;
		flex: 1;
		min-width: 0;
		height: 100%;
		overflow: hidden;
		user-select: none;
		touch-action: none;
	}

	.fc-stage[data-cursor='grab'] {
		cursor: grab;
	}

	.fc-stage[data-cursor='grabbing'] {
		cursor: grabbing;
	}

	.fc-stage[data-cursor='crosshair'] {
		cursor: crosshair;
	}

	.fc-world {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: 0 0;
		pointer-events: none;
	}

	.fc-sec-title {
		position: absolute;
		top: 0;
		left: 0;
		font-size: 18px;
		font-weight: 600;
		letter-spacing: -0.01em;
		color: var(--nv-text);
		white-space: nowrap;
	}

	.fc-frame-head {
		position: absolute;
		top: 0;
		left: 0;
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 12px;
		pointer-events: auto;
	}

	.fc-frame-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 600;
		color: var(--nv-text-2);
	}

	.fc-frame-name[data-selected='true'] {
		color: var(--nv-accent-text);
	}

	.fc-frame-meta,
	.fc-frame-dims {
		flex-shrink: 0;
		font-family: var(--font-mono, monospace);
		font-size: 10.5px;
		color: var(--nv-text-3);
	}

	.fc-live-btn {
		margin-inline-start: auto;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 22px;
		padding: 0 8px;
		border-radius: var(--nv-r-pill);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-surface);
		color: var(--nv-text-2);
		font-family: var(--font-mono, monospace);
		font-size: 10px;
		cursor: pointer;
	}

	.fc-live-btn[data-active='true'] {
		border-color: var(--nv-accent);
		background: var(--nv-accent-soft);
		color: var(--nv-accent-text);
	}

	.fc-frame-card {
		position: absolute;
		top: 0;
		left: 0;
		overflow: hidden;
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-surface);
		box-shadow: var(--nv-shadow-float);
		pointer-events: none;
	}

	.fc-frame-card[data-viewport='mobile'] {
		border-width: 2px;
	}

	.fc-frame-card[data-hovered='true'] {
		border-color: var(--nv-accent);
	}

	.fc-frame-card[data-selected='true'] {
		border-color: var(--nv-accent);
		box-shadow: 0 0 0 3px var(--nv-accent-soft), var(--nv-shadow-float);
	}

	.fc-shot {
		width: 100%;
		height: 100%;
		display: block;
		object-fit: cover;
		object-position: top left;
		background: var(--nv-bg);
	}

	.fc-live-box {
		width: 100%;
		height: 100%;
		pointer-events: auto;
	}

	.fc-live-iframe {
		width: 100%;
		height: 100%;
		border: 0;
		display: block;
		background: var(--nv-bg);
	}

	.fc-spec-card {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
		padding: 24px;
		background: var(--nv-surface);
		color: var(--nv-text);
		box-sizing: border-box;
	}

	.fc-spec-head {
		display: flex;
		align-items: center;
		gap: 8px;
		padding-bottom: 14px;
		border-bottom: 1px solid var(--nv-border);
		font-family: var(--font-mono, monospace);
		font-size: 11px;
	}

	.fc-spec-badge {
		padding: 2px 7px;
		border-radius: var(--nv-r-xs);
		background: var(--nv-accent-soft);
		color: var(--nv-accent-text);
		font-weight: 600;
	}

	.fc-spec-route {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--nv-text-2);
	}

	.fc-spec-state {
		margin-inline-start: auto;
		color: var(--nv-text-3);
	}

	.fc-spec-body {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		text-align: center;
		padding: 24px;
		margin-top: 16px;
		border-radius: var(--nv-r-lg);
		border: 1px dashed var(--nv-border-strong);
		background: var(--nv-bg);
	}

	.fc-spec-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-surface-2);
		color: var(--nv-text-3);
	}

	.fc-spec-title {
		margin: 0;
		font-size: 18px;
		font-weight: 600;
		color: var(--nv-text);
		max-width: 34ch;
	}

	.fc-spec-caption {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.5;
		color: var(--nv-text-2);
		max-width: 46ch;
	}

	.fc-spec-hint {
		margin: 4px 0 0;
		font-size: 12px;
		line-height: 1.5;
		color: var(--nv-text-3);
		max-width: 44ch;
	}

	.fc-spec-hint code {
		padding: 1px 5px;
		border-radius: var(--nv-r-xs);
		background: var(--nv-surface-2);
		font-family: var(--font-mono, monospace);
		color: var(--nv-text-2);
	}

	.fc-port {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 6;
		width: 12px;
		height: 12px;
		border-radius: var(--nv-r-pill);
		border: 2px solid var(--nv-accent);
		background: var(--nv-bg);
		pointer-events: auto;
		cursor: crosshair;
		transition: background var(--nv-dur-fast) ease;
	}

	@media (hover: hover) {
		.fc-port:hover {
			background: var(--nv-accent);
		}
	}

	.fc-resize-handle {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 7;
		width: 14px;
		height: 14px;
		border-radius: 3px;
		border: 2px solid var(--nv-accent);
		background: var(--nv-elevated);
		pointer-events: auto;
		cursor: nwse-resize;
	}

	.fc-arrows {
		position: absolute;
		top: 0;
		left: 0;
		width: 1px;
		height: 1px;
		overflow: visible;
		pointer-events: none;
	}

	.fc-edge-group {
		pointer-events: auto;
		cursor: pointer;
	}

	.fc-edge-hit {
		fill: none;
		stroke: transparent;
		stroke-width: 16;
	}

	.fc-edge-line {
		fill: none;
		stroke: var(--nv-accent);
		stroke-opacity: 0.78;
		stroke-width: 2.2;
		transition: stroke-width var(--nv-dur-fast) ease, stroke-opacity var(--nv-dur-fast) ease;
	}

	.fc-edge-draft {
		fill: none;
		stroke: var(--nv-accent);
		stroke-width: 2.2;
		stroke-dasharray: 6 4;
	}

	.fc-edge-origin,
	.fc-edge-tip {
		fill: var(--nv-accent);
	}

	.fc-edge-group[data-kind='error'] .fc-edge-line {
		stroke: var(--nv-danger);
	}

	.fc-edge-group[data-kind='error'] .fc-edge-origin,
	.fc-edge-group[data-kind='error'] .fc-edge-tip {
		fill: var(--nv-danger);
	}

	.fc-edge-group[data-kind='branch'] .fc-edge-line {
		stroke: var(--nv-info);
		stroke-dasharray: 6 4;
	}

	.fc-edge-group[data-kind='branch'] .fc-edge-origin,
	.fc-edge-group[data-kind='branch'] .fc-edge-tip {
		fill: var(--nv-info);
	}

	.fc-edge-group[data-active='true'] .fc-edge-line {
		stroke-opacity: 1;
		stroke-width: 3.2;
	}

	.fc-edge-label {
		position: absolute;
		top: 0;
		left: 0;
		padding: 4px 10px;
		border-radius: var(--nv-r-pill);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		color: var(--nv-text);
		font-family: var(--font-mono, monospace);
		font-size: 11.5px;
		font-weight: 500;
		white-space: nowrap;
		pointer-events: auto;
		cursor: pointer;
		box-shadow: var(--nv-shadow-card);
		transition: border-color var(--nv-dur-fast) ease, background var(--nv-dur-fast) ease;
	}

	.fc-edge-label[data-kind='error'] {
		border-color: var(--nv-danger);
		color: var(--nv-danger);
	}

	.fc-edge-label[data-active='true'] {
		border-color: var(--nv-accent);
		background: var(--nv-accent-soft);
		color: var(--nv-accent-text);
	}

	.fc-top-left {
		position: absolute;
		top: 14px;
		left: 14px;
		z-index: 25;
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 4px;
		border-radius: var(--nv-r-md);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		box-shadow: var(--nv-shadow-float);
	}

	.fc-float-btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 28px;
		padding: 0 10px;
		border-radius: var(--nv-r-xs);
		border: 1px solid transparent;
		background: transparent;
		color: var(--nv-text-2);
		font-size: 12px;
		font-weight: 500;
		white-space: nowrap;
		flex-shrink: 0;
		cursor: pointer;
		transition: background var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease;
	}

	@media (hover: hover) {
		.fc-float-btn:hover {
			background: var(--nv-surface-hover);
			color: var(--nv-text);
		}
	}

	.fc-float-btn[data-active='true'] {
		background: var(--nv-accent-soft);
		border-color: var(--nv-accent);
		color: var(--nv-accent-text);
	}

	.fc-float-sep {
		width: 1px;
		height: 16px;
		background: var(--nv-border);
		margin-inline: 2px;
	}

	.fc-hud {
		position: absolute;
		top: 14px;
		right: 14px;
		z-index: 25;
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 152px;
		padding: 10px 12px;
		border-radius: var(--nv-r-md);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		font-family: var(--font-mono, monospace);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
		box-shadow: var(--nv-shadow-float);
	}

	.fc-hud > div {
		display: flex;
		justify-content: space-between;
		gap: 14px;
		color: var(--nv-text-3);
	}

	.fc-hud strong {
		font-weight: 600;
		color: var(--nv-text);
	}

	.fc-zoom-rail {
		position: absolute;
		left: 14px;
		bottom: 16px;
		z-index: 25;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 4px;
		border-radius: var(--nv-r-md);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		box-shadow: var(--nv-shadow-float);
	}

	.fc-z-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 30px;
		height: 30px;
		border-radius: var(--nv-r-xs);
		border: 0;
		background: transparent;
		color: var(--nv-text-2);
		cursor: pointer;
		transition: background var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease;
	}

	@media (hover: hover) {
		.fc-z-btn:hover {
			background: var(--nv-surface-hover);
			color: var(--nv-text);
		}
	}

	.fc-z-val {
		padding: 2px 0;
		font-family: var(--font-mono, monospace);
		font-size: 10px;
		font-variant-numeric: tabular-nums;
		color: var(--nv-text-3);
	}

	.fc-edit-bar {
		position: absolute;
		left: 50%;
		bottom: 16px;
		transform: translateX(-50%);
		z-index: 25;
		display: inline-flex;
		align-items: center;
		gap: 3px;
		max-width: calc(100% - 124px);
		overflow-x: auto;
		padding: 5px 6px;
		border-radius: var(--nv-r-lg);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		box-shadow: var(--nv-shadow-float);
	}

	.fc-edit-bar[data-compact='true'] .fc-tool span {
		display: none;
	}

	.fc-edit-bar[data-compact='true'] .fc-tool {
		padding: 0 7px;
	}

	.fc-tool {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 30px;
		padding: 0 9px;
		border-radius: var(--nv-r-sm);
		border: 1px solid transparent;
		background: transparent;
		color: var(--nv-text-2);
		font-size: 12px;
		font-weight: 500;
		white-space: nowrap;
		cursor: pointer;
		transition: background var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease;
	}

	.fc-tool:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	@media (hover: hover) {
		.fc-tool:not(:disabled):hover {
			background: var(--nv-surface-hover);
			color: var(--nv-text);
		}
	}

	.fc-tool[data-active='true'] {
		background: var(--nv-accent-soft);
		border-color: var(--nv-accent);
		color: var(--nv-accent-text);
	}

	@media (max-width: 767px) {
		.fc-top-left {
			top: 10px;
			left: 10px;
			right: 10px;
			overflow-x: auto;
		}

		.fc-zoom-rail {
			bottom: 76px;
		}

		.fc-tool span {
			display: none;
		}
	}
</style>
