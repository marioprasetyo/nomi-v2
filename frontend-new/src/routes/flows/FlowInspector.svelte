<script lang="ts">
	import { Copy, Download, ExternalLink, Eye, Plus, Trash2, X } from '@lucide/svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import Badge from '$lib/ui/primitives/Badge.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';
	import Input from '$lib/ui/primitives/Input.svelte';
	import Segmented from '$lib/ui/primitives/Segmented.svelte';
	import Select from '$lib/ui/primitives/Select.svelte';
	import Textarea from '$lib/ui/primitives/Textarea.svelte';
	import { findPenNode, type ParsedFlowScene } from '$lib/flows/document';
	import type {
		FlowEdge,
		FlowEdgeKind,
		FlowEdgeSide,
		FlowFrameMeta,
		FlowFrameState,
		FlowStoryRecord,
		FlowViewport,
		NomiPenNode,
	} from '$lib/flows/types';

	type Props = {
		story: FlowStoryRecord;
		scene: ParsedFlowScene;
		editMode: boolean;
		selectedNodeId: string | null;
		selectedEdgeId: string | null;
		liveFrameIds: string[];
		onclose: () => void;
		onupdateNode: (nodeId: string, patch: Partial<NomiPenNode>) => void;
		onupdateFrameMeta: (frameId: string, patch: Partial<FlowFrameMeta>) => void;
		onupdateEdge: (edgeId: string, patch: Partial<FlowEdge>) => void;
		ondeleteEdge: (edgeId: string) => void;
		ondeleteNode: (nodeId: string) => void;
		onaddText: (frameId: string) => void;
		ontoggleLiveFrame: (frameId: string) => void;
		ondownloadPen: () => void;
		oncopyPen: () => void;
	};

	let {
		story,
		scene,
		editMode,
		selectedNodeId,
		selectedEdgeId,
		liveFrameIds,
		onclose,
		onupdateNode,
		onupdateFrameMeta,
		onupdateEdge,
		ondeleteEdge,
		ondeleteNode,
		onaddText,
		ontoggleLiveFrame,
		ondownloadPen,
		oncopyPen,
	}: Props = $props();

	let tab = $state<'inspect' | 'story' | 'tokens'>('inspect');

	const selectedEdge = $derived(selectedEdgeId ? scene.edges.find((e) => e.id === selectedEdgeId) ?? null : null);
	const selectedNode = $derived(selectedNodeId ? findPenNode(scene.doc.children, selectedNodeId) : null);
	const selectedFrame = $derived(selectedNodeId ? scene.frames.find((f) => f.id === selectedNodeId) ?? null : null);
	const isLiveFrame = $derived(selectedFrame ? liveFrameIds.includes(selectedFrame.id) : false);

	const FILL_OPTIONS = [
		{ value: '$nv-bg', label: 'nv-bg (page)' },
		{ value: '$nv-rail', label: 'nv-rail (sidebar)' },
		{ value: '$nv-surface', label: 'nv-surface (card)' },
		{ value: '$nv-surface-2', label: 'nv-surface-2 (recessed)' },
		{ value: '$nv-accent', label: 'nv-accent (emerald)' },
		{ value: '$nv-accent-soft', label: 'nv-accent-soft' },
		{ value: '$nv-accent-ink', label: 'nv-accent-ink' },
		{ value: '$nv-text', label: 'nv-text (primary)' },
		{ value: '$nv-text-2', label: 'nv-text-2 (secondary)' },
		{ value: '$nv-text-3', label: 'nv-text-3 (tertiary)' },
		{ value: '$nv-danger', label: 'nv-danger' },
		{ value: '$nv-danger-soft', label: 'nv-danger-soft' },
	];

	const SIDE_OPTIONS: { value: FlowEdgeSide; label: string }[] = [
		{ value: 'right', label: 'Right' },
		{ value: 'left', label: 'Left' },
		{ value: 'bottom', label: 'Bottom' },
		{ value: 'top', label: 'Top' },
	];

	const STATE_OPTIONS: { value: FlowFrameState; label: string }[] = [
		{ value: 'populated', label: 'Populated' },
		{ value: 'empty', label: 'Empty' },
		{ value: 'loading', label: 'Loading' },
		{ value: 'error', label: 'Error' },
		{ value: 'mobile', label: 'Mobile' },
	];

	const VIEWPORT_OPTIONS: { value: FlowViewport; label: string }[] = [
		{ value: 'desktop', label: 'Desktop' },
		{ value: 'tablet', label: 'Tablet' },
		{ value: 'mobile', label: 'Mobile' },
	];

	const tokenEntries = $derived(Object.entries(scene.doc.variables ?? {}));

	function numericField(val: unknown): string {
		return typeof val === 'number' ? String(Math.round(val)) : '';
	}
