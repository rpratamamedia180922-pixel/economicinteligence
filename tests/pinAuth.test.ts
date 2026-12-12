import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDatabase, ensureDatabaseReady } from "../src/db/index.ts";
import {
  DEFAULT_PIN,
  getOrInitPinConfig,
  hashPin,
  isSessionValid,
  resetPinAuthRuntimeStateForTests,
  revokeSession,
  updatePinSettings,
  validatePinFormat,
  verifyPinHash,
  verifyPinLogin,
} from "../src/services/pinAuthService.ts";

describe("PIN login authentication & application settings", () => {
  beforeEach(async () => {
    await ensureDatabaseReady();
    resetPinAuthRuntimeStateForTests();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it("validates 4 to 8 numeric digit PIN format", () => {
    expect(validatePinFormat("1234")).toBe(true);
    expect(validatePinFormat("123456")).toBe(true);
    expect(validatePinFormat("12345678")).toBe(true);
    expect(validatePinFormat("123")).toBe(false);
    expect(validatePinFormat("123456789")).toBe(false);
    expect(validatePinFormat("12ab56")).toBe(false);
  });

  it("hashes and verifies PINs using salted scrypt without storing plaintext", () => {
    const { hash, salt } = hashPin("654321");
    expect(hash).not.toContain("654321");
    expect(verifyPinHash("654321", hash, salt)).toBe(true);
    expect(verifyPinHash("123456", hash, salt)).toBe(false);
  });

  it("initializes enabled by default with default PIN 123456 and authenticates", async () => {
    const config = await getOrInitPinConfig();
    expect(config.enabled).toBe(true);
    expect(config.isDefaultPin).toBe(true);

    const failRes = await verifyPinLogin("000000");
    expect(failRes.ok).toBe(false);
    if (!failRes.ok) {
      expect(failRes.status).toBe(401);
      expect(failRes.remainingAttempts).toBe(4);
    }

    const okRes = await verifyPinLogin(DEFAULT_PIN);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(isSessionValid(okRes.token)).toBe(true);
      revokeSession(okRes.token);
      expect(isSessionValid(okRes.token)).toBe(false);
    }
  });

  it("requires current PIN to change PIN or disable PIN protection in settings", async () => {
    const login = await verifyPinLogin(DEFAULT_PIN);
    expect(login.ok).toBe(true);
    const token = login.ok ? login.token : null;

    // Missing current PIN must be rejected
    const missingCurrent = await updatePinSettings({ newPin: "889900" }, token);
    expect(missingCurrent.ok).toBe(false);
    if (!missingCurrent.ok) expect(missingCurrent.status).toBe(400);

    // Wrong current PIN must be rejected
    const wrongCurrent = await updatePinSettings(
      { currentPin: "999999", newPin: "889900" },
      token
    );
    expect(wrongCurrent.ok).toBe(false);
    if (!wrongCurrent.ok) expect(wrongCurrent.status).toBe(401);

    // Valid PIN update clears isDefaultPin and persists new PIN + autoLockMinutes
    const changed = await updatePinSettings(
      { currentPin: DEFAULT_PIN, newPin: "889900", autoLockMinutes: 15 },
      token
    );
    expect(changed.ok).toBe(true);
    if (changed.ok) {
      expect(changed.config.isDefaultPin).toBe(false);
      expect(changed.config.autoLockMinutes).toBe(15);
      expect(changed.token).toBeTruthy();
    }

    // Old default PIN no longer works, new PIN works
    const oldAttempt = await verifyPinLogin(DEFAULT_PIN);
    expect(oldAttempt.ok).toBe(false);
    const newAttempt = await verifyPinLogin("889900");
    expect(newAttempt.ok).toBe(true);
    const newToken = newAttempt.ok ? newAttempt.token : null;

    // Disable PIN protection after verifying current PIN
    const disabled = await updatePinSettings(
      { enabled: false, currentPin: "889900" },
      newToken
    );
    expect(disabled.ok).toBe(true);
    if (disabled.ok) {
      expect(disabled.config.enabled).toBe(false);
    }

    // Re-enable PIN protection retains custom PIN 889900
    const reenabled = await updatePinSettings({ enabled: true }, null);
    expect(reenabled.ok).toBe(true);
    const verifyAgain = await verifyPinLogin("889900");
    expect(verifyAgain.ok).toBe(true);
  });

  it("locks login temporarily after 5 consecutive failed PIN attempts", async () => {
    for (let i = 0; i < 4; i++) {
      const attempt = await verifyPinLogin("0000");
      expect(attempt.ok).toBe(false);
      if (!attempt.ok) expect(attempt.status).toBe(401);
    }
    const fifth = await verifyPinLogin("0000");
    expect(fifth.ok).toBe(false);
    if (!fifth.ok) {
      expect(fifth.status).toBe(429);
      expect(fifth.lockedUntil).toBeGreaterThan(Date.now());
    }
  });
});
