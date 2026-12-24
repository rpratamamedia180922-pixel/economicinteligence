import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  CartelStabilityAnalysis,
  EquilibriumOutcome,
  OligopolyParams,
} from "../engines/oligopolyGameEngine";

interface OligopolyWalkthroughPanelProps {
  params: OligopolyParams;
  cournot: EquilibriumOutcome;
  bertrand: EquilibriumOutcome;
  stackelberg: EquilibriumOutcome;
  cartel: EquilibriumOutcome;
  perfectCompetition: EquilibriumOutcome;
  stability: CartelStabilityAnalysis;
}

export function OligopolyWalkthroughPanel({
  params,
  cournot,
  bertrand,
  stackelberg,
  cartel,
  perfectCompetition,
  stability,
}: OligopolyWalkthroughPanelProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  const a = params.demandInterceptA;
  const b = params.demandSlopeB;
  const c1 = params.marginalCost1;
  const c2 = params.marginalCost2;
  const g = params.substitutability;

  const steps = [
    {
      title: "01. Struktur Permintaan & Interdependensi Strategis",
      subtitle: "Mengapa Oligopoli Berbeda dari Monopoli dan Persaingan Sempurna",
      narrative:
        "Di pasar oligopoli, keputusan output atau harga satu perusahaan secara langsung menggeser permintaan residual pesaingnya. Dengan parameter aktif Anda, setiap unit tambahan yang diproduksi Pesero 2 menekan harga jual Pesero 1 sebesar b × γ.",
      formulaTitle: "Fungsi Permintaan Terbalik (Singh–Vives / Bowley)",
      formula: `Pᵢ(qᵢ, qⱼ) = ${a} − ${b.toFixed(1)}(qᵢ + ${g.toFixed(2)}·qⱼ)`,
      liveResult: `γ = ${g.toFixed(2)} (${g >= 0.999 ? "Barang Homogen Sempurna" : g === 0 ? "Dua Monopoli Independen" : "Produk Terdiferensiasi"}) · P pada Q=0 adalah ${a.toFixed(0)}`,
      takeaway:
        "Semakin tinggi γ mendekati 1, semakin ketat substitusi antarproduk sehingga efek kanibalisasi harga pesaing menjadi lebih tajam.",
    },
    {
      title: "02. Fungsi Reaksi Terbaik (Best Response) & Ekuilibrium Cournot–Nash",
      subtitle: "Kompetisi Kuantitas Simultan (1838)",
      narrative:
        "Setiap perusahaan memaksimalkan laba dengan menganggap output pesaing tetap (dugaan Cournot). Titik potong kedua kurva reaksi (BR₁ dan BR₂) membentuk Ekuilibrium Nash: tidak ada perusahaan yang memperoleh tambahan laba dengan mengubah output secara sepihak.",
      formulaTitle: "Kurva Reaksi & Titik Potong Cournot",
      formula: `BR₁(q₂) = (${a} − ${c1} − ${(b * g).toFixed(2)}·q₂) / ${(2 * b).toFixed(2)}   |   BR₂(q₁) = (${a} − ${c2} − ${(b * g).toFixed(2)}·q₁) / ${(2 * b).toFixed(2)}`,
      liveResult: `Cournot–Nash aktif: q₁* = ${cournot.q1.toFixed(2)}, q₂* = ${cournot.q2.toFixed(2)} → P* = ${cournot.avgPrice.toFixed(2)} | π₁ = ${cournot.profit1.toFixed(1)}, π₂ = ${cournot.profit2.toFixed(1)}`,
      takeaway:
        cournot.isCornerSolution
          ? cournot.cornerNote ?? "Asimetri biaya ekstrem menghasilkan solusi sudut (monopoli de facto)."
          : "Pada ekuilibrium Cournot, kurva isoprofit Perusahaan 1 tepat vertikal di atas kurva reaksi BR₁.",
    },
    {
      title: "03. Keunggulan Penggerak Pertama (Stackelberg, 1934)",
      subtitle: "Kompetisi Kuantitas Sekuensial & Komitmen Kapasitas",
      narrative:
        "Jika Perusahaan 1 bergerak terlebih dahulu sebagai Pemimpin (Leader), ia menyisipkan fungsi reaksi Pengikut BR₂(q₁) ke dalam fungsi labanya. Secara geometris, pemimpin memilih titik singgung antara kurva isoprofit tertingginya dan garis reaksi BR₂.",
      formulaTitle: "Optimisasi Subgame Perfect (Backward Induction)",
      formula: `max_{q₁} π₁(q₁, BR₂(q₁))   ⇒   q₁ˢ = (${a}(2−${g.toFixed(2)}) − 2·${c1} + ${g.toFixed(2)}·${c2}) / ${(2 * b * (2 - g * g)).toFixed(2)}`,
      liveResult: `Stackelberg: q₁ˢ = ${stackelberg.q1.toFixed(2)}, q₂ˢ = ${stackelberg.q2.toFixed(2)} | Δπ₁ (First-Mover Advantage) = ${(stackelberg.profit1 - cournot.profit1 >= 0 ? "+" : "")}${(stackelberg.profit1 - cournot.profit1).toFixed(1)}`,
      takeaway:
        "Kemampuan berkomitmen pada kapasitas produksi besar memaksa pesaing yang rasional untuk mundur dan menerima pangsa pasar lebih kecil.",
    },
    {
      title: "04. Kompetisi Harga & Paradoks Bertrand (1883)",
      subtitle: "Mengapa Harga Lebih Agresif Dibandingkan Kuantitas",
      narrative:
        "Saat perusahaan bersaing menggunakan harga (strategic complements), fungsi reaksi mereka miring ke atas: penurunan harga pesaing memicu penurunan harga balasan. Untuk produk homogen dengan biaya identik, banting harga berhenti tepat di P = MC (laba ekonomi nol).",
      formulaTitle: "Kurva Reaksi Harga Bertrand (Singh–Vives)",
      formula:
        g >= 0.9999
          ? `Barang Homogen: p* = max(c₁, c₂) jika asimetris, atau p* = c = ${c1} jika simetris`
          : `BRᵢ(pⱼ) = [${(a * (1 - g)).toFixed(1)} + cᵢ + ${g.toFixed(2)}·pⱼ] / 2`,
      liveResult: `Bertrand aktif: P₁* = ${bertrand.p1.toFixed(2)}, P₂* = ${bertrand.p2.toFixed(2)} | P_Bertrand − P_Cournot = ${(bertrand.avgPrice - cournot.avgPrice).toFixed(2)}`,
      takeaway:
        "Perbedaan harga Bertrand yang selalu lebih rendah atau sama dengan Cournot menunjukkan bahwa variabel strategis (harga vs kuantitas) menentukan kekuatan pasar.",
    },
    {
      title: "05. Stabilitas Kartel & Teorema Folk (Permainan Berulang)",
      subtitle: "Strategi Grim Trigger untuk Menahan Godaan Defeksi",
      narrative:
        "Dalam permainan satu tahap, kesepakatan kartel selalu tidak stabil karena setiap anggota tergoda melakukan defeksi (ekspansi kuota atau potong harga). Dalam permainan berulang tanpa batas, kolusi dapat bertahan bila perusahaan cukup sabar (faktor diskonto δ ≥ δ*).",
      formulaTitle: "Syarat Insentif Grim Trigger (Folk Theorem)",
      formula: `δ ≥ δ* = (π_defeksi − π_kartel) / (π_defeksi − π_hukuman)`,
      liveResult:
        stability.bindingDiscountFactor !== null
          ? `Ambang kesabaran pengikat δ* = ${stability.bindingDiscountFactor.toFixed(3)} (π_kartel=${stability.cartelProfit1.toFixed(0)}, π_defeksi=${stability.defectProfit1.toFixed(0)}, π_nash=${stability.punishmentProfit1.toFixed(0)})`
          : "Tidak ada insentif defeksi ketat pada parameter saat ini.",
      takeaway:
        "Semakin besar keuntungan defeksi jangka pendek dibanding hukuman jangka panjang, semakin tinggi kesabaran minimum δ* yang dibutuhkan agar kartel tidak pecah.",
    },
    {
      title: "06. Kesejahteraan Sosial, DWL & Batas Persaingan Sempurna",
      subtitle: "Implikasi Regulasi Persaingan Usaha (Antitrust)",
      narrative:
        "Oligopoli mengalihkan surplus konsumen menjadi laba produsen sekaligus menciptakan kehilangan bobot mati (Deadweight Loss). Saat jumlah perusahaan N meningkat, indeks Lerner dan HHI menurun menuju titik persaingan sempurna (P = MC, DWL = 0).",
      formulaTitle: "Identitas Kesejahteraan & Indeks Lerner",
      formula: `TS = CS + PS   |   DWL = TS_PC − TS   |   Lᵢ = (Pᵢ − cᵢ) / Pᵢ`,
      liveResult: `DWL Kartel: ${cartel.deadweightLoss.toFixed(1)} · DWL Cournot: ${cournot.deadweightLoss.toFixed(1)} · DWL Bertrand: ${bertrand.deadweightLoss.toFixed(1)} · TS Maksimum (PC): ${perfectCompetition.totalWelfare.toFixed(1)}`,
      takeaway:
        "Otoritas persaingan usaha menilai merger menggunakan kenaikan HHI dan kekuatan penetapan harga (Lerner Index) untuk mencegah terbentuknya DWL yang merugikan konsumen.",
    },
  ];

  useEffect(() => {
    if (!autoPlay) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setAutoPlay(false);
      return;
    }
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % steps.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [autoPlay, steps.length]);

  const current = steps[stepIndex];

  return (
    <div className="space-y-5">
      {/* Step selector bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DA] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {steps.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setStepIndex(idx);
              }}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                idx === stepIndex
                  ? "bg-[#121212] text-white"
                  : "border border-[#D6D1C7] bg-white text-[#59554E] hover:border-[#121212] hover:text-[#121212]"
              }`}
            >
              Tahap {idx + 1}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B] whitespace-nowrap shrink-0"
          >
            {autoPlay ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Jeda Tur
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Putar Otomatis
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setAutoPlay(false);
              setStepIndex(0);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#59554E] hover:text-[#121212] whitespace-nowrap shrink-0"
            aria-label="Ulangi panduan dari tahap 1"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Ulang
          </button>
        </div>
      </div>

      {/* Active step content */}
      <div className="space-y-4">
        <div>
          <div className="text-xs font-semibold text-[#006BA2]">
            {current.subtitle}
          </div>
          <h4 className="mt-0.5 font-serif text-xl font-bold text-[#121212]">
            {current.title}
          </h4>
        </div>

        <p className="max-w-4xl text-sm leading-relaxed text-[#3F3D39]">
          {current.narrative}
        </p>

        {/* Equation block */}
        <div className="rounded-lg bg-[#121212] px-4 py-3.5 text-[#FAF8F5]">
          <div className="text-[11px] font-medium text-[#A8A29E]">
            {current.formulaTitle}
          </div>
          <div className="font-mono-tabular mt-1 text-sm font-semibold text-[#FDE68A] break-words">
            {current.formula}
          </div>
          <div className="font-mono-tabular mt-2 border-t border-white/15 pt-2 text-xs text-[#E5E7EB]">
            {current.liveResult}
          </div>
        </div>

        {/* Academic takeaway */}
        <div className="flex items-start gap-2.5 rounded-lg border border-[#146C43]/25 bg-[#ECFDF3] px-3.5 py-3 text-xs text-[#14532D]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#146C43]" aria-hidden="true" />
          <div>
            <span className="font-bold">Intuisi Akademik: </span>
            <span>{current.takeaway}</span>
          </div>
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between border-t border-[#E6E2DA] pt-3">
        <button
          type="button"
          onClick={() => {
            setAutoPlay(false);
            setStepIndex((prev) => Math.max(0, prev - 1));
          }}
          disabled={stepIndex === 0}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Sebelumnya
        </button>

        <span className="font-mono-tabular text-xs text-[#59554E]">
          {stepIndex + 1} / {steps.length}
        </span>

        <button
          type="button"
          onClick={() => {
            setAutoPlay(false);
            setStepIndex((prev) => (prev + 1) % steps.length);
          }}
          className="btn-red-gradient inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <span>{stepIndex === steps.length - 1 ? "Kembali ke Tahap 1" : "Tahap Berikutnya"}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