</script>

<aside class="fi-rail" aria-label="Flow inspector">
	<div class="fi-head">
		<Segmented
			size="sm"
			ariaLabel="Inspector tab"
			bind:value={tab}
			options={[
				{ value: 'inspect', label: 'Inspect' },
				{ value: 'story', label: 'Story' },
				{ value: 'tokens', label: 'Tokens' },
			]}
		/>
		<Button variant="ghost" size="sm" iconOnly ariaLabel="Close inspector" onclick={onclose}>
			<Icon icon={X} size={14} />
		</Button>
	</div>

	<div class="fi-body" data-nv-scroll>
		{#if tab === 'inspect'}
			{#if selectedEdge}
				<div class="fi-section">
					<div class="fi-title-row">
						<span class="fi-kicker">FLOW ARROW</span>
						<Badge tone={selectedEdge.kind === 'error' ? 'danger' : selectedEdge.kind === 'happy' ? 'accent' : 'neutral'}>
							{selectedEdge.kind}
						</Badge>
					</div>

					<Input
						label="Action label"
						value={selectedEdge.label}
						disabled={!editMode}
						oninput={(val) => onupdateEdge(selectedEdge.id, { label: val })}
					/>

					<div class="fi-field">
						<span class="fi-label">Arrow kind</span>
						<Segmented
							size="sm"
							ariaLabel="Arrow kind"
							value={selectedEdge.kind}
							onchange={(val) => editMode && onupdateEdge(selectedEdge.id, { kind: val as FlowEdgeKind })}
							options={[
								{ value: 'happy', label: 'Happy' },
								{ value: 'branch', label: 'Branch' },
								{ value: 'error', label: 'Error' },
							]}
						/>
					</div>

					<div class="fi-grid-2">
						<Select
							label="From side"
							value={selectedEdge.fromSide}
							disabled={!editMode}
							options={SIDE_OPTIONS}
							onchange={(val) => onupdateEdge(selectedEdge.id, { fromSide: val as FlowEdgeSide })}
						/>
						<Select
							label="To side"
							value={selectedEdge.toSide}
							disabled={!editMode}
							options={SIDE_OPTIONS}
							onchange={(val) => onupdateEdge(selectedEdge.id, { toSide: val as FlowEdgeSide })}
						/>
					</div>

					<div class="fi-meta-box">
						<div><span>From</span><code>{selectedEdge.fromNodeId ?? selectedEdge.fromFrameId}</code></div>
						<div><span>To</span><code>{selectedEdge.toFrameId}</code></div>
					</div>

					{#if editMode}
						<Button variant="danger" size="sm" width="full" onclick={() => ondeleteEdge(selectedEdge.id)}>
							<Icon icon={Trash2} size={13} />
							<span>Delete arrow</span>
						</Button>
					{/if}
				</div>
			{:else if selectedNode}
				<div class="fi-section">
					<div class="fi-title-row">
						<span class="fi-kicker">{selectedFrame ? 'SCREEN FRAME' : selectedNode.type.toUpperCase()}</span>
						<code class="fi-id">{selectedNode.id}</code>
					</div>

					<Input
						label="Name"
						value={selectedNode.name ?? ''}
						disabled={!editMode}
						oninput={(val) => onupdateNode(selectedNode.id, { name: val })}
					/>

					{#if selectedNode.type === 'text'}
						<Textarea
							label="Copy"
							rows={3}
							value={selectedNode.content ?? ''}
							disabled={!editMode}
							oninput={(val) => onupdateNode(selectedNode.id, { content: val })}
						/>
					{/if}

					{#if selectedFrame}
						<div class="fi-grid-2">
							<Input
								label="X"
								value={numericField(selectedNode.x)}
								disabled={!editMode}
								oninput={(val) => {
									const n = Number(val);
									if (Number.isFinite(n)) onupdateNode(selectedNode.id, { x: Math.round(n) });
								}}
							/>
							<Input
								label="Y"
								value={numericField(selectedNode.y)}
								disabled={!editMode}
								oninput={(val) => {
									const n = Number(val);
									if (Number.isFinite(n)) onupdateNode(selectedNode.id, { y: Math.round(n) });
								}}
							/>
						</div>
					{/if}

					<div class="fi-grid-2">
						<Input
							label="Width"
							value={numericField(selectedNode.width)}
							disabled={!editMode}
							oninput={(val) => {
								const n = Number(val);
								if (Number.isFinite(n) && n >= 40) onupdateNode(selectedNode.id, { width: Math.round(n) });
							}}
						/>
						<Input
							label="Height"
							value={numericField(selectedNode.height)}
							disabled={!editMode}
							oninput={(val) => {
								const n = Number(val);
								if (Number.isFinite(n) && n >= 20) onupdateNode(selectedNode.id, { height: Math.round(n) });
							}}
						/>
					</div>

					{#if typeof selectedNode.fill === 'string'}
						<Select
							label="Fill token"
							value={selectedNode.fill}
							disabled={!editMode}
							options={FILL_OPTIONS}
							onchange={(val) => onupdateNode(selectedNode.id, { fill: val })}
						/>
					{/if}

					{#if selectedFrame}
						<div class="fi-divider"></div>
						<span class="fi-kicker">FLOW SYNC</span>
						<div class="fi-grid-2">
							<Select
								label="State"
								value={selectedFrame.meta.state}
								disabled={!editMode}
								options={STATE_OPTIONS}
								onchange={(val) => onupdateFrameMeta(selectedFrame.id, { state: val as FlowFrameState })}
							/>
							<Select
								label="Viewport"
								value={selectedFrame.meta.viewport}
								disabled={!editMode}
								options={VIEWPORT_OPTIONS}
								onchange={(val) => onupdateFrameMeta(selectedFrame.id, { viewport: val as FlowViewport })}
							/>
						</div>

						<Input
							label="Live route sync"
							value={selectedFrame.meta.liveRoute ?? ''}
							disabled={!editMode}
							placeholder="/register"
							oninput={(val) => onupdateFrameMeta(selectedFrame.id, { liveRoute: val })}
						/>

						{#if selectedFrame.meta.liveRoute}
							<div class="fi-actions-row">
								<Button variant="secondary" size="sm" width="full" onclick={() => ontoggleLiveFrame(selectedFrame.id)}>
									<Icon icon={Eye} size={13} />
									<span>{isLiveFrame ? 'Show .pen vector' : 'Overlay live route'}</span>
								</Button>
								<Button variant="ghost" size="sm" iconOnly ariaLabel="Open live route" href={selectedFrame.meta.liveRoute} target="_blank">
									<Icon icon={ExternalLink} size={13} />
								</Button>
							</div>
						{/if}

						{#if editMode}
							<div class="fi-actions-row">
								<Button variant="secondary" size="sm" width="full" onclick={() => onaddText(selectedFrame.id)}>
									<Icon icon={Plus} size={13} />
									<span>Add text</span>
								</Button>
							</div>
						{/if}
					{/if}

					{#if editMode}
						<Button variant="danger" size="sm" width="full" onclick={() => ondeleteNode(selectedNode.id)}>
							<Icon icon={Trash2} size={13} />
							<span>{selectedFrame ? 'Delete frame' : 'Delete node'}</span>
						</Button>
					{/if}
				</div>
			{:else}
				<div class="fi-section">
					<span class="fi-kicker">CANVAS SUMMARY</span>
					<p class="fi-hint">
						Click any frame, child element, or flow arrow on the canvas to inspect or edit it. Turn on <strong>Edit .pen</strong> to drag frames or wire new arrows.
					</p>
					<div class="fi-meta-box">
						<div><span>Story</span><code>{story.id}</code></div>
						<div><span>Frames</span><code>{scene.frames.length}</code></div>
						<div><span>Flow arrows</span><code>{scene.edges.length}</code></div>
						<div><span>Pen file</span><code>{story.penPath ?? 'unsaved'}</code></div>
					</div>
					<div class="fi-actions-col">
						<Button variant="secondary" size="sm" width="full" onclick={ondownloadPen}>
							<Icon icon={Download} size={13} />
							<span>Download .pen</span>
						</Button>
						<Button variant="ghost" size="sm" width="full" onclick={oncopyPen}>
							<Icon icon={Copy} size={13} />
							<span>Copy .pen JSON</span>
						</Button>
					</div>
				</div>
			{/if}
		{:else if tab === 'story'}
			<div class="fi-section">
				<div class="fi-title-row">
					<span class="fi-kicker">{story.id}</span>
					<Badge tone={story.status === 'shipped' ? 'accent' : story.status === 'building' ? 'warn' : 'violet'}>
						{story.status}
					</Badge>
				</div>
				<h3 class="fi-story-h">{story.title}</h3>
				{#if story.userStory}
					<p class="fi-hint">{story.userStory}</p>
				{/if}

				{#if story.routes.length > 0}
					<div class="fi-block">
						<span class="fi-label">Routes</span>
						<div class="fi-chips">
							{#each story.routes as r (r)}
								<code class="fi-code-chip">{r}</code>
							{/each}
						</div>
					</div>
				{/if}

				{#if story.acceptance.length > 0}
					<div class="fi-block">
						<span class="fi-label">Acceptance</span>
						<ul class="fi-ul">
							{#each story.acceptance as item (item)}
								<li>{item}</li>
							{/each}
						</ul>
					</div>
				{/if}

				{#if story.states.length > 0}
					<div class="fi-block">
						<span class="fi-label">5 Mandatory States</span>
						<div class="fi-state-list">
							{#each story.states as st (st.name)}
								<div class="fi-state-row">
									<strong>{st.name}</strong>
									<span>{st.behaviour}</span>
								</div>
							{/each}
						</div>
					</div>
				{/if}

				{#if story.components.length > 0}
					<div class="fi-block">
						<span class="fi-label">$lib/ui Components</span>
						<div class="fi-chips">
							{#each story.components as comp (comp)}
								<code class="fi-code-chip">{comp.replace(/^src\/lib\/ui\//, '')}</code>
							{/each}
						</div>
					</div>
				{/if}
			</div>
		{:else}
			<div class="fi-section">
				<span class="fi-kicker">NOMI V4 PEN TOKENS ({tokenEntries.length})</span>
				<div class="fi-tokens">
					{#each tokenEntries as [name, token] (name)}
						<div class="fi-token-row">
							<code class="fi-token-name">${name}</code>
							<span class="fi-token-val">{typeof token === 'object' && token && 'value' in token ? String(token.value) : ''}</span>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</div>
</aside>

<style>
	.fi-rail {
		display: flex;
		flex-direction: column;
		width: 296px;
		flex-shrink: 0;
		height: 100%;
		border-left: 1px solid var(--nv-border);
		background: var(--nv-rail);
	}

	.fi-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 10px 12px;
		border-bottom: 1px solid var(--nv-border);
	}

	.fi-body {
		flex: 1;
		overflow-y: auto;
		padding: 14px 12px 24px;
	}

	.fi-section {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.fi-title-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.fi-kicker {
		font-family: var(--font-mono, monospace);
		font-size: 10.5px;
		font-weight: 600;
		letter-spacing: 0.08em;
		color: var(--nv-text-3);
	}

	.fi-id {
		max-width: 150px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--font-mono, monospace);
		font-size: 11px;
		color: var(--nv-text-2);
	}

	.fi-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.fi-label {
		font-size: 12px;
		font-weight: 500;
		color: var(--nv-text-2);
	}

	.fi-grid-2 {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.fi-divider {
		height: 1px;
		background: var(--nv-border);
		margin: 4px 0;
	}

	.fi-meta-box {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px;
		border-radius: var(--nv-r-md);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		font-size: 12px;
	}

	.fi-meta-box > div {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		color: var(--nv-text-3);
	}

	.fi-meta-box code {
		font-family: var(--font-mono, monospace);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
		color: var(--nv-text);
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.fi-actions-row {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.fi-actions-col {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.fi-hint {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--nv-text-2);
	}

	.fi-story-h {
		margin: 0;
		font-size: 14.5px;
		line-height: 1.35;
		font-weight: 600;
		color: var(--nv-text);
	}

	.fi-block {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.fi-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}

	.fi-code-chip {
		padding: 3px 7px;
		border-radius: var(--nv-r-xs);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		font-family: var(--font-mono, monospace);
		font-size: 11px;
		color: var(--nv-text-2);
		overflow-wrap: anywhere;
	}

	.fi-ul {
		margin: 0;
		padding-left: 16px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12.5px;
		line-height: 1.45;
		color: var(--nv-text-2);
	}

	.fi-state-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.fi-state-row {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 8px 10px;
		border-radius: var(--nv-r-sm);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		font-size: 12px;
		line-height: 1.4;
		color: var(--nv-text-2);
	}

	.fi-state-row strong {
		font-size: 11.5px;
		color: var(--nv-text);
	}

	.fi-tokens {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.fi-token-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 6px 8px;
		border-radius: var(--nv-r-xs);
		background: var(--nv-surface);
		border: 1px solid var(--nv-border);
	}

	.fi-token-name,
	.fi-token-val {
		font-family: var(--font-mono, monospace);
		font-size: 11px;
		color: var(--nv-text-2);
	}

	.fi-token-name {
		color: var(--nv-text);
	}

	@media (max-width: 1023px) {
		.fi-rail {
			position: fixed;
			top: var(--nv-topbar-h);
			right: 0;
			bottom: 0;
			z-index: 45;
			width: min(320px, 92vw);
			box-shadow: var(--nv-shadow-float);
		}
	}
</style>
