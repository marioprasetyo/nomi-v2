<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { Check } from '@lucide/svelte';
	import type { CrewId } from '$lib/ds/agents/crew';
	import Icon from '$lib/ds/foundations/Icon.svelte';
	import { legalHref, legalLang } from '$lib/legal/links';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, setLocale } from '$lib/paraglide/runtime';
	import AuthStep from '$lib/ui/blocks/AuthStep.svelte';
	import WorkspacePreview from '$lib/ui/blocks/WorkspacePreview.svelte';
	import Badge from '$lib/ui/primitives/Badge.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';
	import Card from '$lib/ui/primitives/Card.svelte';
	import Checkbox from '$lib/ui/primitives/Checkbox.svelte';
	import ChoiceChips from '$lib/ui/primitives/ChoiceChips.svelte';
	import Input from '$lib/ui/primitives/Input.svelte';
	import AuthShell from '$lib/ui/shells/AuthShell.svelte';
	import type { StepFailure } from './+page.server';

	let { data, form } = $props();

	const locale = getLocale();
	const otherLocale = locale === 'en' ? 'id' : 'en';
	const lang = legalLang(locale);
	const failure = $derived((form as StepFailure | null)?.step === data.step ? (form as StepFailure) : null);
	const alert = $derived(failure?.failed === 'checkout' ? { title: m.onb_offer_failed() } : failure?.failed === 'save' ? { title: m.onb_failed() } : undefined);
	const progress = $derived(
		data.step === 'finish' ? undefined : { step: data.index + 1, total: data.total, label: m.onb_progress({ step: String(data.index + 1), total: String(data.total) }) },
	);
	const back = $derived(data.back ? { href: data.back, label: m.onb_back() } : undefined);

	let pending = $state<string | null>(null);
	const submit =
		(name: string): SubmitFunction =>
		({ cancel }) => {
			if (pending) return cancel();
			pending = name;
			return async ({ update }) => {
				await update({ reset: false });
				pending = null;
			};
		};

	const act = (name: string) => `?/${name}${data.redirectTo ? `&redirect_to=${encodeURIComponent(data.redirectTo)}` : ''}`;

	const initial = () => ({
		name: failure?.values.name ?? data.name,
		role: data.answers.role ?? '',
		workspace: failure?.values.workspace ?? data.workspace,
		type: data.answers.businessType ?? '',
		size: data.answers.teamSize ?? '',
		heard: data.answers.heardFrom ?? '',
	});
	let name = $state(initial().name);
	let role = $state(initial().role);
	let workspace = $state(initial().workspace);
	let type = $state(initial().type);
	let size = $state(initial().size);
	let heard = $state(initial().heard);

	const roles = [
		{ value: 'business_owner', label: m.onb_role_business_owner() },
		{ value: 'founder', label: m.onb_role_founder() },
		{ value: 'ceo', label: m.onb_role_ceo() },
		{ value: 'builder', label: m.onb_role_builder() },
		{ value: 'engineer', label: m.onb_role_engineer() },
		{ value: 'designer', label: m.onb_role_designer() },
		{ value: 'marketer', label: m.onb_role_marketer() },
		{ value: 'freelancer', label: m.onb_role_freelancer() },
		{ value: 'student', label: m.onb_role_student() },
		{ value: 'other', label: m.onb_role_other() },
	];
	const types = [
		{ value: 'food_beverage', label: m.onb_type_food_beverage() },
		{ value: 'retail', label: m.onb_type_retail() },
		{ value: 'services', label: m.onb_type_services() },
		{ value: 'creative', label: m.onb_type_creative() },
		{ value: 'technology', label: m.onb_type_technology() },
		{ value: 'education', label: m.onb_type_education() },
		{ value: 'health_beauty', label: m.onb_type_health_beauty() },
		{ value: 'other', label: m.onb_type_other() },
	];
	const sizes = [
		{ value: '1_5', label: m.onb_size_1_5() },
		{ value: '6_10', label: m.onb_size_6_10() },
		{ value: '11_50', label: m.onb_size_11_50() },
		{ value: '51_200', label: m.onb_size_51_200() },
		{ value: '201_plus', label: m.onb_size_201_plus() },
	];
	const sources = [
		{ value: 'instagram', label: m.onb_heard_instagram() },
		{ value: 'tiktok', label: m.onb_heard_tiktok() },
		{ value: 'youtube', label: m.onb_heard_youtube() },
		{ value: 'google', label: m.onb_heard_google() },
		{ value: 'ai_assistant', label: m.onb_heard_ai_assistant() },
		{ value: 'friend', label: m.onb_heard_friend() },
		{ value: 'community', label: m.onb_heard_community() },
		{ value: 'x', label: m.onb_heard_x() },
		{ value: 'facebook', label: m.onb_heard_facebook() },
		{ value: 'other', label: m.onb_heard_other() },
	];
	const starterLabels: Record<string, () => [string, string]> = {
		food_beverage: () => [m.onb_starter_food_beverage_1(), m.onb_starter_food_beverage_2()],
		retail: () => [m.onb_starter_retail_1(), m.onb_starter_retail_2()],
		services: () => [m.onb_starter_services_1(), m.onb_starter_services_2()],
		creative: () => [m.onb_starter_creative_1(), m.onb_starter_creative_2()],
		technology: () => [m.onb_starter_technology_1(), m.onb_starter_technology_2()],
		education: () => [m.onb_starter_education_1(), m.onb_starter_education_2()],
		health_beauty: () => [m.onb_starter_health_beauty_1(), m.onb_starter_health_beauty_2()],
		other: () => [m.onb_starter_other_1(), m.onb_starter_other_2()],
	};
	const starterCrew: [CrewId, CrewId] = ['koda', 'dana'];

	const labelOf = (options: { value: string; label: string }[], value: string) => options.find((option) => option.value === value)?.label;
	const firstName = $derived(name.trim().split(/\s+/)[0] ?? '');
	const starters = $derived((starterLabels[type] ?? starterLabels.other)().map((label, index) => ({ label, prompt: label, agent: starterCrew[index] })));
	const highlight = $derived(data.step === 'business' ? 'workspace' : data.step === 'role' || data.step === 'name' ? 'profile' : data.step === 'heard' ? 'starters' : null);

	const documents = $derived([
		{ title: m.onb_consent_terms(), href: legalHref('ketentuan', lang), version: data.documents.terms },
		{ title: m.onb_consent_privacy(), href: legalHref('privasi', lang), version: data.documents.privacy },
	]);

	const heading = $derived(
		{
			consent: [m.onb_consent_title(), m.onb_consent_sub()],
			name: [m.onb_name_title(), m.onb_name_sub()],
			role: [m.onb_role_title(), m.onb_role_sub()],
			business: [m.onb_business_title(), m.onb_business_sub()],
			heard: [m.onb_heard_title(), m.onb_heard_sub()],
			finish: [m.onb_finish_title({ name: firstName }), data.offer ? m.onb_offer_title({ plan: data.offer.name }) : m.onb_finish_sub()],
		}[data.step],
	);
