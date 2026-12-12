import { FormEvent, useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import { apiFetch } from "../lib/apiClient";
import { DatabaseModeInfo, useAppStore } from "../store/useAppStore";

interface PinSettingsResponse {
  enabled: boolean;
  isDefaultPin: boolean;
  autoLockMinutes: number;
  updatedAt: string;
  minLength: number;
  maxLength: number;
  databaseMode: DatabaseModeInfo;
}

interface PinSettingsPanelProps {
  onLockNow: () => Promise<void> | void;
}

const AUTO_LOCK_OPTIONS = [
  { value: 0, labelId: "Nonaktif (hanya kunci manual / saat tutup aplikasi)", labelEn: "Disabled (manual lock / on app restart)" },
  { value: 5, labelId: "5 menit tidak aktif", labelEn: "After 5 minutes of inactivity" },
  { value: 15, labelId: "15 menit tidak aktif", labelEn: "After 15 minutes of inactivity" },
  { value: 30, labelId: "30 menit tidak aktif", labelEn: "After 30 minutes of inactivity" },
  { value: 60, labelId: "60 menit tidak aktif", labelEn: "After 60 minutes of inactivity" },
];

export function PinSettingsPanel({ onLockNow }: PinSettingsPanelProps) {
  const {
    language,
    pinEnabled,
    pinIsDefault,
    pinAutoLockMinutes,
    pinUpdatedAt,
    pinDatabaseMode,
    setPinState,
  } = useAppStore();
  const isEn = language === "en";

  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const switchId = `${baseId}-switch`;
  const autoLockId = `${baseId}-autolock`;
  const currentPinId = `${baseId}-current-pin`;
  const newPinId = `${baseId}-new-pin`;
  const confirmPinId = `${baseId}-confirm-pin`;
  const newPinHintId = `${baseId}-new-pin-hint`;
  const errorId = `${baseId}-error`;
  const toggleWarnId = `${baseId}-toggle-warn`;

  const currentPinRef = useRef<HTMLInputElement | null>(null);
  const newPinRef = useRef<HTMLInputElement | null>(null);
  const confirmPinRef = useRef<HTMLInputElement | null>(null);

  const [enabledDraft, setEnabledDraft] = useState(pinEnabled);
  const [autoLockDraft, setAutoLockDraft] = useState(pinAutoLockMinutes);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPins, setShowPins] = useState(false);

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<"current" | "new" | "confirm" | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Conditionally load native HTML <input type="checkbox" switch> polyfill only when unsupported
  useEffect(() => {
    if (typeof window !== "undefined" && !("switch" in HTMLInputElement.prototype)) {
      void import("input-switch-polyfill");
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      setLoading(true);
      try {
        const res = await apiFetch<PinSettingsResponse>("/api/v1/auth/pin/settings");
        if (!active) return;
        setPinState({
          loaded: true,
          enabled: res.enabled,
          isDefault: res.isDefaultPin,
          autoLockMinutes: res.autoLockMinutes,
          updatedAt: res.updatedAt,
          databaseMode: res.databaseMode,
        });
        setEnabledDraft(res.enabled);
        setAutoLockDraft(res.autoLockMinutes);
      } catch {
        // Store state already holds latest known status
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadSettings();
    return () => {
      active = false;
    };
  }, [setPinState]);

  const isDisabling = pinEnabled && !enabledDraft;
  const isChangingPin = newPin.length > 0 || confirmPin.length > 0;
  const needsCurrentPin = pinEnabled && (isDisabling || isChangingPin);

  const cleanDigits = (raw: string) => raw.replace(/\D/g, "").slice(0, 8);

  const clearErrors = () => {
    if (errorMessage) setErrorMessage(null);
    if (fieldError) setFieldError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    setSuccessMessage(null);
    clearErrors();

    if (needsCurrentPin && !currentPin) {
      setFieldError("current");
      setErrorMessage(
        isEn
          ? "Enter your current PIN to change or disable PIN login."
          : "Masukkan PIN saat ini untuk mengubah atau menonaktifkan PIN login."
      );
      currentPinRef.current?.focus();
      return;
    }

    if (isChangingPin) {
      if (!/^\d{4,8}$/.test(newPin)) {
        setFieldError("new");
        setErrorMessage(
          isEn
            ? "New PIN must be 4 to 8 numeric digits."
            : "PIN baru harus terdiri dari 4 hingga 8 digit angka."
        );
        newPinRef.current?.focus();
        return;
      }
      if (newPin !== confirmPin) {
        setFieldError("confirm");
        setErrorMessage(
          isEn
            ? "PIN confirmation does not match the new PIN."
            : "Konfirmasi PIN baru tidak cocok dengan PIN baru."
        );
        confirmPinRef.current?.focus();
        return;
      }
    }

    setSaving(true);
    try {
      const payload: {
        enabled: boolean;
        autoLockMinutes: number;
        currentPin?: string;
        newPin?: string;
      } = {
        enabled: enabledDraft,
        autoLockMinutes: autoLockDraft,
      };
      if (currentPin) payload.currentPin = currentPin;
      if (newPin) payload.newPin = newPin;

      const res = await apiFetch<{
        ok: boolean;
        token: string | null;
        settings: PinSettingsResponse;
      }>("/api/v1/auth/pin/settings", {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      setPinState({
        enabled: res.settings.enabled,
        isDefault: res.settings.isDefaultPin,
        autoLockMinutes: res.settings.autoLockMinutes,
        updatedAt: res.settings.updatedAt,
        databaseMode: res.settings.databaseMode,
        authenticated: true,
        ...(res.token ? { token: res.token } : {}),
      });
      setEnabledDraft(res.settings.enabled);
      setAutoLockDraft(res.settings.autoLockMinutes);
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setSuccessMessage(
        newPin
          ? isEn
            ? "Login PIN and security settings have been saved."
            : "PIN login baru dan pengaturan keamanan berhasil disimpan."
          : res.settings.enabled
          ? isEn
            ? "PIN login security is active and settings were saved."
            : "Keamanan PIN login aktif dan pengaturan berhasil disimpan."
          : isEn
          ? "PIN login has been disabled. The app will open directly without PIN."
          : "PIN login berhasil dinonaktifkan. Aplikasi akan terbuka langsung tanpa PIN."
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : isEn
          ? "Failed to save PIN settings."
          : "Gagal menyimpan pengaturan PIN.";
      setErrorMessage(message);
      if (needsCurrentPin) {
        setFieldError("current");
        currentPinRef.current?.focus();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="pin-settings-panel" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#FCD535]" aria-hidden="true" />
            <p className="login-eyebrow text-[11px] font-semibold text-[#0ECB81]">
              {isEn ? "Application Login Security" : "Keamanan Login Aplikasi"}
            </p>
          </div>
          <h3 id={headingId} className="mt-1 text-base font-semibold text-[#EAECEF]">
            {isEn ? "Login PIN Configuration" : "Pengaturan PIN Login Aplikasi"}
          </h3>
          <p className="mt-1 text-xs text-[#929AA5]">
            {isEn
              ? "Configure whether the app asks for a PIN on startup, update your 4–8 digit PIN, or enable idle auto-lock."
              : "Atur apakah aplikasi meminta PIN saat dibuka, ubah PIN 4–8 digit, atau aktifkan kunci otomatis saat tidak digunakan."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              pinEnabled
                ? "border-[#0ECB81]/40 bg-[#0ECB81]/10 text-[#0ECB81]"
                : "border-[#FCD535]/40 bg-[#FCD535]/10 text-[#FCD535]"
            }`}
          >
            {pinEnabled ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "PIN Active" : "PIN Aktif"}</span>
              </>
            ) : (
              <>
                <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "PIN Disabled" : "PIN Nonaktif"}</span>
              </>
            )}
          </span>

          {pinEnabled && (
            <button
              type="button"
              onClick={() => void onLockNow()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B3139] bg-[#2B3139] px-3 py-1.5 text-xs font-medium text-[#EAECEF] transition-colors hover:border-[#FCD535]"
            >
              <Lock className="h-3.5 w-3.5 text-[#FCD535]" aria-hidden="true" />
              <span>{isEn ? "Lock Now" : "Kunci Aplikasi"}</span>
            </button>
          )}
        </div>
      </div>

      {pinEnabled && pinIsDefault && (
        <div
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#FCD535]/40 bg-[#FCD535]/10 px-3.5 py-2.5 text-xs text-[#FCE2A6]"
          role="note"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCD535]" aria-hidden="true" />
          <span>
            {isEn
              ? "You are still using the default PIN (123456). Enter 123456 as Current PIN below to set your own personal PIN."
              : "Saat ini masih menggunakan PIN bawaan (123456). Masukkan 123456 pada kolom PIN Saat Ini di bawah untuk mengganti ke PIN pribadi Anda."}
          </span>
        </div>
      )}

      {successMessage && (
        <div
          className="mt-4 flex items-start gap-2 rounded-lg border border-[#0ECB81]/40 bg-[#0ECB81]/10 px-3.5 py-2.5 text-xs text-[#C4F6E7]"
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0ECB81]" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          id={errorId}
          className="login-error mt-4 flex items-start gap-2"
          role="status"
          aria-live="polite"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F6465D]" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form
        method="POST"
        action="/api/v1/auth/pin/settings"
        className="pin-settings-form mt-5"
        aria-labelledby={headingId}
        onSubmit={handleSubmit}
        noValidate
      >
        {/* Native HTML Switch Toggle */}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-[#2B3139]/80 bg-[#0B0E11]/60 px-4 py-3.5">
          <div>
            <label htmlFor={switchId} className="block text-sm font-medium text-[#EAECEF] cursor-pointer">
              {isEn ? "Require PIN to open application" : "Wajibkan PIN saat masuk aplikasi"}
            </label>
            <p className="mt-0.5 text-xs text-[#929AA5]">
              {enabledDraft
                ? isEn
                  ? "Users must enter the PIN before accessing workspace data."
                  : "Pengguna harus memasukkan PIN sebelum dapat mengakses data workspace."
                : isEn
                ? "Application opens directly without requesting a PIN."
                : "Aplikasi terbuka langsung tanpa meminta PIN."}
            </p>
          </div>
          <input
            id={switchId}
            name="pinEnabled"
            type="checkbox"
            {...({ switch: "" } as Record<string, string>)}
            checked={enabledDraft}
            disabled={loading || saving}
            onChange={(e) => {
              setEnabledDraft(e.target.checked);
              setSuccessMessage(null);
              clearErrors();
            }}
            className="pin-switch-control"
          />
        </div>

        {/* Auto-lock selector */}
        <div className="login-field">
          <label htmlFor={autoLockId}>
            {isEn ? "Automatic Lock (Inactivity Timeout)" : "Kunci Otomatis (Saat Tidak Aktif)"}
          </label>
          <select
            id={autoLockId}
            name="autoLockMinutes"
            value={autoLockDraft}
            disabled={!enabledDraft || saving}
            onChange={(e) => {
              setAutoLockDraft(Number(e.target.value));
              setSuccessMessage(null);
            }}
            className="min-h-12 w-full rounded-xl border border-[#2B3139] bg-[#0B0E11]/70 px-3 py-2.5 text-sm text-[#EAECEF] disabled:opacity-50"
          >
            {AUTO_LOCK_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {isEn ? opt.labelEn : opt.labelId}
              </option>
            ))}
          </select>
        </div>

        {/* PIN Credential Fields */}
        <fieldset className="space-y-4 rounded-xl border border-[#2B3139]/80 bg-[#0B0E11]/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="text-xs font-semibold tracking-wide text-[#FCD535] uppercase">
              {isEn ? "Change or Verify PIN" : "Ubah atau Verifikasi PIN"}
            </legend>
            <button
              type="button"
              aria-pressed={showPins}
              aria-label={
                showPins
                  ? isEn ? "Hide PIN inputs" : "Sembunyikan input PIN"
                  : isEn ? "Show PIN inputs" : "Tampilkan input PIN"
              }
              aria-describedby={toggleWarnId}
              onClick={() => setShowPins((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2B3139] bg-[#1E2329] px-2.5 py-1 text-xs font-medium text-[#929AA5] hover:border-[#FCD535]/60 hover:text-[#EAECEF]"
            >
              {showPins ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? "Hide PIN" : "Sembunyikan PIN"}</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? "Show PIN" : "Tampilkan PIN"}</span>
                </>
              )}
            </button>
            <span id={toggleWarnId} className="visually-hidden">
              {isEn
                ? "Warning: this will display your PIN values on the screen."
                : "Peringatan: tindakan ini akan menampilkan angka PIN di layar."}
            </span>
          </div>

          {pinEnabled && (
            <div className="login-field">
              <label htmlFor={currentPinId}>
                {isEn ? "Current PIN" : "PIN Saat Ini"}
                {needsCurrentPin && <span aria-hidden="true" className="ml-1 text-[#F6465D]">*</span>}
              </label>
              <p className="login-field-help">
                {isEn
                  ? "Required when changing PIN or disabling PIN protection."
                  : "Wajib diisi jika Anda mengubah PIN atau menonaktifkan keamanan PIN."}
              </p>
              <input
                ref={currentPinRef}
                id={currentPinId}
                name="currentPin"
                type={showPins ? "text" : "password"}
                inputMode="numeric"
                autoComplete="current-password"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={8}
                required={needsCurrentPin}
                value={currentPin}
                onChange={(e) => {
                  setCurrentPin(cleanDigits(e.target.value));
                  clearErrors();
                }}
                aria-invalid={fieldError === "current" ? "true" : "false"}
                aria-describedby={fieldError === "current" ? errorId : undefined}
                placeholder={pinIsDefault ? "123456" : "••••••"}
                className="font-mono-tabular tracking-[0.25em]"
              />
            </div>
          )}

          {enabledDraft && (
            <>
              <div className="login-field">
                <label htmlFor={newPinId}>
                  {isEn ? "New PIN (optional if keeping current PIN)" : "PIN Baru (kosongkan jika tidak mengubah PIN)"}
                </label>
                <p id={newPinHintId} className="login-field-help">
                  {isEn
                    ? "4 to 8 numeric digits. Stored securely using salted scrypt hash (never in plaintext)."
                    : "4 hingga 8 digit angka. Disimpan aman dengan hash scrypt + salt acak (tidak pernah plaintext)."}
                </p>
                <input
                  ref={newPinRef}
                  id={newPinId}
                  name="newPin"
                  type={showPins ? "text" : "password"}
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  minLength={4}
                  maxLength={8}
                  autoComplete="new-password"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(cleanDigits(e.target.value));
                    clearErrors();
                  }}
                  aria-invalid={fieldError === "new" ? "true" : "false"}
                  aria-describedby={
                    fieldError === "new" ? `${newPinHintId} ${errorId}` : newPinHintId
                  }
                  placeholder={isEn ? "Enter 4–8 digits" : "Masukkan 4–8 digit"}
                  className="font-mono-tabular tracking-[0.25em]"
                />
              </div>

              <div className="login-field">
                <label htmlFor={confirmPinId}>
                  {isEn ? "Confirm New PIN" : "Konfirmasi PIN Baru"}
                </label>
                <input
                  ref={confirmPinRef}
                  id={confirmPinId}
                  name="confirmPin"
                  type={showPins ? "text" : "password"}
                  inputMode="numeric"
                  pattern="[0-9]{4,8}"
                  minLength={4}
                  maxLength={8}
                  autoComplete="new-password"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(cleanDigits(e.target.value));
                    clearErrors();
                  }}
                  aria-invalid={fieldError === "confirm" ? "true" : "false"}
                  aria-describedby={fieldError === "confirm" ? errorId : undefined}
                  placeholder={isEn ? "Repeat new PIN" : "Ulangi PIN baru"}
                  className="font-mono-tabular tracking-[0.25em]"
                />
              </div>
            </>
          )}
        </fieldset>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button type="submit" disabled={saving || loading} className="login-submit px-5">
            {saving
              ? isEn
                ? "Saving Settings..."
                : "Menyimpan Pengaturan..."
              : isEn
              ? "Save PIN Settings"
              : "Simpan Pengaturan PIN"}
          </button>

          {pinUpdatedAt && (
            <span className="font-mono-tabular text-[11px] text-[#929AA5]">
              {isEn ? "Last updated: " : "Terakhir diubah: "}
              {new Date(pinUpdatedAt).toLocaleString(isEn ? "en-US" : "id-ID")}
            </span>
          )}
        </div>
      </form>

      {/* Local Storage / Database Info */}
      {pinDatabaseMode && (
        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#2B3139] bg-[#0B0E11]/60 px-3.5 py-2.5 text-xs text-[#929AA5]">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#FCD535]" aria-hidden="true" />
          <div className="min-w-0">
            <div className="font-medium text-[#EAECEF]">
              {pinDatabaseMode.mode === "embedded-pglite"
                ? isEn
                  ? "Embedded Local PostgreSQL (Standalone Mode)"
                  : "Database Lokal PostgreSQL Tertanam (Mode Mandiri)"
                : isEn
                ? "External PostgreSQL Connected"
                : "Terhubung ke PostgreSQL Eksternal"}
            </div>
            {pinDatabaseMode.dataDir && (
              <div className="font-mono-tabular mt-0.5 truncate text-[11px] text-[#929AA5]" title={pinDatabaseMode.dataDir}>
                {isEn ? "Data directory: " : "Lokasi penyimpanan: "}
                {pinDatabaseMode.dataDir}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
