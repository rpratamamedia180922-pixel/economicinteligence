import { SectionHeader } from "../components/UiPrimitives";
import { PinSettingsPanel } from "../components/PinSettingsPanel";
import { SupportedCurrency } from "../lib/formatters";
import { useAppStore } from "../store/useAppStore";

interface AppSettingsViewProps {
  onLockNow: () => Promise<void> | void;
}

export function AppSettingsView({ onLockNow }: AppSettingsViewProps) {
  const {
    language,
    currency,
    periodFilter,
    uiDensity,
    setLanguage,
    setCurrency,
    setPeriodFilter,
    setUiDensity,
  } = useAppStore();
  const isEn = language === "en";

  return (
    <div className="space-y-6">
      <SectionHeader
        title={isEn ? "PIN Security & Application Preferences" : "Keamanan PIN & Preferensi Aplikasi"}
        subtitle={
          isEn
            ? "Configure login PIN protection, inactivity auto-lock, UI density tokens, language, and reporting currency"
            : "Kelola perlindungan PIN login, kunci otomatis, kerapatan tampilan terminal, bahasa, dan mata uang pelaporan"
        }
      />

      <PinSettingsPanel onLockNow={onLockNow} />

      <section
        className="company-panel rounded-xl border border-[#2B3139] bg-[#1E2329]"
        aria-labelledby="workspace-prefs-title"
      >
        <h3 id="workspace-prefs-title" className="text-sm font-bold text-[#EAECEF]">
          {isEn ? "Workspace Display & Design Token Density" : "Preferensi Tampilan & Kerapatan Terminal"}
        </h3>
        <p className="mt-1 text-xs text-[#848E9C]">
          {isEn
            ? "Adjust interface density (comfortable vs compact terminal), display language, reporting currency, and default analytics horizon."
            : "Sesuaikan kerapatan layar (nyaman atau terminal padat), bahasa tampilan, mata uang pelaporan, dan rentang waktu analisis bawaan."}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="login-field">
            <label htmlFor="pref-density">{isEn ? "UI Density" : "Kerapatan Tampilan"}</label>
            <select
              id="pref-density"
              value={uiDensity}
              onChange={(e) => setUiDensity(e.target.value as "comfortable" | "compact")}
              className="min-h-11 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
            >
              <option value="comfortable">{isEn ? "Comfortable (Executive)" : "Nyaman (Eksekutif)"}</option>
              <option value="compact">{isEn ? "Compact (Data Terminal)" : "Padat (Terminal Data)"}</option>
            </select>
          </div>

          <div className="login-field">
            <label htmlFor="pref-language">{isEn ? "Language" : "Bahasa"}</label>
            <select
              id="pref-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "id" | "en")}
              className="min-h-11 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
            >
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="login-field">
            <label htmlFor="pref-currency">{isEn ? "Reporting Currency" : "Mata Uang Pelaporan"}</label>
            <select
              id="pref-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
              className="font-mono-tabular min-h-11 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
            >
              {["IDR", "USD", "EUR", "CNY", "JPY", "SGD", "MYR"].map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </div>

          <div className="login-field">
            <label htmlFor="pref-period">{isEn ? "Default Horizon" : "Periode Bawaan"}</label>
            <select
              id="pref-period"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as "6M" | "12M" | "24M")}
              className="font-mono-tabular min-h-11 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-xs text-[#EAECEF]"
            >
              <option value="6M">6M</option>
              <option value="12M">12M</option>
              <option value="24M">24M</option>
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}
