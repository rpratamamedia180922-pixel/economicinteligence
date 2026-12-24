import { useState } from "react";
import { BookOpen, ChevronRight, ChevronLeft, Play, RotateCcw, Award, CheckCircle2 } from "lucide-react";
import { EconomicTheoryEntry } from "../lib/economicTheoriesTypes";

interface TheoryWalkthroughTourProps {
  theory: EconomicTheoryEntry;
  onClose?: () => void;
}

export function TheoryWalkthroughTour({ theory, onClose }: TheoryWalkthroughTourProps) {
  const [currentStep, setCurrentStep] = useState<number>(0);

  const steps = [
    {
      title: "1. Latar Belakang & Premis Dasar",
      subtitle: `Tokoh Utama: ${theory.economist} (${theory.year})`,
      content: `Teori ${theory.titleId} (${theory.titleEn}) dikembangkan dalam domain ${theory.domainLabel} dengan JEL Code ${theory.jelCode}. Premis utamanya berfokus pada ${theory.summaryId}.`,
      equation: theory.formula,
      insight: "Pahami konteks sejarah dan asumsi dasar sebelum menganalisis keseimbangan pasar.",
    },
    {
      title: "2. Mekanisme & Transisi Variabel",
      subtitle: "Interaksi Hubungan Sebab-Akibat",
      content: `Saat terjadi perubahan parameter kebijakan atau guncangan eksternal (seperti kenaikan belanja fiskal atau suku bunga), mekanisme transmisi mengalir melalui variabel endogen utama kurva ${theory.chartType}.`,
      equation: `ΔParameter → Pergeseran Kurva → Penyesuaian Harga/Output (E*)`,
      insight: "Perhatikan bagaimana kurva bergeser secara paralel maupun rotasional merespons guncangan.",
    },
    {
      title: "3. Implikasi Kebijakan & Keseimbangan",
      subtitle: "Keseimbangan Jangka Pendek vs Panjang",
      content: `Dalam keseimbangan akhir (E*), teori ini memandu otoritas fiskal dan moneter dalam merumuskan kebijakan stabilisasi ekonomi makro untuk meminimalisir deviasi output gap dan inflasi.`,
      equation: `Y* = f(Policy, Expectations, Shocks)`,
      insight: "Kebijakan optimal mempertimbangkan trade-off antara stabilitas harga dan pertumbuhan ekonomi.",
    },
  ];

  const step = steps[currentStep];

  return (
    <div className="bg-white border border-[#D6D1C7] rounded-xl p-6 shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-[#D6D1C7] pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#E3120B]/10 flex items-center justify-center text-[#E3120B]">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-[#E3120B]">
              Guided Walkthrough Tour
            </span>
            <h3 className="text-base font-bold text-[#141414]">{theory.titleId}</h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#59554E]">
            Langkah {currentStep + 1} dari {steps.length}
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
          <div className="text-[10px] uppercase text-[#A39E93] font-sans tracking-wider">Formulasi & Relasi Matematis</div>
          <div className="text-[#00C2FF] font-bold">{step.equation}</div>
        </div>

        <div className="p-3 bg-[#EAF5F0] border border-[#146C43]/30 rounded-xl flex items-start gap-2.5 text-xs text-[#146C43]">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <span className="font-bold block mb-0.5">Catatan Akademik:</span>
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
