<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ArrowLeft, Check } from '@lucide/svelte';
	import Mascot from '$lib/ds/agents/Mascot.svelte';
	import type { CrewId } from '$lib/ds/agents/crew';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import Button from '../primitives/Button.svelte';

	export type AuthShellMember = { agent: CrewId; name: string; role: string };

	type Props = {
		layout: 'split' | 'centered' | 'steps';
		homeHref: string;
		homeLabel: string;
		valueLine?: string;
		crewTitle?: string;
		points?: string[];
		crew?: AuthShellMember[];
		progress?: { step: number; total: number; label: string };
		back?: { href: string; label: string };
		previewLabel?: string;
		top?: Snippet;
		footer?: Snippet;
		actions?: Snippet;
		preview?: Snippet;
		children: Snippet;
	};

	let { layout, homeHref, homeLabel, valueLine, crewTitle, points = [], crew = [], progress, back, previewLabel, top, footer, actions, preview, children }: Props = $props();

	const split = $derived(layout === 'split' && Boolean(valueLine));
	const steps = $derived(layout === 'steps');
	const frame = $derived(split ? 'split' : steps ? 'steps' : 'centered');
	const filled = $derived(progress ? Math.min(1, Math.max(0, progress.step / progress.total)) : 1);
</script>

{#snippet home()}
	<a class="as-home" href={homeHref} aria-label={homeLabel}>
		<Mascot agent="nomi" size={20} live={false} />
		<span aria-hidden="true">Nomi</span>
	</a>
{/snippet}

{#snippet pointList(where: 'side' | 'lead')}
	{#if points.length}
		<ul class="as-points" data-where={where}>
			{#each points as point (point)}
				<li class="as-point">
					<span class="as-check" aria-hidden="true"><Icon icon={Check} size={14} /></span>
					<span>{point}</span>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<div class="as-root">
	<div class="as-frame" data-layout={frame}>
		{#if split}
			<aside class="as-sheet as-side-sheet" aria-label={crewTitle}>
				<div class="as-aura" data-nv-aura-backdrop aria-hidden="true"></div>
				<div class="as-corner">{@render home()}</div>
				<div class="as-side">
					<div class="as-mark">
						<span class="as-glow" data-nv-aura-halo aria-hidden="true"></span>
						<Mascot agent="nomi" size={96} />
					</div>
					<p class="as-value">{valueLine}</p>
					{@render pointList('side')}
					{#if crew.length}
						<div class="as-crew-block">
							{#if crewTitle}<p class="as-crew-title">{crewTitle}</p>{/if}
							<ul class="as-crew">
								{#each crew as member (member.agent)}
									<li class="as-member">
										<Mascot agent={member.agent} size={32} live={false} />
										<span class="as-name">{member.name}</span>
										<span class="as-role">{member.role}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</div>
			</aside>
		{/if}

		<div class="as-sheet">
			<div class="as-corner">
				<div class="as-main-home">{@render home()}</div>
				{#if top}
					<div class="as-top">{@render top()}</div>
				{/if}
			</div>
			<main class="as-body">
				<div class="as-column">
					{#if split}
						<div class="as-lead">
							<p class="as-lead-value">{valueLine}</p>
							{@render pointList('lead')}
						</div>
					{/if}
					{@render children()}
				</div>
			</main>
			{#if steps}
				{#if progress || actions}
					<div class="as-bar">
						<div class="as-bar-inner">
							{#if progress}
								<div class="as-progress">
									{#if back}
										<Button variant="ghost" size="sm" iconOnly ariaLabel={back.label} href={back.href}><Icon icon={ArrowLeft} size={16} /></Button>
									{/if}
									<div class="as-track" aria-hidden="true"><span class="as-fill" style:--as-filled={filled}></span></div>
									<p class="as-step">{progress.label}</p>
								</div>
							{/if}
							{#if actions}<div class="as-actions">{@render actions()}</div>{/if}
						</div>
					</div>
				{/if}
			{:else if footer}
				<footer class="as-foot">
					<div class="as-foot-inner">{@render footer()}</div>
				</footer>
			{/if}
		</div>

		{#if steps && preview}
			<aside class="as-sheet as-preview-sheet" aria-label={previewLabel}>
				<div class="as-aura" data-nv-aura-backdrop aria-hidden="true"></div>
				<div class="as-preview">{@render preview()}</div>
			</aside>
		{/if}
	</div>
</div>

<style>
	.as-root {
		display: flex;
		min-height: 100svh;
		flex-direction: column;
		container: auth / inline-size;
		color: var(--nv-text);
	}

	.as-frame {
		display: flex;
		flex: 1;
		gap: var(--nv-shell-inset);
		padding: var(--nv-shell-inset);
		background: var(--nv-rail);
	}

	.as-sheet {
		position: relative;
		isolation: isolate;
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		overflow: clip;
		border-radius: var(--nv-r-lg);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-surface);
	}

	.as-side-sheet {
		display: none;
		background: var(--nv-bg);
	}

	.as-aura {
		position: absolute;
		inset: 0;
		z-index: -1;
		opacity: var(--nv-aura-wash-opacity);
		pointer-events: none;
	}

	.as-corner {
		display: flex;
		min-height: 56px;
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding-block-start: env(safe-area-inset-top);
		padding-inline: 16px 8px;
	}

	.as-main-home {
		display: contents;
	}

	.as-home {
		display: inline-flex;
		min-height: 44px;
		flex-shrink: 0;
		align-items: center;
		gap: 8px;
		color: var(--nv-text);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
	}

	.as-top {
		display: flex;
		align-items: center;
		gap: 2px;
		margin-inline-start: auto;
	}

	.as-body {
		display: flex;
		min-height: 0;
		flex: 1;
		align-items: center;
		justify-content: center;
		padding: 16px clamp(16px, 4cqi, 40px) 32px;
	}

	.as-column {
		display: flex;
		width: 100%;
		max-width: 380px;
		flex-direction: column;
		gap: 24px;
	}

	.as-lead {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
	}

	.as-lead-value {
		max-width: min(26ch, 100%);
		margin: 0;
		overflow-wrap: break-word;
		font-size: 20px;
		font-weight: 600;
		line-height: 1.25;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}

	.as-foot {
		display: flex;
		flex-shrink: 0;
		justify-content: center;
		padding: 8px clamp(16px, 4cqi, 40px) calc(12px + env(safe-area-inset-bottom));
		color: var(--nv-text-3);
		font-size: 13px;
	}

	.as-foot-inner {
		width: 100%;
		max-width: 380px;
	}

	.as-frame[data-layout='centered'] .as-foot-inner {
		display: flex;
		justify-content: center;
	}

	.as-frame[data-layout='steps'] .as-column {
		max-width: 480px;
	}

	.as-frame[data-layout='steps'] .as-body {
		justify-content: flex-start;
		padding-inline: clamp(16px, 6cqi, 64px);
	}

	.as-bar {
		position: sticky;
		bottom: 0;
		z-index: 1;
		flex-shrink: 0;
		padding: 12px clamp(16px, 6cqi, 64px) calc(12px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--nv-border);
		background: var(--nv-surface);
	}

	.as-bar-inner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 24px;
	}

	.as-progress {
		display: flex;
		min-width: 0;
		flex: 1 1 200px;
		max-width: 320px;
		align-items: center;
		gap: 12px;
	}

	.as-track {
		height: 4px;
		min-width: 48px;
		flex: 1;
		overflow: hidden;
		border-radius: var(--nv-r-pill);
		background: var(--nv-surface-2);
	}

	.as-fill {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--nv-accent);
		transform: scaleX(var(--as-filled));
		transform-origin: left center;
		transition: transform var(--nv-dur-base) var(--nv-ease-out);
	}

	:global([dir='rtl']) .as-fill {
		transform-origin: right center;
	}

	.as-step {
		flex-shrink: 0;
		margin: 0;
		color: var(--nv-text-3);
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}

	.as-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 8px;
		margin-inline-start: auto;
	}

	.as-preview-sheet {
		display: none;
		background: var(--nv-bg);
	}

	.as-preview {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		padding: 48px clamp(24px, 4cqi, 56px);
	}

	.as-side {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
		justify-content: center;
		padding: 16px clamp(24px, 4cqi, 56px) 72px;
	}

	.as-mark {
		position: relative;
		display: inline-flex;
		align-self: flex-start;
		margin-block-end: 24px;
		margin-inline-start: -6px;
	}

	.as-glow {
		position: absolute;
		inset: -34px;
		z-index: -1;
		border-radius: var(--nv-r-pill);
		opacity: 0.4;
		pointer-events: none;
	}

	.as-value {
		max-width: 22ch;
		margin: 0;
		overflow-wrap: break-word;
		font-size: clamp(24px, 2.4cqi, 30px);
		font-weight: 600;
		line-height: 1.2;
		letter-spacing: -0.025em;
		text-wrap: balance;
	}

	.as-points {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 20px;
		margin: 0;
		padding: 0;
		color: var(--nv-text-2);
		font-size: 14px;
		list-style: none;
	}

	.as-points[data-where='side'] {
		margin-block-start: 20px;
	}

	.as-points[data-where='lead'] {
		justify-content: center;
	}

	.as-point {
		display: inline-flex;
		max-width: 100%;
		align-items: center;
		gap: 6px;
		overflow-wrap: anywhere;
	}

	.as-check {
		display: inline-flex;
		flex-shrink: 0;
		color: var(--nv-accent-text);
	}

	.as-crew-block {
		display: flex;
		flex-direction: column;
		gap: 14px;
		margin-block-start: 40px;
	}

	.as-crew-title {
		margin: 0;
		color: var(--nv-text-2);
		font-size: 13px;
		font-weight: 500;
	}

	.as-crew {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 28px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.as-member {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: flex-start;
	}

	.as-name {
		margin-block-start: 8px;
		font-size: 13.5px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}

	.as-role {
		color: var(--nv-accent-text);
		font-size: 12.5px;
		font-weight: 500;
	}

	@container auth (max-width: 768px) {
		.as-frame {
			padding: 0;
		}

		.as-sheet {
			border: 0;
			border-radius: 0;
		}

		.as-body {
			align-items: flex-start;
			padding-block: 12px 32px;
		}
	}

	@container auth (max-width: 639px) {
		.as-points[data-where='lead'] {
			display: none;
		}

		.as-progress {
			max-width: none;
			flex-basis: 100%;
		}

		.as-actions {
			width: 100%;
		}

		.as-actions > :global(*) {
			flex: 1 1 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.as-fill {
			transition: none;
		}
	}

	@container auth (min-width: 1024px) {
		.as-frame[data-layout='split'] .as-side-sheet {
			display: flex;
		}

		.as-frame[data-layout='split'] .as-main-home {
			display: none;
		}

		.as-frame[data-layout='steps'] .as-preview-sheet {
			position: sticky;
			top: var(--nv-shell-inset);
			display: flex;
			height: calc(100svh - 2 * var(--nv-shell-inset));
			align-self: flex-start;
		}

		.as-frame[data-layout='steps'] .as-bar {
			border-top: 0;
		}

		.as-lead {
			display: none;
		}
	}
</style>
