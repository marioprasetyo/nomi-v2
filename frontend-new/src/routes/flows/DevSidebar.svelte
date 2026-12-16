<script lang="ts">
	import {
		ArrowRight,
		CheckCircle2,
		ChevronDown,
		ChevronRight,
		Code2,
		Download,
		Eye,
		FileCode2,
		Layers,
		Upload,
	} from '@lucide/svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import Badge from '$lib/ui/primitives/Badge.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';
	import { validateNomiPen, type ParsedFlowScene } from '$lib/flows/document';
	import type { FlowStoryRecord, NomiPenNode } from '$lib/flows/types';

	type Props = {
		story: FlowStoryRecord | null;
		scene: ParsedFlowScene | null;
		selectedNodeId: string | null;
		selectedEdgeId: string | null;
		allLive: boolean;
		onselectNode: (nodeId: string) => void;
		onselectEdge: (edgeId: string) => void;
		onexportSvg: () => void;
		ondownloadPen: () => void;
		onimportPen: (rawJson: string) => void;
		ontoggleAllLive: () => void;
	};

	let {
		story,
		scene,
		selectedNodeId,
		selectedEdgeId,
		allLive,
		onselectNode,
		onselectEdge,
		onexportSvg,
		ondownloadPen,
		onimportPen,
		ontoggleAllLive,
	}: Props = $props();

	let collapsedFrames = $state<Record<string, boolean>>({});
	let fileInputEl = $state<HTMLInputElement>();

	const validationErrors = $derived(scene ? validateNomiPen(JSON.stringify(scene.doc)) : []);

	function flattenChildren(nodes: NomiPenNode[], depth = 1): { node: NomiPenNode; depth: number }[] {
		const out: { node: NomiPenNode; depth: number }[] = [];
		for (const n of nodes) {
			out.push({ node: n, depth });
			if (Array.isArray(n.children) && n.children.length > 0) {
				out.push(...flattenChildren(n.children, depth + 1));
			}
		}
		return out;
	}

	async function handleFilePick(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		const text = await file.text();
		onimportPen(text);
		input.value = '';
	}
</script>

