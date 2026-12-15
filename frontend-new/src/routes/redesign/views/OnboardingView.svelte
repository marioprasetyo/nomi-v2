<script lang="ts">
	import WorkspacePreview from '$lib/ui/blocks/WorkspacePreview.svelte';
	import Button from '$lib/ui/primitives/Button.svelte';
	import Checkbox from '$lib/ui/primitives/Checkbox.svelte';
	import ChoiceChips from '$lib/ui/primitives/ChoiceChips.svelte';
	import Input from '$lib/ui/primitives/Input.svelte';
	import AuthShell from '$lib/ui/shells/AuthShell.svelte';
	import AuthStep from '$lib/ui/blocks/AuthStep.svelte';
	import type { StarterChipItem } from '$lib/ui/blocks/StarterChips.svelte';
	import type { NomiRedesignStore } from '../store.svelte';

	type Props = { store: NomiRedesignStore };
	let { store }: Props = $props();

	type Step = 'consent' | 'name' | 'role' | 'business' | 'heard' | 'finish';
	const STEPS: { id: Step; label: string }[] = [
		{ id: 'consent', label: 'Persetujuan' },
		{ id: 'name', label: 'Nama' },
		{ id: 'role', label: 'Peran' },
		{ id: 'business', label: 'Usaha' },
		{ id: 'heard', label: 'Sumber' },
		{ id: 'finish', label: 'Selesai' },
	];
	const ORDER: Step[] = ['consent', 'name', 'role', 'business', 'heard'];

	let step = $state<Step>('name');
	let name = $state('');
	let role = $state('');
	let workspace = $state('');
	let type = $state('');
	let size = $state('');
	let heard = $state('');

	const index = $derived(ORDER.indexOf(step));
	const progress = $derived(step === 'finish' ? undefined : { step: index + 1, total: ORDER.length, label: `Langkah ${index + 1} dari ${ORDER.length}` });
	const firstName = $derived(name.trim().split(/\s+/)[0] ?? '');
	const next = () => (step = index < ORDER.length - 1 ? ORDER[index + 1] : 'finish');

	const roles = [
		{ value: 'business_owner', label: 'Pemilik usaha' },
		{ value: 'founder', label: 'Founder' },
		{ value: 'ceo', label: 'CEO' },
		{ value: 'builder', label: 'Builder' },
		{ value: 'engineer', label: 'Engineer' },
		{ value: 'designer', label: 'Desainer' },
		{ value: 'marketer', label: 'Marketer' },
		{ value: 'freelancer', label: 'Freelancer' },
		{ value: 'student', label: 'Pelajar atau mahasiswa' },
		{ value: 'other', label: 'Lainnya' },
	];
	const types = [
		{ value: 'food_beverage', label: 'Makanan dan minuman' },
		{ value: 'retail', label: 'Toko atau retail' },
		{ value: 'services', label: 'Jasa' },
		{ value: 'creative', label: 'Kreatif atau agensi' },
		{ value: 'technology', label: 'Teknologi' },
		{ value: 'education', label: 'Pendidikan' },
		{ value: 'health_beauty', label: 'Kesehatan dan kecantikan' },
		{ value: 'other', label: 'Lainnya' },
	];
	const sizes = [
		{ value: '1_5', label: '1–5 orang' },
		{ value: '6_10', label: '6–10 orang' },
		{ value: '11_50', label: '11–50 orang' },
		{ value: '51_200', label: '51–200 orang' },
		{ value: '201_plus', label: 'Lebih dari 200 orang' },
	];
	const sources = [
		{ value: 'instagram', label: 'Instagram' },
		{ value: 'tiktok', label: 'TikTok' },
		{ value: 'youtube', label: 'YouTube' },
		{ value: 'google', label: 'Google' },
		{ value: 'ai_assistant', label: 'Asisten AI, misalnya ChatGPT' },
		{ value: 'friend', label: 'Teman atau rekan kerja' },
		{ value: 'community', label: 'Grup WhatsApp atau komunitas' },
		{ value: 'x', label: 'X (Twitter)' },
		{ value: 'facebook', label: 'Facebook' },
		{ value: 'other', label: 'Lainnya' },
	];
	const starterLabels: Record<string, string[]> = {
		food_beverage: ['Kasir dan pre-order QRIS', 'Stok bahan harian'],
		retail: ['Toko online dengan QRIS', 'Catatan stok barang'],
		services: ['Booking jadwal servis', 'Tagihan pelanggan'],
		creative: ['Portofolio untuk klien', 'Brief dan revisi proyek'],
		technology: ['Dashboard internal tim', 'Portal pelanggan'],
		education: ['Pendaftaran kelas', 'Absensi murid'],
		health_beauty: ['Booking perawatan', 'Data pelanggan'],
		other: ['Website usaha', 'Rekap penjualan harian'],
	};

	const labelOf = (options: { value: string; label: string }[], value: string) => options.find((option) => option.value === value)?.label;
	const starters = $derived<StarterChipItem[]>(
		(starterLabels[type] ?? starterLabels.other).map((label, i) => ({ label, prompt: label, agent: i === 0 ? 'koda' : 'dana' })),
	);
	const highlight = $derived(step === 'business' ? 'workspace' : step === 'role' || step === 'name' ? 'profile' : step === 'heard' ? 'starters' : null);

	const copy = $derived(
		{
			consent: ['Sebelum mulai', 'Baca Ketentuan Layanan dan Kebijakan Privasi kami. Isinya soal akun kamu, pemakaian AI, dan data yang kami proses.'],
			name: ['Mau dipanggil siapa?', 'Kru Nomi akan memanggil kamu dengan nama ini.'],
			role: ['Apa peran kamu?', 'Kru Nomi menyesuaikan saran dan cara menjelaskan dengan peran kamu.'],
			business: ['Ceritakan usaha atau tim kamu', 'Kru Nomi memakai ini supaya contoh dan hasilnya sesuai usaha kamu.'],
			heard: ['Kamu tahu Nomi dari mana?', 'Pilih satu. Ini membantu kami menjangkau orang seperti kamu.'],
			finish: [`Siap, ${firstName || 'Budi'}!`, 'Workspace kamu sudah siap. Kamu bisa langsung mulai buat aplikasi.'],
		}[step],
	);
