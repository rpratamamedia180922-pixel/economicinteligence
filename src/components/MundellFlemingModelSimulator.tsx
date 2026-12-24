import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { ArrowLeftRight, Globe, RotateCcw, Sliders } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { KpiCard } from "../components/UiPrimitives";

export function MundellFlemingModelSimulator() {
  const [exchangeRateRegime, setExchangeRateRegime] = useState<"floating" | "fixed">("floating");
  const [fiscalG, setFiscalG] = useState<number>(85); // Fiscal spending
  const [moneySupplyM, setMoneySupplyM] = useState<number>(65); // Money supply
  const [worldRateRStar, setWorldRateRStar] = useState<number>(4.5); // World interest rate r*
  const [capitalMobility, setCapitalMobility] = useState<number>(2.0); // BP slope / mobility degree

  const modelOutput = useMemo(() => {
    // IS curve in open economy: r = (FiscalG - 0.45 * Y + 1.2 * ExRate) / 2.8
    // LM curve: r = (0.38 * Y - MoneySupplyM) / 2.2
    // BP curve (Balance of Payments): r = rStar + (Y - 95) / (capitalMobility * 10)
    // We solve simultaneous equilibrium for Y* and r*
    const yStar = (2.2 * (fiscalG + 1.2 * 10) + 2.8 * moneySupplyM) / (2.2 * 0.45 + 2.8 * 0.38);
    const rStar = Math.max(0.2, (0.38 * yStar - moneySupplyM) / 2.2);
    const bpRate = worldRateRStar + (yStar - 95) / (capitalMobility * 10);
    const externalBalance = Number((yStar - 95).toFixed(1)); // surplus if > 0, deficit if < 0

    const outputGrid = Array.from({ length: 17 }, (_, i) => 60 + i * 5);
    const isCurve = outputGrid.map((y) => +Math.max(0, (fiscalG - 0.45 * y + 12) / 2.8).toFixed(2));
    const lmCurve = outputGrid.map((y) => +Math.max(0, (0.38 * y - moneySupplyM) / 2.2).toFixed(2));
    const bpCurve = outputGrid.map((y) => +Math.max(0, worldRateRStar + (y - 95) / (capitalMobility * 10)).toFixed(2));

    const eqIdx = outputGrid.reduce(
      (best, val, idx) => (Math.abs(val - yStar) < Math.abs(outputGrid[best] - yStar) ? idx : best),
      0
    );

    return {
      yStar: Number(yStar.toFixed(1)),
      rStar: Number(rStar.toFixed(2)),
      bpRate: Number(bpRate.toFixed(2)),
      externalBalance,
      outputGrid,
      isCurve,
      lmCurve,
      bpCurve,
      eqIdx,
    };
  }, [exchangeRateRegime, fiscalG, moneySupplyM, worldRateRStar, capitalMobility]);

  const mundellFlemingOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        name: "Output Agregat (Y)",
        nameLocation: "middle",
        nameGap: 20,
        data: modelOutput.outputGrid.map(String),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Suku Bunga (r %)",
        min: 0,
        max: 16,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Kurva IS (Pasar Barang Open Economy)",
          type: "line",
          smooth: true,
          data: modelOutput.isCurve,
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          showSymbol: false,
          endLabel: { show: true, formatter: "IS", color: "#E3120B", fontWeight: 700 },
        },
        {
          name: "Kurva LM (Pasar Uang)",
          type: "line",
          smooth: true,
          data: modelOutput.lmCurve,
          lineStyle: { width: 3, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          showSymbol: false,
          endLabel: { show: true, formatter: "LM", color: "#006BA2", fontWeight: 700 },
        },
        {
          name: "Kurva BP (Balance of Payments)",
          type: "line",
          smooth: true,
          data: modelOutput.bpCurve,
          lineStyle: { width: 3, type: "dashed", color: "#146C43" },
          itemStyle: { color: "#146C43" },
          showSymbol: false,
          endLabel: { show: true, formatter: "BP", color: "#146C43", fontWeight: 700 },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "solid", color: "#B45309", width: 1.5 },
            data: [
              { yAxis: worldRateRStar, label: { formatter: `Suku Bunga Dunia r*=${worldRateRStar}%`, position: "insideStartTop", color: "#B45309", fontSize: 10 } },
              { xAxis: modelOutput.eqIdx, label: { formatter: `Y*=${modelOutput.yStar}`, position: "insideEndTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
            ],
          },
          markPoint: {
            symbolSize: 14,
            data: [
              {
                name: "E* Mundell-Fleming",
                coord: [modelOutput.eqIdx, modelOutput.rStar],
                itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
                label: { show: true, position: "top", formatter: "E* (IS-LM-BP)", color: "#146C43", fontWeight: 700, fontSize: 10 },
              },
            ],
          },
        },
      ],
    }),
    [modelOutput, worldRateRStar]
  );

  return (
    <div className="glass-bento p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-lg font-bold text-[#121212]">
              Modul Interaktif: Mundell–Fleming Open Economy Model (IS–LM–BP)
            </h3>
            <span className="rounded border border-[#D6D1C7] bg-[#FAF8F4] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#59554E]">
              Open Economy Macroeconomics
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#59554E]">
            Simulasi keseimbangan terbuka antara pasar barang (IS), pasar uang (LM), dan neraca pembayaran (BP) di bawah rezim kurs {exchangeRateRegime === "floating" ? "Mengambang (Floating)" : "Tetap (Fixed)"}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExchangeRateRegime((r) => (r === "floating" ? "fixed" : "floating"))}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              exchangeRateRegime === "floating"
                ? "btn-red-gradient"
                : "border border-[#D6D1C7] bg-white text-[#121212] hover:border-[#E3120B]"
            }`}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            Rezim: {exchangeRateRegime === "floating" ? "Kurs Mengambang" : "Kurs Tetap"}
          </button>
          <button
            type="button"
            onClick={() => {
              setExchangeRateRegime("floating");
              setFiscalG(85);
              setMoneySupplyM(65);
              setWorldRateRStar(4.5);
              setCapitalMobility(2.0);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Output Ekuilibrium (Y*)"
          value={`${modelOutput.yStar} unit`}
          deltaText={exchangeRateRegime === "floating" ? "Efektivitas Moneter Tinggi" : "Efektivitas Fiskal Tinggi"}
          deltaTone="positive"
        />
        <KpiCard
          title="Suku Bunga Domestik (r*)"
          value={`${modelOutput.rStar}%`}
          deltaText={`Suku Bunga Dunia r* = ${worldRateRStar}%`}
          deltaTone={modelOutput.rStar > worldRateRStar ? "positive" : "neutral"}
        />
        <KpiCard
          title="Posisi Neraca Pembayaran (BP)"
          value={modelOutput.externalBalance > 0 ? `Surplus (+${modelOutput.externalBalance})` : `Defisit (${modelOutput.externalBalance})`}
          deltaText={modelOutput.rStar > worldRateRStar ? "Inflow Modal Masuk" : "Outflow Modal Keluar"}
          deltaTone={modelOutput.externalBalance >= 0 ? "positive" : "negative"}
        />
        <KpiCard
          title="Derajat Mobilitas Modal"
          value={capitalMobility > 3 ? "Sempurna (Mundell)" : "Moderat / Terbatas"}
          deltaTone="neutral"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Sliders Control Deck */}
        <div className="glass-bento p-4 space-y-4 lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-[#E6E2DA] pb-2">
            <Sliders className="h-4 w-4 text-[#E3120B]" aria-hidden="true" />
            <h4 className="font-serif text-sm font-bold text-[#121212]">
              Parameter Ekonomi Terbuka
            </h4>
          </div>

          <div className="space-y-3.5 text-xs">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#121212]">Belanja Fiskal (G / IS Shift)</span>
                <span className="font-mono-tabular font-bold text-[#E3120B]">{fiscalG}</span>
              </div>
              <input
                type="range"
                min={50}
                max={120}
                step={2}
                value={fiscalG}
                onChange={(e) => setFiscalG(Number(e.target.value))}
                className="w-full accent-[#E3120B]"
                aria-label="Belanja Fiskal"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#121212]">Likuiditas Uang (M/P / LM Shift)</span>
                <span className="font-mono-tabular font-bold text-[#006BA2]">{moneySupplyM}</span>
              </div>
              <input
                type="range"
                min={30}
                max={100}
                step={2}
                value={moneySupplyM}
                onChange={(e) => setMoneySupplyM(Number(e.target.value))}
                className="w-full accent-[#006BA2]"
                aria-label="Likuiditas Uang"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#121212]">Suku Bunga Dunia (r*)</span>
                <span className="font-mono-tabular font-bold text-[#B45309]">{worldRateRStar}%</span>
              </div>
              <input
                type="range"
                min={2.0}
                max={8.0}
                step={0.5}
                value={worldRateRStar}
                onChange={(e) => setWorldRateRStar(Number(e.target.value))}
                className="w-full accent-[#B45309]"
                aria-label="Suku Bunga Dunia"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#121212]">Mobilitas Modal (Kemiringan BP)</span>
                <span className="font-mono-tabular font-bold text-[#146C43]">{capitalMobility.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={5.0}
                step={0.5}
                value={capitalMobility}
                onChange={(e) => setCapitalMobility(Number(e.target.value))}
                className="w-full accent-[#146C43]"
                aria-label="Mobilitas Modal"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] p-3 text-xs space-y-1.5">
            <div className="font-semibold text-[#121212]">Teorema Trilemma Mundell-Fleming:</div>
            <p className="text-[#3F3D39] leading-relaxed">
              Di bawah rezim {exchangeRateRegime === "floating" ? "Kurs Mengambang, kebijakan moneter sangat efektif mengendalikan output, sementara fiskal teredam apresiasi kurs." : "Kurs Tetap, bank sentral wajib mengorbankan independensi moneter demi mempertahankan paritas kurs."}
            </p>
          </div>
        </div>

        {/* Chart Stage */}
        <div className="lg:col-span-8">
          <ChartContainer
            title="Model Mundell–Fleming (IS–LM–BP Ekuilibrium Terbuka)"
            subtitle="Menunjukkan interaksi pasar domestik dengan arus modal internasional dan neraca pembayaran"
            option={mundellFlemingOption}
            height={320}
          />
        </div>
      </div>
    </div>
  );
}
