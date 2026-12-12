# AGENTS.md — Economic Intelligence OS

Coding agent guide and engineering conventions for **Economic Intelligence OS** (`economic-intelligence-os`), an institutional macroeconomic & corporate financial stress-testing platform packaged for web and standalone Windows desktop (`.exe`).

## Tech Stack & Runtime

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Zustand (`src/store/useAppStore.ts`), Apache ECharts 5 (`src/components/ChartContainer.tsx`), Lucide Icons, offline `@fontsource` fonts (`Inter` / `Plus Jakarta Sans` / `DM Sans` / `IBM Plex Mono`).
- **Backend & Database:** Express (`server.ts`), Drizzle ORM (`src/db/schema.ts`), PostgreSQL with automatic embedded local PGlite fallback (`@electric-sql/pglite` in `src/db/index.ts` & `src/db/embeddedSchema.ts`).
- **Desktop Packaging:** Electron 45 (`electron/main.ts`), custom Wine-free NSIS installer (`electron/installer.nsi`), `electron-builder.yml`.
- **Package Manager:** Use `bun` (`bun add`, `bun run lint`, `bun run test`) — strict `npm install` fails on upstream peer dependency metadata between `zustand` and `@openuidev/react-headless`.
- **Browser Support:** Targets modern Chromium (Electron 45+) and evergreen desktop/mobile browsers. Allow Baseline Newly Available CSS/HTML features when paired with lightweight graceful degradation (`<= 20` lines, zero heavy polyfill bloat).

## Essential Commands

```bash
# Typecheck (must be 0 errors)
bun run lint

# Run Vitest unit & integration test suite (uses in-memory embedded PGlite)
bun run test

# Build frontend + Electron main + embedded Express backend
node scripts/build-electron.mjs

# Build Windows x64 Full NSIS Setup & Portable .exe
./node_modules/.bin/electron-builder --win nsis portable --x64 --config electron-builder.yml
```

## Non-Negotiable Architectural & UI Invariants

1. **Design System (`DESIGN.md`):** Follow `DESIGN.md` (Binance Financial Terminal design language adapted for Economic Intelligence OS) and `src/lib/designTokens.ts` / `src/index.css` as the single source of visual truth:
   - Deep flat carbon-black canvas (`#0B0E11`), flat elevated card blocks (`#1E2329`), surface-step hairlines (`#2B3139`), no muddy aurora/glassmorphism canvas blurs.
   - **Binance Yellow (`#FCD535`, active `#F0B90B`, dark ink `#181A20`)** is the single primary brand & CTA voltage color (always dark `#181A20` text on `#FCD535` buttons — never white text on yellow).
   - **Trading Up (`#0ECB81`)** and **Trading Down (`#F6465D`)** carry strict directional financial meaning (expansion/gain vs contraction/stress).
2. **Offline Fonts & Indonesian Rupiah Nominal Standard (`src/lib/formatters.ts`):**
   - Never add external Google Fonts CDN `<link>` tags; all fonts must be bundled locally via `@fontsource` so the Windows `.exe` renders crisply 100% offline.
   - Every numerical figure uses tabular numerals (`.font-mono-tabular` with `tabular-nums lining-nums slashed-zero`).
   - Every Rupiah nominal **must** include the `Rp ` prefix and dot (`.`) thousand separators (`Rp 4.850.000.000.000`, `Rp 15.890`, `-Rp 156.371.139.200`, or `Rp 4.850 M` on tight chart axes with full `Rp` in tooltips), and general numbers use comma (`,`) decimals (`2,76%`).
3. **Read-Only General Ledger Isolation:** Scenario simulations, Monte Carlo runs, and forecast writes must never mutate actual corporate General Ledger baseline tables.
4. **10 Unified Hubs (Zero Duplicate Modules):** Keep navigation consolidated in `src/lib/moduleCatalog.ts` (`UNIFIED_HUBS`); add sub-capabilities as accessible single-row tabs inside existing hubs rather than creating duplicate top-level sidebar menus.
5. **Electron + PGlite Packaging:** Keep `asar: false` and `extraFiles` copying `node_modules/@electric-sql/pglite` into `resources/app/node_modules/@electric-sql/pglite` in `electron-builder.yml`.

## Agent skills

### Issue tracker

Issues and specs are tracked as local markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default canonical triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.
