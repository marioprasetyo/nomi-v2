import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import '$lib/ui/tokens.css';
import PromptComposer from './PromptComposer.svelte';

function inRoot(): HTMLElement {
	const host = document.createElement('div');
	host.setAttribute('data-nv-root', '');
	host.style.width = '100%';
	host.style.maxWidth = '680px';
	document.body.append(host);
	return host;
}

describe('PromptComposer', () => {
	it('switches CTA label across App, Deck, and Chat modes and preserves draft when clearOnSubmit is false', async () => {
		const onsubmit = vi.fn();
		await render(PromptComposer, {
			target: inRoot(),
			props: { clearOnSubmit: false, onsubmit },
		});

		await expect.element(page.getByRole('button', { name: 'Ask Nomi' })).toBeDisabled();
		await page.getByRole('radio', { name: 'App' }).click();
		await expect.element(page.getByRole('button', { name: 'Build app' })).toBeVisible();
		await page.getByRole('radio', { name: 'Deck' }).click();
		await expect.element(page.getByRole('button', { name: 'Create deck' })).toBeVisible();

		const field = page.getByRole('textbox', { name: 'Prompt' });
		await userEvent.fill(field, 'Kasir kopi QRIS');
		await page.getByRole('button', { name: 'Create deck' }).click();

		expect(onsubmit).toHaveBeenCalledWith({ text: 'Kasir kopi QRIS', mode: 'presentation' });
		await expect.element(field).toHaveValue('Kasir kopi QRIS');
	});

	it('respects enterSends=false so Enter inserts a newline without submitting', async () => {
		const onsubmit = vi.fn();
		await render(PromptComposer, {
			target: inRoot(),
			props: { enterSends: false, onsubmit },
		});

		const field = page.getByRole('textbox', { name: 'Prompt' });
		await userEvent.click(field);
		await userEvent.type(field, 'Line one{Enter}Line two');
		expect(onsubmit).not.toHaveBeenCalled();
		await expect.element(field).toHaveValue('Line one\nLine two');
	});
});
