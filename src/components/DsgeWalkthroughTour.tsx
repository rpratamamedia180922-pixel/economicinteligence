import { useState } from "react";
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Play, RotateCcw, Zap } from "lucide-react";

interface DsgeWalkthroughTourProps {
  onClose?: () => void;
}

export function DsgeWalkthroughTour({ onClose }: DsgeWalkthroughTourProps) {
  const [currentStep, setCurrentStep] = useState<number>(0);

  const steps = [
    {
      title: "1. Guncangan Permintaan atau Penawaran (Shocks)",
      subtitle: "Titik Awal Impuls Makroekonomi",
      content: "Simulasi dimulai dengan adanya guncangan eksogen (ε_d atau ε_s). Guncangan permintaan menggeser kurva IS, sementara guncangan harga energi menaikkan biaya produksi perusahaan (cost-push shock).",
      formula: "ε_d,t = ρ_d ε_d,t-1 + u_d,t",
      insight: "Guncangan eksternal memicu deviasi variabel makro dari kondisi steady-state mereka.",
    },
    {
      title: "2. Respons Dinamis Kurva IS & NKPC",
      subtitle: "Mekanisme Penyesuaian Intertemporal",
      content: "Melalui Kurva IS Dinamis, ekspektasi konsumsi masa depan merespons suku bunga riil. Sementara itu, Kurva Phillips New Keynesian (NKPC) menentukan tingkat inflasi berdasarkan ekspektasi inflasi dan output gap.",
      formula: "y_t = E_t[y_t+1] - (1/σ)(i_t - E_t[π_t+1]) + g_t",
      insight: "Kekakuan harga nominal (Calvo pricing) membuat penyesuaian harga tidak seketika.",
    },
    {
      title: "3. Aturan Kebijakan Suku Bunga Taylor Rule",
      subtitle: "Intervensi Bank Sentral Aktif",
      content: "Bank sentral merespons lonjakan inflasi dan output gap dengan menaikkan suku bunga nominal sesuai aturan Taylor. Jika koefisien respons inflasi φ_π > 1 (Taylor Principle), suku bunga riil naik untuk mendinginkan perekonomian.",
      formula: "i_t = r* + π_t + φ_π(π_t - π*) + φ_y(y_t - y*)",
      insight: "Kunci stabilitas makroekonomi terletak pada komitmen bank sentral menaikkan suku bunga lebih tinggi daripada kenaikan inflasi.",
    },
    {
      title: "4. Konvergensi Menuju Keseimbangan Baru (Steady State)",
      subtitle: "Peredaman Guncangan dan Pemulihan",
      content: "Seiring berjalannya waktu (horizon 16 kuartal), persistensi guncangan meluruh (decay). Output gap kembali ke nol dan inflasi kembali ke target bank sentral (π*), menunjukkan efektivitas mekanisme stabilisasi.",
      formula: "lim (t→∞) y_t = 0, lim (t→∞) π_t = π*",
      insight: "Fungsi Respons Impuls (IRF) memperlihatkan bagaimana volatilitas diredam secara sistematis oleh kebijakan moneter.",
    },
  ];

  const step = steps[currentStep];

  return (
    <div className="bg-white border border-[#D6D1C7] rounded-xl p-6 shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-[#D6D1C7] pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#E3120B]/10 flex items-center justify-center text-[#E3120B]">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-[#E3120B]">
              Guided Walkthrough Tour · DSGE & Taylor Rule
            </span>
            <h3 className="text-base font-bold text-[#141414]">Animasi Alur Transmisi Kebijakan Moneter</h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#59554E]">
            Tahap {currentStep + 1} dari {steps.length}
          </span>
          {onClose && (
            <button
              onClick={onClose}
              className="text-xs text-[#59554E] hover:text-[#141414] px-2 py-1 bg-[#FAF8F5] border border-[#D6D1C7] rounded"
            >
              Tutup
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1">
          <span className="text-xs font-semibold text-[#006BA2] uppercase tracking-wider">{step.subtitle}</span>
          <h4 className="text-lg font-bold text-[#141414]">{step.title}</h4>
        </div>

        <p className="text-sm text-[#4A4640] leading-relaxed bg-[#FAF8F5] p-4 rounded-xl border border-[#D6D1C7]">
          {step.content}
        </p>

        <div className="bg-[#141414] text-[#FAF8F5] p-4 rounded-xl space-y-2 font-mono text-xs">
          <div className="text-[10px] uppercase text-[#A39E93] font-sans tracking-wider">Formulasi Matematis Terkait</div>
          <div className="text-[#00C2FF] font-bold">{step.formula}</div>
        </div>

        <div className="p-3 bg-[#EAF5F0] border border-[#146C43]/30 rounded-xl flex items-start gap-2.5 text-xs text-[#146C43]">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <span className="font-bold block mb-0.5">Analisis Akademik:</span>
            <span>{step.insight}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[#D6D1C7]">
        <button
          onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
          disabled={currentStep === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#FAF8F5] border border-[#D6D1C7] rounded-lg text-xs font-medium text-[#141414] disabled:opacity-40 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Sebelumnya
        </button>

        <div className="flex items-center gap-1">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className={`w-2 h-2 rounded-full transition-all ${
                idx === currentStep ? "bg-[#E3120B] w-6" : "bg-[#D6D1C7]"
              }`}
            />
          ))}
        </div>

        <button
          onClick={() => {
            if (currentStep < steps.length - 1) {
              setCurrentStep((prev) => prev + 1);
            } else {
              setCurrentStep(0);
            }
          }}
          className="flex items-center gap-1.5 px-4 py-1.5 bg-[#E3120B] hover:bg-[#C20F09] text-white rounded-lg text-xs font-semibold shadow-sm transition"
        >
          <span>{currentStep === steps.length - 1 ? "Ulangi Tour" : "Selanjutnya"}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
