<script lang="ts">
	import { Camera, Copy, Download, ExternalLink, Eye, Trash2, X } from '@lucide/svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import Badge from '$lib/ui/primitives/Badge.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';
	import Input from '$lib/ui/primitives/Input.svelte';
	import Segmented from '$lib/ui/primitives/Segmented.svelte';
	import Select from '$lib/ui/primitives/Select.svelte';
	import Textarea from '$lib/ui/primitives/Textarea.svelte';
	import type { ParsedFlowScene } from '$lib/flows/document';
	import type {
		FlowEdge,
		FlowEdgeKind,
		FlowEdgeSide,
		FlowFrame,
		FlowFrameState,
		FlowStoryRecord,
		FlowViewport,
	} from '$lib/flows/types';

	type Props = {
		story: FlowStoryRecord;
		scene: ParsedFlowScene;
		editMode: boolean;
		selectedFrameId: string | null;
		selectedEdgeId: string | null;
		liveFrameIds: string[];
		onclose: () => void;
		onupdateFrame: (frameId: string, patch: Partial<FlowFrame>) => void;
		onupdateEdge: (edgeId: string, patch: Partial<FlowEdge>) => void;
		ondeleteEdge: (edgeId: string) => void;
		ondeleteFrame: (frameId: string) => void;
		ontoggleLiveFrame: (frameId: string) => void;
		ondownloadFlow: () => void;
		oncopyFlow: () => void;
	};

	let {
		story,
		scene,
		editMode,
		selectedFrameId,
		selectedEdgeId,
		liveFrameIds,
		onclose,
		onupdateFrame,
		onupdateEdge,
		ondeleteEdge,
		ondeleteFrame,
		ontoggleLiveFrame,
		ondownloadFlow,
		oncopyFlow,
	}: Props = $props();

	let tab = $state<'inspect' | 'story' | 'captures'>('inspect');

	const selectedEdge = $derived(selectedEdgeId ? scene.edges.find((e) => e.id === selectedEdgeId) ?? null : null);
	const selectedFrame = $derived(selectedFrameId ? scene.frames.find((f) => f.id === selectedFrameId) ?? null : null);
	const isLiveFrame = $derived(selectedFrame ? liveFrameIds.includes(selectedFrame.id) : false);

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
				{ value: 'captures', label: 'Shots' },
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
						<div><span>From</span><code>{selectedEdge.fromFrameId}</code></div>
						<div><span>To</span><code>{selectedEdge.toFrameId}</code></div>
					</div>

					{#if editMode}
						<Button variant="danger" size="sm" width="full" onclick={() => ondeleteEdge(selectedEdge.id)}>
							<Icon icon={Trash2} size={13} />
							<span>Delete arrow</span>
						</Button>
					{/if}
				</div>
			{:else if selectedFrame}
				<div class="fi-section">
					<div class="fi-title-row">
						<span class="fi-kicker">SCREEN FRAME</span>
						<code class="fi-id">{selectedFrame.id}</code>
					</div>

					<Input
						label="Name"
						value={selectedFrame.name}
						disabled={!editMode}
						oninput={(val) => onupdateFrame(selectedFrame.id, { name: val })}
					/>

					<Textarea
						label="Caption"
						rows={2}
						value={selectedFrame.caption ?? ''}
						disabled={!editMode}
						oninput={(val) => onupdateFrame(selectedFrame.id, { caption: val })}
					/>

					<div class="fi-grid-2">
						<Input
							label="X"
							value={numericField(selectedFrame.x)}
							disabled={!editMode}
							oninput={(val) => {
								const n = Number(val);
								if (Number.isFinite(n)) onupdateFrame(selectedFrame.id, { x: Math.round(n) });
							}}
						/>
						<Input
							label="Y"
							value={numericField(selectedFrame.y)}
							disabled={!editMode}
							oninput={(val) => {
								const n = Number(val);
								if (Number.isFinite(n)) onupdateFrame(selectedFrame.id, { y: Math.round(n) });
							}}
						/>
					</div>

					<div class="fi-grid-2">
						<Input
							label="Width"
							value={numericField(selectedFrame.width)}
							disabled={!editMode}
							oninput={(val) => {
								const n = Number(val);
								if (Number.isFinite(n) && n >= 240) onupdateFrame(selectedFrame.id, { width: Math.round(n) });
							}}
						/>
						<Input
							label="Height"
							value={numericField(selectedFrame.height)}
							disabled={!editMode}
							oninput={(val) => {
								const n = Number(val);
								if (Number.isFinite(n) && n >= 200) onupdateFrame(selectedFrame.id, { height: Math.round(n) });
							}}
						/>
					</div>

					<div class="fi-divider"></div>
					<span class="fi-kicker">SCREEN STATE & SYNC</span>
					<div class="fi-grid-2">
						<Select
							label="State"
							value={selectedFrame.state}
							disabled={!editMode}
							options={STATE_OPTIONS}
							onchange={(val) => onupdateFrame(selectedFrame.id, { state: val as FlowFrameState })}
						/>
						<Select
							label="Viewport"
							value={selectedFrame.viewport}
							disabled={!editMode}
							options={VIEWPORT_OPTIONS}
							onchange={(val) => onupdateFrame(selectedFrame.id, { viewport: val as FlowViewport })}
						/>
					</div>

					<Input
						label="Live route"
						value={selectedFrame.liveRoute ?? ''}
						disabled={!editMode}
						placeholder="/sign-in"
						oninput={(val) => onupdateFrame(selectedFrame.id, { liveRoute: val })}
					/>

					<div class="fi-meta-box">
						<div>
							<span>Dark capture</span>
							<code>{selectedFrame.captures?.dark ? 'Captured' : 'Pending'}</code>
						</div>
						<div>
							<span>Light capture</span>
							<code>{selectedFrame.captures?.light ? 'Captured' : 'Pending'}</code>
						</div>
					</div>

					{#if selectedFrame.liveRoute}
						<div class="fi-actions-row">
							<Button variant="secondary" size="sm" width="full" onclick={() => ontoggleLiveFrame(selectedFrame.id)}>
								<Icon icon={Eye} size={13} />
								<span>{isLiveFrame ? 'Show screenshot' : 'Overlay live route'}</span>
							</Button>
							<Button variant="ghost" size="sm" iconOnly ariaLabel="Open live route" href={selectedFrame.liveRoute} target="_blank">
								<Icon icon={ExternalLink} size={13} />
							</Button>
						</div>
					{/if}

					{#if editMode}
						<Button variant="danger" size="sm" width="full" onclick={() => ondeleteFrame(selectedFrame.id)}>
							<Icon icon={Trash2} size={13} />
							<span>Delete frame</span>
						</Button>
					{/if}
				</div>
			{:else}
				<div class="fi-section">
					<span class="fi-kicker">FLOW SUMMARY</span>
					<p class="fi-hint">
						Click any screen or flow arrow on the canvas to inspect it. Turn on <strong>Edit flow</strong> to reposition screens or wire new arrows.
					</p>
					<div class="fi-meta-box">
						<div><span>Story</span><code>{story.id}</code></div>
						<div><span>Screens</span><code>{scene.frames.length}</code></div>
						<div><span>Captured</span><code>{scene.capturedCount}/{scene.frames.length}</code></div>
						<div><span>Flow arrows</span><code>{scene.edges.length}</code></div>
						<div><span>Manifest</span><code>{story.flowPath ?? 'unsaved'}</code></div>
					</div>
					<div class="fi-actions-col">
						<Button variant="secondary" size="sm" width="full" onclick={ondownloadFlow}>
							<Icon icon={Download} size={13} />
							<span>Download .flow.json</span>
						</Button>
						<Button variant="ghost" size="sm" width="full" onclick={oncopyFlow}>
							<Icon icon={Copy} size={13} />
							<span>Copy .flow.json</span>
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
				<div class="fi-title-row">
					<span class="fi-kicker">LIVE SCREEN CAPTURES</span>
					<Badge tone={scene.capturedCount > 0 ? 'accent' : 'neutral'}>
						{scene.capturedCount}/{scene.frames.length}
					</Badge>
				</div>
				<p class="fi-hint">
					Screenshots are captured directly from the live v4 app via <code>npm run flows:snap</code> and committed under <code>docs/ux/flows/captures/</code>.
				</p>
				<div class="fi-captures">
					{#each scene.frames as frame (frame.id)}
						<div class="fi-cap-row">
							<div class="fi-cap-top">
								<Icon icon={Camera} size={12} />
								<strong>{frame.name}</strong>
							</div>
							<div class="fi-cap-modes">
								<Badge tone={frame.captures?.dark ? 'accent' : 'neutral'}>
									{frame.captures?.dark ? 'Dark ✓' : 'Dark —'}
								</Badge>
								<Badge tone={frame.captures?.light ? 'accent' : 'neutral'}>
									{frame.captures?.light ? 'Light ✓' : 'Light —'}
								</Badge>
								<span class="fi-cap-dim">{frame.width}×{frame.height}</span>
							</div>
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

	.fi-hint code {
		padding: 1px 4px;
		border-radius: var(--nv-r-xs);
		background: var(--nv-surface-2);
		font-family: var(--font-mono, monospace);
		font-size: 11px;
		color: var(--nv-text);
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

	.fi-state-list,
	.fi-captures {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.fi-state-row,
	.fi-cap-row {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 8px 10px;
		border-radius: var(--nv-r-sm);
		border: 1px solid var(--nv-border);
		background: var(--nv-surface);
		font-size: 12px;
		line-height: 1.4;
		color: var(--nv-text-2);
	}

	.fi-state-row strong,
	.fi-cap-top strong {
		font-size: 11.5px;
		color: var(--nv-text);
	}

	.fi-cap-top {
		display: flex;
		align-items: center;
		gap: 6px;
		color: var(--nv-text-3);
	}

	.fi-cap-modes {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.fi-cap-dim {
		margin-inline-start: auto;
		font-family: var(--font-mono, monospace);
		font-size: 10.5px;
		color: var(--nv-text-3);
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
