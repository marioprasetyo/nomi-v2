<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '@lucide/svelte';
	import Icon from '$lib/ds/foundations/Icon.svelte';

	type Props = {
		open?: boolean;
		title: string;
		size?: 'sm' | 'md' | 'lg';
		onclose?: () => void;
		children: Snippet;
		footer?: Snippet;
	};

	let {
		open = $bindable(false),
		title,
		size = 'md',
		onclose,
		children,
		footer,
	}: Props = $props();

	const titleId = $props.id();

	function close() {
		open = false;
		onclose?.();
	}

	function onkeydown(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			event.preventDefault();
			close();
		}
	}
</script>

<svelte:window {onkeydown} />

{#if open}
	<div
		class="nv-dlg-backdrop"
		role="presentation"
		onpointerdown={(e) => e.target === e.currentTarget && close()}
	>
		<div
			class="nv-dlg-panel"
			data-size={size}
			role="dialog"
			aria-modal="true"
			aria-labelledby={titleId}
			tabindex="-1"
		>
			<div class="nv-dlg-grab-wrap" aria-hidden="true">
				<span class="nv-dlg-grab"></span>
			</div>
			<div class="nv-dlg-head">
				<h2 id={titleId} class="nv-dlg-title">{title}</h2>
				<button type="button" class="nv-dlg-close" aria-label="Close dialog" onclick={close}>
					<Icon icon={X} size={16} />
				</button>
			</div>
			<div class="nv-dlg-body" data-nv-scroll>
				{@render children()}
			</div>
			{#if footer}
				<div class="nv-dlg-foot">
					{@render footer()}
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.nv-dlg-backdrop {
		position: fixed;
		inset: 0;
		z-index: 80;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		background: oklch(0 0 0 / 0.48);
		backdrop-filter: blur(6px);
		transition: opacity var(--nv-dur-base) var(--nv-ease-out);
	}

	.nv-dlg-panel {
		container-type: inline-size;
		display: flex;
		width: 100%;
		max-height: 85dvh;
		flex-direction: column;
		overflow: hidden;
		border-radius: var(--nv-r-xl);
		border: 1px solid var(--nv-border-strong);
		background: var(--nv-elevated);
		color: var(--nv-text);
		box-shadow: var(--nv-shadow-float);
		transition: opacity var(--nv-dur-menu) var(--nv-ease-out), transform var(--nv-dur-menu) var(--nv-ease-out);
	}

	@media (prefers-reduced-motion: no-preference) {
		@starting-style {
			.nv-dlg-backdrop {
				opacity: 0;
			}

			.nv-dlg-panel {
				opacity: 0;
				transform: scale(0.97) translateY(6px);
			}
		}
	}

	.nv-dlg-panel[data-size='sm'] {
		max-width: 380px;
	}

	.nv-dlg-panel[data-size='md'] {
		max-width: 480px;
	}

	.nv-dlg-panel[data-size='lg'] {
		max-width: 600px;
	}

	.nv-dlg-grab-wrap {
		display: none;
	}

	.nv-dlg-grab {
		display: block;
		width: 36px;
		height: 4px;
		border-radius: var(--nv-r-pill);
		background: var(--nv-border-strong);
	}

	.nv-dlg-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 15px 20px;
		border-bottom: 1px solid var(--nv-border);
	}

	.nv-dlg-title {
		margin: 0;
		font-size: var(--nv-text-title);
		font-weight: 600;
		line-height: 1.3;
		letter-spacing: -0.01em;
		color: var(--nv-text);
		text-wrap: balance;
	}

	.nv-dlg-close {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		margin-inline-end: -4px;
		border-radius: var(--nv-r-sm);
		border: 0;
		background: transparent;
		color: var(--nv-text-3);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition: background var(--nv-dur-fast) ease, color var(--nv-dur-fast) ease, transform var(--nv-dur-fast) var(--nv-ease-out);
	}

	.nv-dlg-close:active {
		transform: scale(0.94);
	}

	@media (hover: hover) and (pointer: fine) {
		.nv-dlg-close:hover {
			background: var(--nv-surface-hover);
			color: var(--nv-text);
		}
	}

	.nv-dlg-body {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 18px 20px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.nv-dlg-foot {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 8px;
		padding: 12px 20px;
		border-top: 1px solid var(--nv-border);
		background: var(--nv-rail);
	}

	@media (max-width: 640px) {
		.nv-dlg-backdrop {
			align-items: flex-end;
			padding: 0;
		}

		.nv-dlg-panel[data-size='sm'],
		.nv-dlg-panel[data-size='md'],
		.nv-dlg-panel[data-size='lg'] {
			max-width: 100%;
			border-radius: 20px 20px 0 0;
			border-bottom: 0;
		}

		.nv-dlg-grab-wrap {
			display: flex;
			justify-content: center;
			padding: 10px 0 2px;
		}

		.nv-dlg-head {
			padding: 10px 16px 14px;
		}

		.nv-dlg-body {
			padding: 16px;
		}

		.nv-dlg-foot {
			padding: 12px 16px max(16px, env(safe-area-inset-bottom, 0px));
		}

		.nv-dlg-foot :global(.nv-btn) {
			min-height: 44px;
			font-size: var(--nv-text-control);
			border-radius: var(--nv-r-md);
		}

		.nv-dlg-close {
			width: 38px;
			height: 38px;
		}
	}
</style>