</script>

<div class="fr-root" data-nv-root data-theme={data.theme}>
	<AuthShell layout="steps" homeHref={data.home} homeLabel={m.app_name()} {progress} {back} previewLabel={m.onb_preview_label()}>
		{#snippet top()}
			<Button variant="ghost" size="sm" ariaLabel={m.public_language()} onclick={() => setLocale(otherLocale)}>{otherLocale.toUpperCase()}</Button>
		{/snippet}

		{#snippet preview()}
			<WorkspacePreview
				{workspace}
				{name}
				role={labelOf(roles, role) ?? ''}
				greeting={firstName ? m.onb_preview_greeting({ name: firstName }) : m.onb_preview_greeting_anon()}
				composer={m.onb_preview_composer()}
				{starters}
				nav={[m.nav_home(), m.nav_chats(), m.nav_projects()]}
				{highlight}
			/>
		{/snippet}

		{#snippet actions()}
			{#if data.step === 'consent'}
				<Button type="submit" form="fr-sign-out" variant="ghost">{m.onb_consent_sign_out()}</Button>
				<Button type="submit" form="fr-step" variant="primary" loading={pending === 'consent'}>{m.onb_consent_accept()}</Button>
			{:else if data.step === 'finish'}
				{#if data.offer}
					<Button type="submit" form="fr-start" variant="ghost" loading={pending === 'start'}>{m.onb_finish_skip()}</Button>
					<Button type="submit" form="fr-upgrade" variant="primary" loading={pending === 'upgrade'}>{m.onb_offer_upgrade({ plan: data.offer.name })}</Button>
				{:else}
					<Button type="submit" form="fr-start" variant="primary" loading={pending === 'start'}>{data.invite ? m.onb_finish_invite() : m.onb_finish_start()}</Button>
				{/if}
			{:else}
				{#if data.step !== 'name'}
					<Button type="submit" form="fr-skip" variant="ghost" loading={pending === 'skip'}>{m.onb_skip()}</Button>
				{/if}
				<Button type="submit" form="fr-step" variant="primary" loading={pending === data.step}>{m.onb_next()}</Button>
			{/if}
		{/snippet}

		<AuthStep size="lg" title={heading[0]} subtitle={heading[1]} {alert}>
			{#if data.step === 'consent'}
				<ul class="fr-docs">
					{#each documents as doc (doc.href)}
						<li>
							<a class="fr-doc" href={doc.href} target="_blank" rel="noopener" aria-label={m.onb_consent_open({ title: doc.title })}>
								<span class="fr-doc-title">{doc.title}</span>
								{#if doc.version}<span class="fr-doc-meta">{m.onb_consent_version({ version: doc.version })}</span>{/if}
							</a>
						</li>
					{/each}
				</ul>
				<form id="fr-step" class="fr-form fr-checks" method="POST" action={act('consent')} novalidate use:enhance={submit('consent')}>
					<Checkbox name="agree" label={m.onb_consent_agree()} required error={failure?.fields.agree ? m.onb_consent_agree_required() : undefined} />
					<Checkbox name="marketing" label={m.onb_consent_marketing()} />
				</form>
				<form id="fr-sign-out" method="POST" action="/sign-out"></form>
			{:else if data.step === 'name'}
				<form id="fr-step" class="fr-form" method="POST" action={act('name')} novalidate use:enhance={submit('name')}>
					<Input
						name="name"
						label={m.onb_name_label()}
						placeholder={m.onb_name_placeholder()}
						value={name}
						autocomplete="name"
						enterkeyhint="next"
						maxlength={80}
						required
						error={failure?.fields.name ? m.onb_name_required() : undefined}
						oninput={(next) => (name = next)}
					/>
				</form>
			{:else if data.step === 'role'}
				<form id="fr-step" class="fr-form" method="POST" action={act('role')} use:enhance={submit('role')}>
					<ChoiceChips name="role" label={m.onb_role_label()} labelVisibility="hidden" options={roles} bind:value={role} />
				</form>
			{:else if data.step === 'business'}
				<form id="fr-step" class="fr-form" method="POST" action={act('business')} novalidate use:enhance={submit('business')}>
					{#if !data.invite}
						<Input
							name="workspace"
							label={m.onb_workspace()}
							placeholder={m.onb_workspace_placeholder()}
							helper={m.onb_workspace_hint()}
							value={workspace}
							autocomplete="organization"
							maxlength={80}
							required
							error={failure?.fields.workspace ? m.onb_workspace_required() : undefined}
							oninput={(next) => (workspace = next)}
						/>
					{/if}
					<ChoiceChips name="type" label={m.onb_type_label()} options={types} bind:value={type} />
					<ChoiceChips name="size" label={m.onb_size_label()} options={sizes} bind:value={size} />
				</form>
			{:else if data.step === 'heard'}
				<form id="fr-step" class="fr-form" method="POST" action={act('heard')} use:enhance={submit('heard')}>
					<ChoiceChips name="heard" label={m.onb_heard_label()} labelVisibility="hidden" options={sources} bind:value={heard} />
				</form>
			{:else}
				{#if data.offer}
					<Card>
						<div class="fr-offer">
							<div class="fr-offer-head">
								<p class="fr-offer-name">{data.offer.name}</p>
								{#if data.offer.promoLabel}<Badge tone="accent">{data.offer.promoLabel}</Badge>{/if}
							</div>
							<p class="fr-offer-price">
								<span>{data.offer.promoPrice ?? data.offer.price}</span>
								{#if data.offer.promoPrice}<s class="fr-offer-was">{data.offer.price}</s>{/if}
							</p>
							{#if data.offer.features.length}
								<ul class="fr-offer-features">
									{#each data.offer.features as feature (feature)}
										<li><Icon icon={Check} size={14} />{feature}</li>
									{/each}
								</ul>
							{/if}
						</div>
					</Card>
					<form id="fr-upgrade" method="POST" action={act('upgrade')} use:enhance={submit('upgrade')}>
						<input type="hidden" name="plan" value={data.offer.id} />
					</form>
				{/if}
				{#if data.planLine}<p class="fr-plan">{data.planLine}</p>{/if}
				<form id="fr-start" method="POST" action={act('start')} use:enhance={submit('start')}></form>
			{/if}
			{#if data.step === 'role' || data.step === 'business' || data.step === 'heard'}
				<form id="fr-skip" method="POST" action={act(data.step)} use:enhance={submit('skip')}>
					<input type="hidden" name="skip" value="1" />
				</form>
			{/if}
		</AuthStep>
	</AuthShell>
</div>

<style>
	.fr-root {
		min-height: 100svh;
		font-family: var(--nm-sans);
		-webkit-font-smoothing: antialiased;
	}

	.fr-form {
		display: grid;
		gap: 28px;
	}

	.fr-checks {
		gap: 12px;
	}

	.fr-docs {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		overflow: clip;
		border: 1px solid var(--nv-border);
		border-radius: var(--nv-r-md);
		list-style: none;
	}

	.fr-docs li + li {
		border-top: 1px solid var(--nv-border);
	}

	.fr-doc {
		display: flex;
		min-height: 48px;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 14px;
		color: var(--nv-text);
		text-decoration: none;
	}

	.fr-doc:focus-visible {
		outline: 2px solid var(--nv-accent);
		outline-offset: -2px;
	}

	.fr-doc-title {
		font-size: 14px;
		font-weight: 600;
	}

	.fr-doc-meta {
		color: var(--nv-text-3);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}

	.fr-offer {
		display: grid;
		gap: 10px;
	}

	.fr-offer-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}

	.fr-offer-name {
		margin: 0;
		font-size: 15px;
		font-weight: 600;
	}

	.fr-offer-price {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 8px;
		margin: 0;
		font-size: 24px;
		font-weight: 600;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
	}

	.fr-offer-was {
		color: var(--nv-text-3);
		font-size: 14px;
		font-weight: 400;
	}

	.fr-offer-features {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		color: var(--nv-text-2);
		font-size: 14px;
		list-style: none;
	}

	.fr-offer-features li {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.fr-offer-features :global(svg) {
		flex-shrink: 0;
		color: var(--nv-accent-text);
	}

	.fr-plan {
		margin: 0;
		color: var(--nv-text-2);
		font-size: 14px;
	}

	@media (hover: hover) {
		.fr-doc:hover {
			background: var(--nv-surface-2);
		}
	}
</style>
