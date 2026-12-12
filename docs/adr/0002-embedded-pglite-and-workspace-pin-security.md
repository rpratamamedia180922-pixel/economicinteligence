# ADR-0002: Embedded PGlite Fallback & Server-Enforced Workspace PIN Security

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

Economic Intelligence OS uses a 79-table PostgreSQL schema via Drizzle ORM and is distributed to end users as a standalone Windows `.exe` (both NSIS Setup Installer and Portable executable) that must run out-of-the-box without requiring users to install or configure a local PostgreSQL server, while protecting executive financial data behind a configurable application PIN.

## Decision

1. **Automatic Embedded PGlite Mode (`src/db/index.ts`):** When `DATABASE_URL` and `SQL_HOST` are unset, automatically initialize `@electric-sql/pglite` (persisted on disk in Electron `%APPDATA%\Economic Intelligence OS\pgdata`, or in-memory during `vitest`), bootstrap all 79 tables idempotently via `src/db/embeddedSchema.ts`, and seed baseline indicators and a default `Super Admin` workspace user.
2. **Server-Enforced Workspace PIN (`src/services/pinAuthService.ts`):** Enforce PIN authentication on `/api/*` routes via `requirePinSession` middleware using salted `scrypt` hashes, `timingSafeEqual` verification, `HttpOnly` session cookies, and a 5-attempt / 30-second brute-force lockout. Ship enabled by default with PIN `123456`, configurable (change PIN, toggle on/off, inactivity auto-lock timer) inside Application Settings.
3. **Electron Packaging Invariant (`electron-builder.yml`):** Package with `asar: false` and explicit `extraFiles` copying `node_modules/@electric-sql/pglite` so WASM/data assets load reliably offline.

## Consequences

- Standalone `.exe` boots and persists full SQL analytics 100% offline with zero external database setup.
- PIN protection cannot be bypassed via DevTools or client-side storage manipulation because all API payloads require a valid server session token.
