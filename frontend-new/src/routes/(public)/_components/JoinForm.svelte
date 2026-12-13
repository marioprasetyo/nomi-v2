<script lang="ts">
	import { onMount } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import { applyAction, enhance } from '$app/forms';
	import { m } from '$lib/paraglide/messages';
	import WaitlistForm, { type WaitlistFormCopy, type WaitlistStatus } from '$lib/ui/blocks/WaitlistForm.svelte';
	import { campaignFrom, referrerHost, trackHere } from '$lib/waitlist/track';
	import type { JoinProblem } from '$lib/waitlist/join';
	import TurnstileWidget from './TurnstileWidget.svelte';

	type Props = {
		variant?: 'full' | 'inline';
		align?: 'start' | 'center';
		labelHidden?: boolean;
		open: boolean;
		closedMessage?: string;
		email?: string;
		building?: string;
		problem?: JoinProblem | null;
		turnstileSiteKey?: string;
		theme?: 'light' | 'dark';
	};

	let {
		variant = 'full',
		align = 'start',
		labelHidden = false,
		open,
		closedMessage = '',
		email = '',
		building = $bindable(''),
		problem = null,
		turnstileSiteKey = '',
		theme = 'light',
	}: Props = $props();

	let localProblem = $state<JoinProblem | null>(null);
	let submitting = $state(false);
	let offline = $state(false);
	let businessType = $state('');
	let hidden = $state<Record<string, string>>({});
	let emailValue = $state('');
	let turnstileToken = $state('');
	let turnstileReset = $state(0);

	$effect.pre(() => {
		emailValue = email;
		localProblem = problem;
	});

	onMount(() => {
		hidden = { ...campaignFrom(new URLSearchParams(location.search)), referrer_host: referrerHost(document.referrer, location.hostname) };
	});

	const shown = $derived(localProblem);
	const status: WaitlistStatus = $derived(
		!open || shown === 'closed'
			? 'closed'
			: submitting
				? 'submitting'
				: offline
					? 'offline'
					: shown === 'failed' || shown === 'rate_limited' || shown === 'captcha_failed'
						? 'error'
						: 'idle',
	);
	const emailError = $derived(
		shown === 'email_invalid'
			? m.waitlist_email_invalid()
			: shown === 'email_disposable'
				? m.waitlist_email_disposable()
				: shown === 'email_domain_invalid'
					? m.waitlist_email_domain_invalid()
					: undefined,
	);

	const copy: WaitlistFormCopy = $derived({
		emailLabel: m.waitlist_form_email(),
		emailPlaceholder: m.waitlist_form_email_placeholder(),
		moreLabel: m.waitlist_more(),
		typeLabel: m.waitlist_form_type(),
		types: [
			{ value: '', label: m.waitlist_type_pick() },
			{ value: 'umkm', label: m.waitlist_type_umkm() },
			{ value: 'small_business', label: m.waitlist_type_small_business() },
			{ value: 'company', label: m.waitlist_type_company() },
			{ value: 'freelancer', label: m.waitlist_type_freelancer() },
			{ value: 'other', label: m.waitlist_type_other() },
		],
		buildingLabel: m.waitlist_form_building(),
		buildingPlaceholder: m.waitlist_form_building_placeholder(),
		submit: m.waitlist_form_submit(),
		submitting: m.waitlist_form_submitting(),
		note: m.waitlist_form_note(),
		doneTitle: m.waitlist_form_done_title(),
		doneDetail: m.waitlist_form_done_detail(),
		closedTitle: m.waitlist_form_closed_title(),
		closedDetail: closedMessage || m.waitlist_form_closed_detail(),
		errorDetail:
			shown === 'rate_limited'
				? m.waitlist_form_rate_limited()
				: shown === 'captcha_failed'
					? m.waitlist_form_captcha_failed()
					: m.waitlist_form_error(),
		offlineDetail: m.waitlist_form_offline(),
	});

	const submit: Parameters<typeof enhance>[1] = ({ cancel }) => {
		if (!navigator.onLine) {
			offline = true;
			cancel();
			return;
		}
		offline = false;
		localProblem = null;
		submitting = true;
		return async ({ result }) => {
			if (result.type === 'redirect') {
				trackHere('submit');
				await applyAction(result);
				submitting = false;
				return;
			}
			submitting = false;
			localProblem = result.type === 'failure' ? ((result.data?.problem as JoinProblem | undefined) ?? 'failed') : 'failed';
			if (turnstileSiteKey) turnstileReset += 1;
			trackHere('submit_error');
		};
	};

	const formHidden = $derived(turnstileSiteKey ? { ...hidden, turnstile_token: turnstileToken } : hidden);
	const attach = fromAction(enhance, () => submit);
</script>

<WaitlistForm {variant} {align} {labelHidden} {status} {copy} {emailError} hidden={formHidden} {attach} action="/waitlist?/join" bind:email={emailValue} bind:businessType bind:building>
	{#snippet extra()}
		{#if turnstileSiteKey}
			<TurnstileWidget siteKey={turnstileSiteKey} {theme} bind:token={turnstileToken} resetKey={turnstileReset} />
		{/if}
	{/snippet}
</WaitlistForm>
