import crypto from "crypto";
import { eq } from "drizzle-orm";
import type { Request, Response } from "express";
import { db, ensureDatabaseReady, getDatabaseMode } from "../db/index.ts";
import { userPreferences } from "../db/schema.ts";

export const PIN_CONFIG_UID = "__workspace_pin_security__";
export const DEFAULT_PIN = "123456";
export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 8;
export const PIN_REGEX = /^\d{4,8}$/;
export const PIN_SESSION_COOKIE = "ei_pin_session";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export interface StoredPinConfig {
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  isDefaultPin: boolean;
  autoLockMinutes: number;
  updatedAt: string;
}

export interface PinPublicStatus {
  enabled: boolean;
  isDefaultPin: boolean;
  authenticated: boolean;
  minLength: number;
  maxLength: number;
  autoLockMinutes: number;
  lockedUntil: number | null;
  remainingAttempts: number;
  updatedAt: string;
  databaseMode: {
    mode: "postgres" | "embedded-pglite";
    dataDir?: string;
  };
}

interface SessionRecord {
  createdAt: number;
  lastSeenAt: number;
}

const activeSessions = new Map<string, SessionRecord>();
let failedAttempts = 0;
let lockedUntil = 0;
let cachedConfig: StoredPinConfig | null = null;

export function validatePinFormat(pin: string): boolean {
  return PIN_REGEX.test(pin);
}

export function hashPin(pin: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(pin, actualSalt, 64).toString("hex");
  return { hash, salt: actualSalt };
}

export function verifyPinHash(pin: string, expectedHash: string, salt: string): boolean {
  if (!pin || !expectedHash || !salt) return false;
  const computed = crypto.scryptSync(pin, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function extractSessionToken(req: Request): string | null {
  const headerToken = req.headers["x-pin-session"];
  if (typeof headerToken === "string" && headerToken.trim()) {
    return headerToken.trim();
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[PIN_SESSION_COOKIE] ?? null;
}

export function setSessionCookie(res: Response, token: string): void {
  const cookieParts = [
    `${PIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  res.setHeader("Set-Cookie", cookieParts.join("; "));
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    "Set-Cookie",
    `${PIN_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

function parseStoredConfig(raw: unknown): StoredPinConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const cfg = (raw as Record<string, unknown>).pinSecurity;
  if (!cfg || typeof cfg !== "object") return null;
  const rec = cfg as Record<string, unknown>;
  if (
    typeof rec.enabled !== "boolean" ||
    typeof rec.pinHash !== "string" ||
    typeof rec.pinSalt !== "string"
  ) {
    return null;
  }
  return {
    enabled: rec.enabled,
    pinHash: rec.pinHash,
    pinSalt: rec.pinSalt,
    isDefaultPin: Boolean(rec.isDefaultPin),
    autoLockMinutes:
      typeof rec.autoLockMinutes === "number" && Number.isFinite(rec.autoLockMinutes)
        ? Math.max(0, Math.min(1440, Math.round(rec.autoLockMinutes)))
        : 0,
    updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : new Date().toISOString(),
  };
}

async function persistPinConfig(config: StoredPinConfig): Promise<void> {
  await ensureDatabaseReady();
  await db
    .insert(userPreferences)
    .values({
      userUid: PIN_CONFIG_UID,
      watchlistCodes: [],
      dashboardConfig: { pinSecurity: config },
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userPreferences.userUid,
      set: {
        dashboardConfig: { pinSecurity: config },
        updatedAt: new Date(),
      },
    });
  cachedConfig = config;
}

export async function getOrInitPinConfig(): Promise<StoredPinConfig> {
  if (cachedConfig) return cachedConfig;
  await ensureDatabaseReady();
  const [row] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userUid, PIN_CONFIG_UID))
    .limit(1);

  const parsed = parseStoredConfig(row?.dashboardConfig);
  if (parsed) {
    cachedConfig = parsed;
    return parsed;
  }

  // First launch: enable PIN login with default PIN (123456) hashed with random salt
  const { hash, salt } = hashPin(DEFAULT_PIN);
  const initialConfig: StoredPinConfig = {
    enabled: true,
    pinHash: hash,
    pinSalt: salt,
    isDefaultPin: true,
    autoLockMinutes: 0,
    updatedAt: new Date().toISOString(),
  };
  await persistPinConfig(initialConfig);
  return initialConfig;
}

export function createPinSession(): string {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  activeSessions.set(token, { createdAt: now, lastSeenAt: now });
  return token;
}

export function isSessionValid(token: string | null, autoLockMinutes = 0): boolean {
  if (!token) return false;
  const session = activeSessions.get(token);
  if (!session) return false;
  const now = Date.now();
  if (now - session.createdAt > SESSION_TTL_MS) {
    activeSessions.delete(token);
    return false;
  }
  if (autoLockMinutes > 0 && now - session.lastSeenAt > autoLockMinutes * 60_000) {
    activeSessions.delete(token);
    return false;
  }
  session.lastSeenAt = now;
  return true;
}

export function revokeSession(token: string | null): void {
  if (!token) return;
  activeSessions.delete(token);
}

export function revokeOtherSessions(keepToken: string | null): void {
  for (const key of activeSessions.keys()) {
    if (key !== keepToken) {
      activeSessions.delete(key);
    }
  }
}

export function resetPinAuthRuntimeStateForTests(): void {
  activeSessions.clear();
  failedAttempts = 0;
  lockedUntil = 0;
  cachedConfig = null;
}

export async function getPinPublicStatus(req: Request): Promise<PinPublicStatus> {
  const config = await getOrInitPinConfig();
  const token = extractSessionToken(req);
  const authenticated = !config.enabled || isSessionValid(token, config.autoLockMinutes);
  const now = Date.now();
  const activeLock = lockedUntil > now ? lockedUntil : null;
  if (!activeLock && lockedUntil !== 0) {
    lockedUntil = 0;
  }
  return {
    enabled: config.enabled,
    isDefaultPin: config.isDefaultPin,
    authenticated,
    minLength: PIN_MIN_LENGTH,
    maxLength: PIN_MAX_LENGTH,
    autoLockMinutes: config.autoLockMinutes,
    lockedUntil: activeLock,
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - failedAttempts),
    updatedAt: config.updatedAt,
    databaseMode: getDatabaseMode(),
  };
}

export async function verifyPinLogin(pin: string): Promise<
  | { ok: true; token: string }
  | {
      ok: false;
      status: number;
      error: string;
      remainingAttempts: number;
      lockedUntil: number | null;
      retryAfterSeconds?: number;
    }
> {
  const now = Date.now();
  if (lockedUntil > now) {
    const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntil - now) / 1000));
    return {
      ok: false,
      status: 429,
      error: `Terlalu banyak percobaan PIN salah. Coba lagi dalam ${retryAfterSeconds} detik.`,
      remainingAttempts: 0,
      lockedUntil,
      retryAfterSeconds,
    };
  }

  const config = await getOrInitPinConfig();
  if (!config.enabled) {
    return { ok: true, token: createPinSession() };
  }

  if (!validatePinFormat(pin)) {
    return {
      ok: false,
      status: 400,
      error: `PIN harus terdiri dari ${PIN_MIN_LENGTH} hingga ${PIN_MAX_LENGTH} digit angka.`,
      remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - failedAttempts),
      lockedUntil: null,
    };
  }

  const matched = verifyPinHash(pin, config.pinHash, config.pinSalt);
  if (!matched) {
    failedAttempts += 1;
    if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
      lockedUntil = Date.now() + LOCKOUT_MS;
      failedAttempts = 0;
      const retryAfterSeconds = Math.ceil(LOCKOUT_MS / 1000);
      return {
        ok: false,
        status: 429,
        error: `Terlalu banyak percobaan PIN salah. Login dikunci sementara selama ${retryAfterSeconds} detik.`,
        remainingAttempts: 0,
        lockedUntil,
        retryAfterSeconds,
      };
    }
    const remainingAttempts = MAX_FAILED_ATTEMPTS - failedAttempts;
    return {
      ok: false,
      status: 401,
      error: `PIN tidak sesuai. Sisa percobaan: ${remainingAttempts}.`,
      remainingAttempts,
      lockedUntil: null,
    };
  }

  failedAttempts = 0;
  lockedUntil = 0;
  const token = createPinSession();
  return { ok: true, token };
}

