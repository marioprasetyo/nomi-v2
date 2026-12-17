<script lang="ts">
	import {
		ArrowRight,
		Camera,
		CheckCircle2,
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
	import { validateNomiFlow, type ParsedFlowScene } from '$lib/flows/document';
	import type { FlowStoryRecord } from '$lib/flows/types';

	type Props = {
		story: FlowStoryRecord | null;
		scene: ParsedFlowScene | null;
		selectedFrameId: string | null;
		selectedEdgeId: string | null;
		allLive: boolean;
		onselectFrame: (frameId: string) => void;
		onselectEdge: (edgeId: string) => void;
		ondownloadFlow: () => void;
		onimportFlow: (rawJson: string) => void;
		ontoggleAllLive: () => void;
	};

	let {
		story,
		scene,
		selectedFrameId,
		selectedEdgeId,
		allLive,
		onselectFrame,
		onselectEdge,
		ondownloadFlow,
		onimportFlow,
		ontoggleAllLive,
	}: Props = $props();

	let fileInputEl = $state<HTMLInputElement>();

	const validationErrors = $derived(scene ? validateNomiFlow(JSON.stringify(scene.doc)) : []);

	async function handleFilePick(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		const text = await file.text();
		onimportFlow(text);
		input.value = '';
	}
</script>

<div class="dsb-wrap" data-nv-scroll>
	{#if !story || !scene}
		<p class="dsb-empty">Open any user story with a <code>.flow.json</code> manifest to inspect its captured screens, flow arrows, and route files.</p>
	{:else}
		<section class="dsb-sec">
			<div class="dsb-head">
				<span class="dsb-kicker">SYNC & VALIDATION</span>
				<Badge tone={validationErrors.length === 0 ? 'accent' : 'danger'} dot>
					{validationErrors.length === 0 ? 'Valid flow' : `${validationErrors.length} issues`}
				</Badge>
			</div>

			<div class="dsb-meta-card">
				<div class="dsb-meta-row">
					<Icon icon={FileCode2} size={13} />
					<code>{story.flowPath ?? `docs/ux/flows/${story.id}-${story.slug}.flow.json`}</code>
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
					<span>{allLive ? 'Show screenshots' : 'Compare live routes'}</span>
				</Button>
				<div class="dsb-action-row">
					<Button variant="secondary" size="sm" width="full" onclick={() => fileInputEl?.click()}>
						<Icon icon={Upload} size={13} />
						<span>Import</span>
					</Button>
					<Button variant="secondary" size="sm" width="full" onclick={ondownloadFlow}>
						<Icon icon={Download} size={13} />
						<span>Export</span>
					</Button>
				</div>
				<input
					bind:this={fileInputEl}
					type="file"
					accept=".json,application/json"
					class="dsb-hidden-input"
					onchange={handleFilePick}
				/>
			</div>
		</section>

		<section class="dsb-sec">
			<div class="dsb-head">
				<span class="dsb-kicker">SCREENS ({scene.frames.length})</span>
				<Icon icon={Layers} size={12} />
			</div>

			<div class="dsb-layers">
				{#each scene.frames as frame (frame.id)}
					{@const hasShot = Boolean(frame.captures?.dark || frame.captures?.light)}
					<button
						type="button"
						class="dsb-layer-row"
						data-active={selectedFrameId === frame.id}
						onclick={() => onselectFrame(frame.id)}
					>
						<Icon icon={Camera} size={12} />
						<span class="dsb-node-name">{frame.name}</span>
						<span class="dsb-node-type" data-shot={hasShot}>{hasShot ? 'SHOT' : 'SPEC'}</span>
					</button>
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

	.dsb-layer-row {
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

	.dsb-layer-row[data-active='true'] {
		background: var(--nv-accent-soft);
		color: var(--nv-accent-text);
	}

	@media (hover: hover) {
		.dsb-layer-row:hover {
			background: var(--nv-surface-hover);
		}
	}

	.dsb-node-name {
		min-width: 0;
		flex: 1;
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

	.dsb-node-type[data-shot='true'] {
		color: var(--nv-accent-text);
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
