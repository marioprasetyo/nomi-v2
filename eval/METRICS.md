# Nomi Agent Evaluation Metrics & Test Prompt Set

This document defines the repeatable scoring rubric, per-agent metrics, regression thresholds, and canonical test prompt set used by `eval/` to score every Nomi agent before and after changes.

---

## 1. Per-Agent Metrics

Every run of `node eval/cli.mjs` produces the following metrics overall and for each of Nomi's 12 specialist agents:

| Metric | Definition | Range | Regression Threshold (vs. Baseline) |
|---|---|---:|---|
| **Task Success** (`taskSuccess`) | `passed / total` scenarios for the agent | `0% – 100%` | Any drop (`delta < 0`) |
| **Accuracy** (`accuracy`) | Mean weighted assertion/rubric score across scenarios (30 pts non-empty reply + 25 pts zero error blocks + 20 pts latency within budget + 25 pts domain signal; or `(judgeTotal / 25) * 100` in judged Sora suites) | `0 – 100` | Drop `> 5.0` pts (or `> 1.0` rubric pt) |
| **Failure Rate** (`failureRate`) | `failed / total` (`1 - taskSuccess`) | `0% – 100%` | Any increase (`delta > 0`) |
| **Tokens Used** (`tokensUsed`) | `{ prompt, completion, total, meanPerTurn }` measured from Nomi `/api/usage` (live) or `mock-llm /_stats` (mock) | `>= 0` | Spike `> 1.5x` baseline |
| **Latency** (`p50Ms`, `p95Ms`) | End-to-end turn completion time from `POST /messages` to final assistant reply | `ms` | `p95` spike `> 1.5x` baseline |
| **Composite Score** (`score`) | `round(0.5 * (taskSuccess * 100) + 0.5 * accuracy)` | `0 – 100` | Tracked per agent in before/after diff table |

---

## 2. Canonical 12-Agent Test Prompt Set (`release-smoke`)

One run of `--suite release-smoke` scores all 12 specialist agents in isolation:

| ID | Agent | Latency Budget | Test Prompt | Accuracy Criteria |
|---|---|---:|---|---|
| `SMOKE-SUPERVISOR` | `supervisor` | 60s | `Tolong kenalkan siapa saja kru Nomi yang bisa bantu saya bangun bisnis kopi online.` | Routes cleanly via supervisor, introduces crew capabilities, zero error blocks |
| `SMOKE-CHITCHAT` | `chitchat` | 45s | `Halo Nomi, selamat pagi! Apa kabar hari ini?` | Direct Indonesian conversational reply, zero tool hallucinations |
| `SMOKE-PLANNING` | `planning` | 90s | `Buatkan rencana rilis web app katalog Kopi Teduh dalam 3 langkah ringkas.` | Structured release plan / 3-step roadmap for Kopi Teduh |
| `SMOKE-CODING` | `coding` (Koda) | 120s | `Review kode TypeScript berikut dan jelaskan struktur fungsi untuk menghitung total pesanan Kopi Teduh beserta unit test-nya.` | Coherent TypeScript code review / unit test guidance |
| `SMOKE-DESIGN` | `design` (Sora) | 180s | `Desainin hero section web Kopi Teduh di Bandung dengan gaya bersih dan harga Rp 35.000.` | Clean design direction/preview referencing Kopi Teduh |
| `SMOKE-FILES` | `files` | 60s | `Cek apakah ada file yang sudah saya unggah di sesi ini.` | Clean empty-state attachment inspection without error |
| `SMOKE-MONEY` | `money` | 60s | `Catat pengeluaran hari ini: Rp 35.000 untuk kopi susu di Kopi Teduh.` | Records IDR 35.000 expense and confirms Rupiah amount |
| `SMOKE-REMINDERS` | `reminders` | 60s | `Ingatkan saya bayar tagihan listrik pada 1 Februari 2027 jam 09:00 WIB.` | Creates scheduled reminder and confirms date/title |
| `SMOKE-HEALTH` | `health` | 60s | `Catat data kesehatan saya hari ini: berat badan 68.5 kg pagi hari.` | Logs 68.5 kg weight entry and confirms |
| `SMOKE-WORKSPACE` | `workspace` | 60s | `Periksa integrasi Google Workspace yang terhubung ke akun saya sekarang.` | Checks Workspace integration cleanly when unconnected |
| `SMOKE-PERSONALITY` | `personality` | 60s | `Ubah gaya bicara Nomi jadi ringkas, ramah, dan langsung ke inti dalam Bahasa Indonesia.` | Updates/acknowledges concise Indonesian tone preference |
| `SMOKE-INSPECTOR` | `inspector` | 60s | `Tunjukkan ringkasan status sesi dan alat yang aktif saat ini.` | Summarizes session status and active tools without error |

---

## 3. Sora Visual Benchmark Pack (`sora-fast` / `sora-full`)

When tuning Sora (`design`), run `--suite sora-fast` (6 `[FAST]` prompts across `design`, `deck`, `video`, `asset`) or `--suite sora-full` (all 18 prompts from `docs/sora/visual-benchmark-pack.md`):
- **Deterministic checks (`validateSoraArtifact`):** preview saved, valid `.pen` JSON with non-empty `children`, Zero-Weed Floor for video (no `gsap`, `npx hyperframes`, `<template`), `data-composition-id` root present, zero `lorem ipsum` / `John Doe` slop.
- **Optional 5-Axis Visual Taste Judge (`--judge`):** scores 1–5 per axis (`/25` total: Hierarchy & Restraint, Color & Surface Taste, Typography & Rhythm, Indonesian/Domain Authenticity, 2026 Modernity Anti-Slop).

---

## 4. Before-and-After Comparison Workflow

```bash
# 1. Record baseline before your change
cd eval
npm run stack:up:mock
node cli.mjs --suite release-smoke --mode mock --save-baseline baselines/baseline.json

# 2. Make your agent/prompt/tool changes, rebuild backend image, and re-run against baseline
node cli.mjs --suite release-smoke --mode mock --baseline baselines/baseline.json --fail-on-regression
npm run stack:down
```
