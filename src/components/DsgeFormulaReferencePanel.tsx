import { BookOpen, Calculator, Info } from "lucide-react";

export function DsgeFormulaReferencePanel() {
  return (
    <div className="bg-white border border-[#D6D1C7] rounded-xl p-6 shadow-sm space-y-5">
      <div className="flex items-center gap-2.5 border-b border-[#D6D1C7] pb-3">
        <div className="w-8 h-8 rounded-lg bg-[#006BA2]/10 flex items-center justify-center text-[#006BA2]">
          <BookOpen className="w-4 h-4" />
        </div>
        <div>
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#006BA2]">
            Panduan Akademik & Referensi Rumus
          </span>
          <h3 className="text-base font-bold text-[#141414]">Fondasi Matematika Model DSGE & Taylor Rule</h3>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        {/* 1. Taylor Rule */}
        <div className="bg-[#FAF8F5] border border-[#D6D1C7] rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between font-bold text-[#141414]">
            <span>1. Aturan Suku Bunga Taylor</span>
            <Calculator className="w-4 h-4 text-[#E3120B]" />
          </div>
          <p className="font-mono bg-white p-2 rounded border border-[#D6D1C7] text-[#006BA2] font-semibold">
            {"i_t = r* + π_t + φ_π(π_t - π*) + φ_y(y_t - y*)"}
          </p>
          <p className="text-[#59554E] leading-relaxed">
            Menentukan suku bunga nominal kebijakan (i_t) berdasarkan tingkat inflasi (π_t) dan output gap (y_t - y*). Parameter φ_π &gt; 1 memastikan prinsip Taylor terpenuhi.
          </p>
        </div>

        {/* 2. New Keynesian IS Curve */}
        <div className="bg-[#FAF8F5] border border-[#D6D1C7] rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between font-bold text-[#141414]">
            <span>2. Kurva IS Dinamis</span>
            <Calculator className="w-4 h-4 text-[#006BA2]" />
          </div>
          <p className="font-mono bg-white p-2 rounded border border-[#D6D1C7] text-[#006BA2] font-semibold">
            {"y_t = E_t[y_t+1] - (1/σ)(i_t - E_t[π_t+1]) + g_t"}
          </p>
          <p className="text-[#59554E] leading-relaxed">
            Menghubungkan konsumsi masa depan dengan suku bunga riil. Suku bunga riil yang lebih tinggi menekan permintaan agregat saat ini melalui penundaan konsumsi (intertemporal substitution).
          </p>
        </div>

        {/* 3. NKPC */}
        <div className="bg-[#FAF8F5] border border-[#D6D1C7] rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between font-bold text-[#141414]">
            <span>3. Kurva Phillips New Keynesian</span>
            <Calculator className="w-4 h-4 text-[#146C43]" />
          </div>
          <p className="font-mono bg-white p-2 rounded border border-[#D6D1C7] text-[#006BA2] font-semibold">
            {"π_t = β E_t[π_t+1] + κ y_t + u_t"}
          </p>
          <p className="text-[#59554E] leading-relaxed">
            Menjelaskan pembentukan inflasi berdasarkan ekspektasi inflasi masa depan (E_t[π_t+1]), output gap (y_t), dan guncangan biaya penawaran (u_t) akibat kekakuan harga Calvo.
          </p>
        </div>
      </div>

      <div className="p-3 bg-[#EAF5F0] border border-[#146C43]/30 rounded-xl flex items-start gap-2.5 text-xs text-[#146C43]">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <div>
          <span className="font-bold block mb-0.5">Catatan Mahasiswa & Periset Makroekonomi:</span>
          <span>
            Model DSGE menggabungkan optimisasi intertemporal rumah tangga dan perusahaan dengan kekakuan harga nominal, memungkinkan analisis jalur transmisi kebijakan moneter yang dinamis dan terhindar dari kritik Lucas.
          </span>
        </div>
      </div>
    </div>
  );
}