export interface UpdatePinSettingsInput {
  enabled?: boolean;
  currentPin?: string;
  newPin?: string;
  autoLockMinutes?: number;
}

export async function updatePinSettings(
  input: UpdatePinSettingsInput,
  currentToken: string | null
): Promise<
  | {
      ok: true;
      config: StoredPinConfig;
      token: string | null;
    }
  | { ok: false; status: number; error: string }
> {
  const existing = await getOrInitPinConfig();
  const nextEnabled = typeof input.enabled === "boolean" ? input.enabled : existing.enabled;
  const isChangingPin = typeof input.newPin === "string" && input.newPin.length > 0;
  const isDisablingPin = existing.enabled && !nextEnabled;

  // Require current PIN verification whenever modifying or disabling an active PIN
  if (existing.enabled && (isChangingPin || isDisablingPin)) {
    if (!input.currentPin) {
      return {
        ok: false,
        status: 400,
        error: "Masukkan PIN saat ini untuk mengubah atau menonaktifkan keamanan PIN.",
      };
    }
    if (!verifyPinHash(input.currentPin, existing.pinHash, existing.pinSalt)) {
      return {
        ok: false,
        status: 401,
        error: "PIN saat ini tidak sesuai.",
      };
    }
  }

  let nextHash = existing.pinHash;
  let nextSalt = existing.pinSalt;
  let nextIsDefault = existing.isDefaultPin;

  if (isChangingPin) {
    if (!validatePinFormat(input.newPin!)) {
      return {
        ok: false,
        status: 400,
        error: `PIN baru harus terdiri dari ${PIN_MIN_LENGTH} hingga ${PIN_MAX_LENGTH} digit angka.`,
      };
    }
    const hashed = hashPin(input.newPin!);
    nextHash = hashed.hash;
    nextSalt = hashed.salt;
    nextIsDefault = false;
  }

  const nextAutoLock =
    typeof input.autoLockMinutes === "number" && Number.isFinite(input.autoLockMinutes)
      ? Math.max(0, Math.min(1440, Math.round(input.autoLockMinutes)))
      : existing.autoLockMinutes;

  const updated: StoredPinConfig = {
    enabled: nextEnabled,
    pinHash: nextHash,
    pinSalt: nextSalt,
    isDefaultPin: nextIsDefault,
    autoLockMinutes: nextAutoLock,
    updatedAt: new Date().toISOString(),
  };

  await persistPinConfig(updated);

  let issuedToken: string | null = null;
  if (updated.enabled) {
    if (isChangingPin) {
      // Keep this client authenticated with a fresh token and invalidate any other sessions
      issuedToken = createPinSession();
      revokeOtherSessions(issuedToken);
    } else if (!isSessionValid(currentToken, updated.autoLockMinutes)) {
      issuedToken = createPinSession();
    }
  } else {
    activeSessions.clear();
  }

  return { ok: true, config: updated, token: issuedToken };
}