<div class="dsb-wrap" data-nv-scroll>
	{#if !story || !scene}
		<p class="dsb-empty">Open any user story with a <code>.pen</code> file to inspect its layers, flow arrows, route files, and SVG exports.</p>
	{:else}
		<section class="dsb-sec">
			<div class="dsb-head">
				<span class="dsb-kicker">SYNC & VALIDATION</span>
				<Badge tone={validationErrors.length === 0 ? 'accent' : 'danger'} dot>
					{validationErrors.length === 0 ? 'Valid .pen' : `${validationErrors.length} issues`}
				</Badge>
			</div>

			<div class="dsb-meta-card">
				<div class="dsb-meta-row">
					<Icon icon={FileCode2} size={13} />
					<code>{story.penPath ?? `docs/ux/flows/${story.id}-${story.slug}.pen`}</code>
				</div>
				{#each story.routeFiles as rf (rf)}
					<div class="dsb-meta-row">
						<Icon icon={Code2} size={13} />
						<code>{rf.replace(/^frontend-new\//, '')}</code>
					</div>
				{/each}
			</div>

			<div class="dsb-actions">
				<Button variant="secondary" size="sm" width="full" onclick={ontoggleAllLive}>
					<Icon icon={Eye} size={13} />
					<span>{allLive ? 'Show .pen vectors' : 'Compare live routes'}</span>
				</Button>
				<div class="dsb-action-row">
					<Button variant="secondary" size="sm" width="full" onclick={() => fileInputEl?.click()}>
						<Icon icon={Upload} size={13} />
						<span>Import .pen</span>
					</Button>
					<Button variant="secondary" size="sm" width="full" onclick={onexportSvg}>
						<Icon icon={Download} size={13} />
						<span>SVG</span>
					</Button>
				</div>
				<Button variant="ghost" size="sm" width="full" onclick={ondownloadPen}>
					<Icon icon={Download} size={13} />
					<span>Download .pen</span>
				</Button>
				<input
					bind:this={fileInputEl}
					type="file"
					accept=".pen,.json,application/json"
					class="dsb-hidden-input"
					onchange={handleFilePick}
				/>
			</div>
		</section>

		<section class="dsb-sec">
			<div class="dsb-head">
				<span class="dsb-kicker">LAYERS ({scene.frames.length})</span>
				<Icon icon={Layers} size={12} />
			</div>

			<div class="dsb-layers">
				{#each scene.doc.children as frame (frame.id)}
					{@const collapsed = !!collapsedFrames[frame.id]}
					{@const kids = flattenChildren(frame.children ?? [])}
					<div class="dsb-layer-group">
						<div class="dsb-layer-row" data-active={selectedNodeId === frame.id}>
							<button
								type="button"
								class="dsb-twisty"
								aria-label={collapsed ? 'Expand frame' : 'Collapse frame'}
								onclick={() => (collapsedFrames = { ...collapsedFrames, [frame.id]: !collapsed })}
							>
								<Icon icon={collapsed ? ChevronRight : ChevronDown} size={12} />
							</button>
							<button type="button" class="dsb-node-btn" onclick={() => onselectNode(frame.id)}>
								<span class="dsb-node-name">{frame.name || frame.id}</span>
								<span class="dsb-node-type">FRAME</span>
							</button>
						</div>

						{#if !collapsed}
							{#each kids as item (item.node.id)}
								<div class="dsb-layer-row" data-active={selectedNodeId === item.node.id} style={`padding-left: ${12 + item.depth * 10}px;`}>
									<button type="button" class="dsb-node-btn" onclick={() => onselectNode(item.node.id)}>
										<span class="dsb-node-name">{item.node.name || item.node.content || item.node.id}</span>
										<span class="dsb-node-type">{item.node.type.toUpperCase()}</span>
									</button>
								</div>
							{/each}
						{/if}
					</div>
				{/each}
			</div>
		</section>

		<section class="dsb-sec">
			<div class="dsb-head">
				<span class="dsb-kicker">FLOW ARROWS ({scene.edges.length})</span>
				<Icon icon={ArrowRight} size={12} />
			</div>

			<div class="dsb-edges">
				{#each scene.edges as edge (edge.id)}
					<button
						type="button"
						class="dsb-edge-row"
						data-active={selectedEdgeId === edge.id}
						onclick={() => onselectEdge(edge.id)}
					>
						<span class="dsb-edge-dot" data-kind={edge.kind} aria-hidden="true"></span>
						<span class="dsb-edge-lbl">{edge.label || 'Transition'}</span>
						<span class="dsb-edge-kind">{edge.kind}</span>
					</button>
				{:else}
					<p class="dsb-none">No flow arrows yet.</p>
				{/each}
			</div>
		</section>

		{#if story.components.length > 0}
			<section class="dsb-sec">
				<div class="dsb-head">
					<span class="dsb-kicker">$LIB/UI COMPONENTS</span>
					<Icon icon={CheckCircle2} size={12} />
				</div>
				<div class="dsb-comps">
					{#each story.components as comp (comp)}
						<a href="/ds" class="dsb-comp-chip">{comp.replace(/^src\/lib\/ui\//, '')}</a>
					{/each}
				</div>
			</section>
		{/if}
	{/if}
</div>

<style>
	.dsb-wrap {
		flex: 1;
		overflow-y: auto;
		padding: 12px 10px 28px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.dsb-empty,
	.dsb-none {
		margin: 0;
		padding: 8px 4px;
		font-size: 12px;
		line-height: 1.5;
		color: var(--nv-text-3);
	}

	.dsb-empty code {
		font-family: var(--font-mono, monospace);
		color: var(--nv-text-2);
	}

	.dsb-sec {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.dsb-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		color: var(--nv-text-3);
	}

	.dsb-kicker {
		font-family: var(--font-mono, monospace);
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.08em;
		color: var(--nv-text-3);
	}

	.dsb-meta-card {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 8px 10px;
		border-radius: var(--nv-r-sm);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
	}

	.dsb-meta-row {
		display: flex;
		align-items: center;
		gap: 6px;
		color: var(--nv-text-3);
	}

	.dsb-meta-row code {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-family: var(--font-mono, monospace);
		font-size: 10.5px;
		color: var(--nv-text-2);
	}

	.dsb-actions {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.dsb-action-row {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 6px;
	}

	.dsb-hidden-input {
		display: none;
	}

	.dsb-layers,
	.dsb-edges {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.dsb-layer-group {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.dsb-layer-row {
		display: flex;
		align-items: center;
		gap: 2px;
		min-height: 26px;
		padding-inline: 4px;
		border-radius: var(--nv-r-xs);
		color: var(--nv-text-2);
	}

	.dsb-layer-row[data-active='true'] {
		background: var(--nv-accent-soft);
		color: var(--nv-accent-text);
	}

	@media (hover: hover) {
		.dsb-layer-row:hover {
			background: var(--nv-surface-hover);
		}
	}

	.dsb-twisty {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 18px;
		height: 18px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--nv-text-3);
		cursor: pointer;
	}

	.dsb-node-btn {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		flex: 1;
		min-width: 0;
		padding: 3px 4px;
		border: 0;
		background: transparent;
		color: inherit;
		font-size: 11.5px;
		text-align: left;
		cursor: pointer;
	}

	.dsb-node-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.dsb-node-type {
		flex-shrink: 0;
		font-family: var(--font-mono, monospace);
		font-size: 9px;
		color: var(--nv-text-3);
	}

	.dsb-edge-row {
		display: flex;
		align-items: center;
		gap: 7px;
		width: 100%;
		min-height: 28px;
		padding: 4px 8px;
		border: 0;
		border-radius: var(--nv-r-xs);
		background: transparent;
		color: var(--nv-text-2);
		font-size: 11.5px;
		text-align: left;
		cursor: pointer;
	}

	.dsb-edge-row[data-active='true'] {
		background: var(--nv-accent-soft);
		color: var(--nv-accent-text);
	}

	@media (hover: hover) {
		.dsb-edge-row:hover {
			background: var(--nv-surface-hover);
		}
	}

	.dsb-edge-dot {
		width: 6px;
		height: 6px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-accent);
		flex-shrink: 0;
	}

	.dsb-edge-dot[data-kind='error'] {
		background: var(--nv-danger);
	}

	.dsb-edge-dot[data-kind='branch'] {
		background: var(--nv-info);
	}

	.dsb-edge-lbl {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.dsb-edge-kind {
		font-family: var(--font-mono, monospace);
		font-size: 9.5px;
		color: var(--nv-text-3);
	}

	.dsb-comps {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.dsb-comp-chip {
		padding: 3px 7px;
		border-radius: var(--nv-r-xs);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		font-family: var(--font-mono, monospace);
		font-size: 10.5px;
		color: var(--nv-text-2);
		text-decoration: none;
	}

	@media (hover: hover) {
		.dsb-comp-chip:hover {
			border-color: var(--nv-border-strong);
			color: var(--nv-accent-text);
		}
	}
</style>
