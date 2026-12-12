import { FormEvent, useEffect, useId, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  Delete,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { DatabaseModeInfo } from "../store/useAppStore";

interface PinLoginScreenProps {
  isDefaultPin: boolean;
  initialLockedUntil: number | null;
  databaseMode: DatabaseModeInfo | null;
  language: "id" | "en";
  onSuccess: (payload: {
    token: string;
    enabled: boolean;
    isDefaultPin: boolean;
    autoLockMinutes: number;
    updatedAt: string;
    databaseMode: DatabaseModeInfo;
  }) => void;
}

const KEYPAD_DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function PinLoginScreen({
  isDefaultPin,
  initialLockedUntil,
  databaseMode,
  language,
  onSuccess,
}: PinLoginScreenProps) {
  const isEn = language === "en";
  const formId = useId();
  const titleId = `${formId}-title`;
  const pinInputId = `${formId}-pin`;
  const pinHintId = `${formId}-hint`;
  const pinErrorId = `${formId}-error`;
  const toggleWarnId = `${formId}-toggle-warn`;

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [touched, setTouched] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(initialLockedUntil);
  const [lockSecondsLeft, setLockSecondsLeft] = useState<number>(0);

  useEffect(() => {
    setLockedUntil(initialLockedUntil);
  }, [initialLockedUntil]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!lockedUntil) {
      setLockSecondsLeft(0);
      return;
    }
    const updateCountdown = () => {
      const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setLockedUntil(null);
        setLockSecondsLeft(0);
        setErrorMessage(null);
      } else {
        setLockSecondsLeft(remaining);
      }
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 500);
    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  const validatePinClient = (value: string): string | null => {
    if (!value) {
      return isEn ? "Please enter your login PIN." : "Silakan masukkan PIN login Anda.";
    }
    if (!/^\d{4,8}$/.test(value)) {
      return isEn
        ? "PIN must contain 4 to 8 numeric digits."
        : "PIN harus terdiri dari 4 hingga 8 digit angka.";
    }
    return null;
  };

  const handlePinChange = (nextRaw: string) => {
    const cleaned = nextRaw.replace(/\D/g, "").slice(0, 8);
    setPin(cleaned);
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const handlePinBlur = () => {
    if (!pin) return;
    setTouched(true);
    const validationError = validatePinClient(pin);
    if (validationError) {
      setErrorMessage(validationError);
    }
  };

  const handleKeypadDigit = (digit: string) => {
    if (submitting || lockSecondsLeft > 0) return;
    setPin((prev) => (prev.length >= 8 ? prev : prev + digit));
    setErrorMessage(null);
  };

  const handleBackspace = () => {
    if (submitting || lockSecondsLeft > 0) return;
    setPin((prev) => prev.slice(0, -1));
    setErrorMessage(null);
  };

  const handleClear = () => {
    if (submitting || lockSecondsLeft > 0) return;
    setPin("");
    setErrorMessage(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || lockSecondsLeft > 0) return;

    setTouched(true);
    const clientError = validatePinClient(pin);
    if (clientError) {
      setErrorMessage(clientError);
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const resp = await fetch("/api/v1/auth/pin/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        if (typeof data?.lockedUntil === "number") {
          setLockedUntil(data.lockedUntil);
        }
        setErrorMessage(
          data?.error || (isEn ? "Incorrect PIN. Please try again." : "PIN tidak sesuai. Silakan coba lagi.")
        );
        setPin("");
        inputRef.current?.focus();
        return;
      }

      onSuccess({
        token: data.token,
        enabled: data.status?.enabled ?? true,
        isDefaultPin: data.status?.isDefaultPin ?? false,
        autoLockMinutes: data.status?.autoLockMinutes ?? 0,
        updatedAt: data.status?.updatedAt ?? new Date().toISOString(),
        databaseMode: data.status?.databaseMode ?? databaseMode ?? { mode: "embedded-pglite" },
      });
    } catch {
      setErrorMessage(
        isEn
          ? "Unable to reach the local application server. Please try again."
          : "Tidak dapat terhubung ke server aplikasi. Silakan coba lagi."
      );
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  const isInvalid = Boolean(errorMessage && (touched || errorMessage));
  const describedBy = isInvalid ? `${pinHintId} ${pinErrorId}` : pinHintId;

  return (
    <main className="login-screen flex min-h-screen items-center justify-center p-3 sm:p-5">
      <section
        className="login-card w-full max-w-md border p-5 sm:p-6"
        aria-labelledby={titleId}
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3">
          <div className="sidebar-brand-mark">
            <Activity className="h-5 w-5 stroke-[2.25]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="login-eyebrow text-[11px] font-semibold text-[#FCD535]">
              {isEn ? "Terminal Security Gate" : "Keamanan Akses Terminal"}
            </p>
            <h1 id={titleId} className="mt-0.5 text-xl font-bold tracking-tight text-white">
              Economic Intelligence OS
            </h1>
          </div>
        </div>

        <p className="login-copy mt-2 text-xs text-[#929AA5]">
          {isEn
            ? "Enter your application PIN to unlock macro intelligence, forecasting labs, and executive reports."
            : "Masukkan PIN aplikasi untuk membuka terminal intelijen ekonomi makro, forecasting, dan laporan eksekutif."}
        </p>

        {isDefaultPin && (
          <div
            className="mt-3 flex items-start gap-2 rounded-lg border border-[#0ECB81]/35 bg-[#0ECB81]/10 px-3 py-2 text-xs text-[#EAECEF]"
            role="note"
          >
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0ECB81]" aria-hidden="true" />
            <div>
              <strong className="font-semibold text-white">
                {isEn ? "Default PIN active: " : "PIN bawaan aktif: "}
                <span className="font-mono-tabular text-[#FCD535]">123456</span>
              </strong>
              <span className="block text-[11px] text-[#929AA5]">
                {isEn
                  ? "Change or disable PIN login anytime in Application Settings."
                  : "Ubah atau nonaktifkan PIN kapan saja di Pengaturan Aplikasi."}
              </span>
            </div>
          </div>
        )}

        <form
          method="POST"
          action="/api/v1/auth/pin/verify"
          className="login-form mt-4"
          aria-labelledby={titleId}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="login-field">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={pinInputId} className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#FCD535]" aria-hidden="true" />
                <span>{isEn ? "Application PIN" : "PIN Login Aplikasi"}</span>
                <span aria-hidden="true" className="text-[#F6465D]">*</span>
              </label>
              <button
                type="button"
                aria-pressed={showPin}
                aria-label={
                  showPin
                    ? isEn ? "Hide PIN" : "Sembunyikan PIN"
                    : isEn ? "Show PIN" : "Tampilkan PIN"
                }
                aria-describedby={toggleWarnId}
                onClick={() => setShowPin((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2B3139] bg-[#0B0E11] px-2.5 py-1 text-xs font-medium text-[#929AA5] transition-colors hover:border-[#FCD535] hover:text-white"
              >
                {showPin ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? "Hide" : "Sembunyikan"}</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? "Show" : "Tampilkan"}</span>
                  </>
                )}
              </button>
              <span id={toggleWarnId} className="visually-hidden">
                {isEn
                  ? "Warning: this will display your PIN on the screen."
                  : "Peringatan: tindakan ini akan menampilkan PIN Anda di layar."}
              </span>
            </div>

            {/* Format hint placed ABOVE input per Modern Web Guidance */}
            <p id={pinHintId} className="login-field-help">
              {isEn
                ? "Enter 4–8 numeric digits. You can type on keyboard or use the keypad below."
                : "Masukkan 4–8 digit angka. Anda dapat mengetik lewat keyboard atau tombol angka di bawah."}
            </p>

            <input
              ref={inputRef}
              id={pinInputId}
              name="pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]{4,8}"
              minLength={4}
              maxLength={8}
              required
              autoComplete="current-password"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="done"
              disabled={submitting || lockSecondsLeft > 0}
              value={pin}
              onChange={(e) => handlePinChange(e.target.value)}
              onBlur={handlePinBlur}
              aria-invalid={isInvalid ? "true" : "false"}
              aria-describedby={describedBy}
              placeholder="••••••"
              className="font-mono-tabular tracking-[0.35em] text-center"
            />

            {/* Visual dot progress indicator (decorative, keeps single accessible input) */}
            <div className="pin-dots" aria-hidden="true">
              {Array.from({ length: Math.max(6, pin.length) }).map((_, idx) => (
                <span
                  key={idx}
                  className={`pin-dot ${idx < pin.length ? "pin-dot-filled" : ""}`}
                />
              ))}
            </div>
          </div>

          {errorMessage && (
            <div
              id={pinErrorId}
              className="login-error flex items-start gap-2"
              role="status"
              aria-live="polite"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F6465D]" aria-hidden="true" />
              <span>
                {lockSecondsLeft > 0
                  ? isEn
                    ? `Too many failed PIN attempts. Try again in ${lockSecondsLeft}s.`
                    : `Terlalu banyak percobaan PIN salah. Coba lagi dalam ${lockSecondsLeft} detik.`
                  : errorMessage}
              </span>
            </div>
          )}

          {/* Numeric Quick Keypad */}
          <div
            className="pin-keypad"
            role="group"
            aria-label={isEn ? "Numeric keypad" : "Tombol angka PIN"}
          >
            {KEYPAD_DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={submitting || lockSecondsLeft > 0}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleKeypadDigit(digit)}
                className="pin-key"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              disabled={submitting || lockSecondsLeft > 0 || pin.length === 0}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClear}
              className="pin-key pin-key-muted"
            >
              {isEn ? "Clear" : "Hapus"}
            </button>
            <button
              type="button"
              disabled={submitting || lockSecondsLeft > 0}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleKeypadDigit("0")}
              className="pin-key"
            >
              0
            </button>
            <button
              type="button"
              disabled={submitting || lockSecondsLeft > 0 || pin.length === 0}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleBackspace}
              aria-label={isEn ? "Delete last digit" : "Hapus satu digit"}
              className="pin-key pin-key-muted"
            >
              <Delete className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting || lockSecondsLeft > 0}
            className="login-submit w-full"
          >
            {submitting
              ? isEn
                ? "Verifying PIN..."
                : "Memverifikasi PIN..."
              : lockSecondsLeft > 0
              ? isEn
                ? `Locked (${lockSecondsLeft}s)`
                : `Terkunci (${lockSecondsLeft}d)`
              : isEn
              ? "Unlock Application"
              : "Masuk ke Aplikasi"}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#2B3139] pt-3 text-[11px] text-[#848E9C]">
          <span>
            {databaseMode?.mode === "embedded-pglite"
              ? isEn
                ? "Embedded Local PostgreSQL Active"
                : "Database Lokal PostgreSQL Aktif"
              : "PostgreSQL Enterprise Connected"}
          </span>
          <span>
            {isEn
              ? "PIN configurable in Settings"
              : "PIN diatur di Pengaturan"}
          </span>
        </div>
      </section>
    </main>
  );
}
