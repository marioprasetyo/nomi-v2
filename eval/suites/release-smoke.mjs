/**
 * End-to-end release-smoke suite covering all 12 specialist agents in Nomi's crew.
 * Runs identically in `--mode mock` (PR gate, $0) and `--mode live` (staging/release gate).
 */

export const ALL_CREW_AGENTS = [
	'supervisor',
	'chitchat',
	'planning',
	'coding',
	'design',
	'files',
	'money',
	'reminders',
	'health',
	'workspace',
	'personality',
	'inspector',
];

function replyText(turn) {
	return String(turn?.reply?.content ?? turn?.reply?.text ?? '').trim();
}

function hasErrorBlock(turn) {
	const blocks = Array.isArray(turn?.reply?.content_blocks) ? turn.reply.content_blocks : [];
	return blocks.some((b) => b?.type === 'error' || b?.kind === 'error');
}

export function runBaseAssertions(turn, { maxMs = 90_000 } = {}) {
	const failures = [];
	const text = replyText(turn);
	if (!text) failures.push('empty assistant reply');
	if (hasErrorBlock(turn)) failures.push('assistant reply contained an error content block');
	if (turn.durationMs > maxMs) failures.push(`turn latency ${turn.durationMs}ms exceeded ${maxMs}ms budget`);
	return failures;
}

export const RELEASE_SMOKE_SCENARIOS = [
	{
		id: 'SMOKE-SUPERVISOR',
		agent: 'supervisor',
		prompt: 'Tolong kenalkan siapa saja kru Nomi yang bisa bantu saya bangun bisnis kopi online.',
		maxMs: 60_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 60_000 }),
	},
	{
		id: 'SMOKE-CHITCHAT',
		agent: 'chitchat',
		prompt: 'Halo Nomi, selamat pagi! Apa kabar hari ini?',
		maxMs: 45_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 45_000 }),
	},
	{
		id: 'SMOKE-PLANNING',
		agent: 'planning',
		prompt: 'Buatkan rencana rilis web app katalog Kopi Teduh dalam 3 langkah ringkas.',
		maxMs: 90_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 90_000 }),
	},
	{
		id: 'SMOKE-CODING',
		agent: 'coding',
		prompt: 'Saya mau mulai bikin aplikasi web sederhana untuk daftar menu Kopi Teduh. Jelaskan struktur awal proyeknya.',
		maxMs: 120_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 120_000 }),
	},
	{
		id: 'SMOKE-DESIGN',
		agent: 'design',
		prompt: 'Desainin hero section web Kopi Teduh di Bandung dengan gaya bersih dan harga Rp 35.000.',
		maxMs: 180_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 180_000 }),
	},
	{
		id: 'SMOKE-FILES',
		agent: 'files',
		prompt: 'Cek apakah ada file yang sudah saya unggah di sesi ini.',
		maxMs: 60_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 60_000 }),
	},
	{
		id: 'SMOKE-MONEY',
		agent: 'money',
		prompt: 'Catat pengeluaran hari ini: Rp 35.000 untuk kopi susu di Kopi Teduh.',
		maxMs: 60_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 60_000 }),
	},
	{
		id: 'SMOKE-REMINDERS',
		agent: 'reminders',
		prompt: 'Ingatkan saya bayar tagihan listrik pada 1 Februari 2027 jam 09:00 WIB.',
		maxMs: 60_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 60_000 }),
	},
	{
		id: 'SMOKE-HEALTH',
		agent: 'health',
		prompt: 'Catat data kesehatan saya hari ini: berat badan 68.5 kg pagi hari.',
		maxMs: 60_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 60_000 }),
	},
	{
		id: 'SMOKE-WORKSPACE',
		agent: 'workspace',
		prompt: 'Periksa integrasi Google Workspace yang terhubung ke akun saya sekarang.',
		maxMs: 60_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 60_000 }),
	},
	{
		id: 'SMOKE-PERSONALITY',
		agent: 'personality',
		prompt: 'Ubah gaya bicara Nomi jadi ringkas, ramah, dan langsung ke inti dalam Bahasa Indonesia.',
		maxMs: 60_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 60_000 }),
	},
	{
		id: 'SMOKE-INSPECTOR',
		agent: 'inspector',
		prompt: 'Tunjukkan ringkasan status sesi dan alat yang aktif saat ini.',
		maxMs: 60_000,
		check: (turn) => runBaseAssertions(turn, { maxMs: 60_000 }),
	},
];
