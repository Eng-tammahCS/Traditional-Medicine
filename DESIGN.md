# DESIGN.md — Traditional Medicine Platform (منصة الطب الأصيل)

> Canonical design token & aesthetic governance file for **Impeccable** (`/impeccable`) and frontend agents.<br>
> Full Arabic architectural specification: [docs/DESIGN.md](./docs/DESIGN.md).

## 1. Aesthetic Identity
- **Archetype:** Sovereign Academic & Heritage Archive (الأرشيف السيادي الأكاديمي الرصين).
- **Locale & Direction:** Arabic-first (`lang="ar"`, `dir="rtl"`). Use CSS logical properties exclusively (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `border-s-*`). Never use physical `ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*` for layout flow.
- **Tone:** Official, scholarly, high-contrast, trustworthy, non-clinical/non-commercial.

## 2. Color Tokens (OKLCH — Zero Purple/AI-Slop Gradients)
- `--background`: `oklch(0.982 0.008 85)` (`#FAF8F3` — Warm archival ivory parchment)
- `--background-muted`: `oklch(0.958 0.012 85)` (`#F2EFE7` — Subdued warm surface)
- `--card`: `oklch(0.997 0.003 85)` (`#FFFFFF` — Crisp elevated surface)
- `--border`: `oklch(0.885 0.016 85)` (`#DFD9CC` — Warm ink hairline border)
- `--foreground`: `oklch(0.205 0.032 245)` (`#0E1C2A` — Deep archival navy-ink; NEVER pure `#000000`)
- `--foreground-muted`: `oklch(0.420 0.025 245)` (`#465564` — Secondary ink)
- `--primary`: `oklch(0.310 0.068 170)` (`#0B3D33` — Sovereign deep emerald)
- `--secondary-navy`: `oklch(0.235 0.044 248)` (`#102136` — Institutional dashboard navy)
- `--accent-brass`: `oklch(0.605 0.115 78)` (`#9C7223` — Manuscript burnished brass; restrained accents & seals only)
- `--safety-banner`: `oklch(0.260 0.052 195)` (`#0D353F` — Persistent safety disclaimer bar)
- `--warning-ochre`: `oklch(0.530 0.145 62)` (`#9A5200` on `#FFF8EB` — Material safety warnings & incomplete notice)
- `--danger-crimson`: `oklch(0.470 0.185 25)` (`#991B1B` on `#FEF2F2` — Rejection & urgent archival/takedown)

## 3. Typography
- **Primary UI & Reading Sans:** `IBM Plex Sans Arabic` (`400`, `500`, `600`, `700`), `line-height: 1.75` for body copy, `max-width: 72ch` on reading views.
- **Editorial & Classical Citations Serif:** `Amiri` (`400`, `700`) for hero archival headings and cited manuscript excerpts.
- **Numerals:** Enforce `tabular-nums` on all tables, counts, dates, and reports.
- **Forbidden:** Positive `letter-spacing` on Arabic text (`tracking-wide`), `Inter`, `Roboto`, or unstyled system fallbacks.

## 4. Iconography
- **Library:** `@phosphor-icons/react` exclusively.
- **Weights:** `regular` for controls/navigation, `duotone` sparingly for seals and empty states, `fill` for active indicators and critical safety alerts.
- **RTL Mirroring:** Wrap directional icons (`Arrow*`, `Caret*`, `SignOut`) in `<RtlIcon />` (`rtl:-scale-x-100`).

## 5. Mandatory Feedback & Safety Patterns
- **Persistent `SafetyCharterBar`** on all public routes + **`DocumentarySealBadge`** on every published knowledge item (`UI-015`, `BR-006`).
- **Distinct State Badges** for all 7 lifecycle states (`DRAFT`, `IN_REVIEW`, `NEEDS_REVISION`, `APPROVED`, `REJECTED`, `PUBLISHED`, `ARCHIVED`) — `APPROVED` (internal navy) must never look identical to `PUBLISHED` (public emerald).
- **Complete Interactive Feedback:** Content-shaped skeletons, button pending states, RTL `Sonner` toasts (`bottom-left`), breadcrumbs, and mandatory reason dialogs for `NEEDS_REVISION`, `REJECTED`, and `ARCHIVED`.
