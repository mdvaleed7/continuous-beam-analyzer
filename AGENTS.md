# `continuous-beam-analyzer` — Permanent Engineering & Development Standards

Read [`docs/STATUS.md`](docs/STATUS.md), [`docs/AUDIT-2026-07-04.md`](docs/AUDIT-2026-07-04.md), and [`docs/engineering/VERIFICATION_MATRIX.md`](docs/engineering/VERIFICATION_MATRIX.md) before editing.

## 1. Repository Role & Architecture
- **Role:** TypeScript / Next.js 16 (Turbopack) multi-module structural analysis & design web application covering continuous beams (exact stiffness method with rational arithmetic), basement walls, cantilever retaining walls, one-way/two-way/flat/waffle/cantilever slabs, isolated flat & sloped footings, and IS 800:2007 steel members.
- **Strict Separation of Concerns:**
  - `src/lib/is456.ts` — Single source of truth for IS 456:2000 concrete flexure, shear (Table 19/20), punching, development length, and bar selection.
  - `src/lib/steelIS800.ts` — IS 800:2007 steel section classification, shear, LTB, and Cl. 9.3.2.2 interaction.
  - `src/components/*Engine.ts` — Pure engineering calculation engines (ZERO React state, DOM, or report HTML inside engines).
  - `src/workers/` — Heavy grid/optimization searches (never block the main UI thread).
  - `src/components/*ReportGenerator.ts`, `beamHtml.ts`, `wallHtml.ts`, `reportCss.ts` — Printable HTML/KaTeX reports consuming solved engine outputs.

## 2. Governing Design Codes, Units & Numerical Invariants
- **Standards:** IS 456:2000 (Annex C, Annex G, Cl. 20, Cl. 23, Cl. 26, Cl. 31, Cl. 32, Cl. 34, Cl. 40) & IS 800:2007 (Cl. 8.2, Cl. 9.2, Cl. 9.3).
- **Mandatory Calculation Invariants:**
  - Preserve rational arithmetic (`F`) and approximation tracking in `beamEngine.ts`.
  - Keep IS 800:2007 Cl. 9.3.2.2 `Kz >= 1.0` floor when `lambda_z < 0.2`, `KLT >= 0`, and Cl. 9.2.2(b) semi-compact high-shear `Ze*fy/gamma_m0` retention.
  - Never silently alter loads, sign conventions, cover, partial safety factors, camber caps (`20 mm`), or retaining-wall lever arms (`retainingWallEngine.ts` symmetric stem centroid assumption) without explicit engineer sign-off and synchronized benchmark updates.

## 3. Security & Report Rendering Rules
- Always HTML-escape dynamic/user-entered strings via `escapeHtml` (`src/components/reportCss.ts`) before interpolating into HTML report strings (`beamHtml.ts`, `wallHtml.ts`, `*ReportGenerator.ts`).
- Every `window.open(..., '_blank', ...)` call MUST include `'noopener,noreferrer'` (enforced by `src/__tests__/reportSecurity.test.ts`).
- Track `npm audit --omit=dev` advisories in `docs/STATUS.md`; request explicit approval before running breaking major framework upgrades (`npm audit fix --force`).

## 4. Mandatory CI Verification Gates (All 4 Required)
```powershell
npm run lint
npx tsc --noEmit
npm test -- --ci --runInBand
npm run build
```
- Add independent Jest expectations in `src/__tests__/` for every new or modified engineering calculation.

## 5. Git & Change Management
- Default branch: `codex/engineering-baseline`. Work on dedicated feature branches and update `docs/STATUS.md` and `docs/engineering/VERIFICATION_MATRIX.md` with actual executed test evidence.