</script>

<svelte:window
	onhashchange={() => {
		const asked = location.hash.slice(1) as Step;
		if (ORDER.includes(asked)) step = asked;
	}}
/>

<div class="ob-page">
	<nav class="ob-steps" aria-label="Langkah onboarding">
		{#each STEPS as item (item.id)}
			<Button size="sm" variant={step === item.id ? 'secondary' : 'ghost'} onclick={() => (step = item.id)}>{item.label}</Button>
		{/each}
	</nav>

	<AuthShell
		layout="steps"
		homeHref="#"
		homeLabel="Nomi"
		{progress}
		back={index > 1 ? { href: `#${ORDER[index - 1]}`, label: 'Kembali' } : undefined}
		previewLabel="Pratinjau workspace kamu"
	>
		{#snippet preview()}
			<WorkspacePreview
				{workspace}
				{name}
				role={labelOf(roles, role) ?? ''}
				greeting={firstName ? `Mau buat apa, ${firstName}?` : 'Mau buat apa hari ini?'}
				composer="Ceritakan aplikasi yang kamu mau…"
				{starters}
				nav={['Beranda', 'Obrolan', 'Proyek']}
				{highlight}
			/>
		{/snippet}

		{#snippet actions()}
			{#if step === 'consent'}
				<Button variant="ghost" onclick={() => store.openAuth()}>Keluar</Button>
				<Button variant="primary" onclick={next}>Setuju dan lanjut</Button>
			{:else if step === 'finish'}
				<Button variant="primary" onclick={() => store.openHome()}>Mulai buat aplikasi</Button>
			{:else}
				{#if step !== 'name'}<Button variant="ghost" onclick={next}>Lewati</Button>{/if}
				<Button variant="primary" onclick={next}>Lanjut</Button>
			{/if}
		{/snippet}

		<AuthStep size="lg" title={copy[0]} subtitle={copy[1]}>
			{#if step === 'consent'}
				<ul class="ob-docs">
					<li><span class="ob-doc-title">Ketentuan Layanan</span><span class="ob-doc-meta">Versi 2.0</span></li>
					<li><span class="ob-doc-title">Kebijakan Privasi</span><span class="ob-doc-meta">Versi 2.0</span></li>
				</ul>
				<div class="ob-form ob-checks">
					<Checkbox label="Saya berusia 18 tahun ke atas dan setuju dengan Ketentuan Layanan dan Kebijakan Privasi." />
					<Checkbox label="Kirimi saya kabar produk dan promo lewat email." />
				</div>
			{:else if step === 'name'}
				<Input label="Nama" placeholder="cth. Budi Santoso" value={name} required oninput={(value) => (name = value)} />
			{:else if step === 'role'}
				<ChoiceChips name="role" label="Peran kamu" labelVisibility="hidden" options={roles} bind:value={role} />
			{:else if step === 'business'}
				<div class="ob-form">
					<Input label="Nama workspace" placeholder="cth. Kopi Budi" helper="Biasanya nama usaha atau tim kamu." value={workspace} oninput={(value) => (workspace = value)} />
					<ChoiceChips name="type" label="Bidang usaha" options={types} bind:value={type} />
					<ChoiceChips name="size" label="Berapa orang di tim kamu?" options={sizes} bind:value={size} />
				</div>
			{:else if step === 'heard'}
				<ChoiceChips name="heard" label="Tempat kamu tahu Nomi" labelVisibility="hidden" options={sources} bind:value={heard} />
			{:else}
				<p class="ob-plan">Paket Gratis: sisa 5 build bulan ini. Tidak perlu kartu kredit.</p>
			{/if}
		</AuthStep>
	</AuthShell>
</div>

<style>
	.ob-page {
		position: relative;
		flex: 1;
	}

	.ob-steps {
		position: fixed;
		inset-block-start: 14px;
		inset-inline: 0;
		z-index: 5;
		display: flex;
		width: fit-content;
		flex-wrap: wrap;
		gap: 2px;
		margin-inline: auto;
		padding: 4px;
		border: 1px solid var(--nv-border-strong);
		border-radius: var(--nv-r-pill);
		background: var(--nv-elevated);
		box-shadow: var(--nv-shadow-float);
	}

	.ob-form {
		display: grid;
		gap: 28px;
	}

	.ob-checks {
		gap: 12px;
	}

	.ob-docs {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		border: 1px solid var(--nv-border);
		border-radius: var(--nv-r-md);
		list-style: none;
	}

	.ob-docs li {
		display: flex;
		min-height: 48px;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 14px;
	}

	.ob-docs li + li {
		border-top: 1px solid var(--nv-border);
	}

	.ob-doc-title {
		font-size: 14px;
		font-weight: 600;
	}

	.ob-doc-meta {
		color: var(--nv-text-3);
		font-size: 12px;
	}

	.ob-plan {
		margin: 0;
		color: var(--nv-text-2);
		font-size: 14px;
	}
</style>
