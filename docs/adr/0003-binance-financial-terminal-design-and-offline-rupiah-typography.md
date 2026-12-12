# ADR-0003: Binance Financial Terminal Design System & Offline Rupiah Typography

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

Financial and macroeconomic decision-makers scan dense KPI cards, time-series charts, correlation matrices, and multi-trillion Rupiah P&L attribution tables. Previously, atmospheric blue gradients softened contrast, external Google Fonts CDN links risked offline fallback in desktop `.exe` runs, and mixed `en-US` number formatting produced ambiguous comma separators.

## Decision

1. **Binance Financial Terminal Design System (`DESIGN.md`):** Adopt the curated `binance` specification from `VoltAgent/awesome-design-md` as the project's `DESIGN.md` standard:
   - **Flat Color-Block Hierarchy:** Deep carbon-black floor (`#0B0E11`), flat dark slate cards (`#1E2329`), elevated nested blocks & 1px surface-step hairlines (`#2B3139`), with zero atmospheric canvas glow/blur.
   - **Single Brand Voltage Accent:** **Binance Yellow (`#FCD535`, active `#F0B90B`)** paired strictly with dark ink (`#181A20`) for all primary CTAs, active navigation markers, wordmark accents, and focal callouts.
   - **Directional Financial Semantics:** **Trading Up (`#0ECB81`)** for expansion/positive delta and **Trading Down (`#F6465D`)** for contraction/downside stress across tickers, tables, and ECharts visualizations; `#3B82F6` reserved for keyboard focus rings and informational badges.
2. **100% Offline Dual-Voice Typography:** Bundle open-source substitutes recommended by `DESIGN.md` via `@fontsource` (`Inter` / `Plus Jakarta Sans` / `DM Sans` for editorial UI voice + `IBM Plex Mono` with `tabular-nums lining-nums slashed-zero` for every numerical value) with zero external CDN requests.
3. **Strict Rupiah Nominal Standard (`src/lib/formatters.ts`):** Format all IDR monetary values with `Rp ` and dot (`.`) thousand separators (`Rp 4.850.000.000.000`, `Rp 15.890`, `-Rp 156.371.139.200`), compact `Rp ... M` on tight chart axes, and comma (`,`) decimals (`2,76%`).

## Consequences

- High-contrast trading-terminal clarity across all 10 Unified Hubs, PIN login, and ECharts visualizations.
- 100% deterministic offline font rendering and unambiguous Indonesian financial notation in web and Windows `.exe` builds.
