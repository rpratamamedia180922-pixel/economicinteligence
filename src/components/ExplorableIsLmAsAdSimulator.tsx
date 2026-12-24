import { useMemo, useState } from "react";
import * as echarts from "echarts";
import { Activity, Play, RotateCcw, Sliders, Zap } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "../components/ChartContainer";
import { KpiCard } from "../components/UiPrimitives";

export function ExplorableIsLmAsAdSimulator() {
  const [fiscalG, setFiscalG] = useState<number>(85); // Government spending / IS shift
  const [moneySupplyM, setMoneySupplyM] = useState<number>(65); // Real money supply M/P / LM shift
  const [inflationExpectation, setInflationExpectation] = useState<number>(3.0); // AS / Phillips expectation
  const [supplyShock, setSupplyShock] = useState<number>(0.0); // Cost shock / oil shock
  const [investmentElasticity, setInvestmentElasticity] = useState<number>(3.0); // b parameter in IS
  const [moneySensitivity, setMoneySensitivity] = useState<number>(2.5); // h parameter in LM

  const modelOutput = useMemo(() => {
    const b = Math.max(0.5, investmentElasticity);
    const h = Math.max(0.5, moneySensitivity);
    const yStar = (2.5 * fiscalG + h * moneySupplyM) / (2.5 * 0.5 + b * 0.4);
    const rStar = Math.max(0.2, (fiscalG - 0.5 * yStar) / b);
    const inflationStar = inflationExpectation + 0.35 * ((yStar - 100) / 10) + supplyShock;

    const outputGrid = Array.from({ length: 17 }, (_, i) => 60 + i * 5); // 60 to 140
    const isCurve = outputGrid.map((y) => +Math.max(0, (fiscalG - 0.5 * y) / b).toFixed(2));
    const lmCurve = outputGrid.map((y) => +Math.max(0, (0.4 * y - moneySupplyM) / h).toFixed(2));

    const eqIdx = outputGrid.reduce(
      (best, val, idx) => (Math.abs(val - yStar) < Math.abs(outputGrid[best] - yStar) ? idx : best),
      0
    );

    const adCurve = outputGrid.map((y) => +Math.max(0, 12 - 0.08 * y + (fiscalG - 80) * 0.03).toFixed(2));
    const asCurve = outputGrid.map((y) => +Math.max(0, inflationExpectation + 0.25 * ((y - 90) / 10) + supplyShock).toFixed(2));

    return {
      yStar: Number(yStar.toFixed(1)),
      rStar: Number(rStar.toFixed(2)),
      inflationStar: Number(inflationStar.toFixed(2)),
      outputGrid,
      isCurve,
      lmCurve,
      eqIdx,
      adCurve,
      asCurve,
    };
  }, [fiscalG, moneySupplyM, inflationExpectation, supplyShock, investmentElasticity, moneySensitivity]);

  const isLmOption = useMemo<echarts.EChartsCoreOption>(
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
          name: "Kurva IS (Pasar Barang)",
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
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "#146C43", width: 1.5 },
            data: [
              { xAxis: modelOutput.eqIdx, label: { formatter: `Y*=${modelOutput.yStar}`, position: "insideEndTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
              { yAxis: modelOutput.rStar, label: { formatter: `r*=${modelOutput.rStar}%`, position: "insideStartTop", color: "#146C43", fontSize: 10, fontWeight: 700 } },
            ],
          },
          markPoint: {
            symbolSize: 14,
            data: [
              {
                name: "E* IS-LM",
                coord: [modelOutput.eqIdx, modelOutput.rStar],
                itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
                label: { show: true, position: "top", formatter: "E* (IS-LM)", color: "#146C43", fontWeight: 700, fontSize: 10 },
              },
            ],
          },
        },
      ],
    }),
    [modelOutput]
  );

  const asAdOption = useMemo<echarts.EChartsCoreOption>(
    () => ({
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 36, left: 48, right: 24, bottom: 28, containLabel: true },
      xAxis: {
        type: "category",
        name: "Output (Y)",
        nameLocation: "middle",
        nameGap: 20,
        data: modelOutput.outputGrid.map(String),
        axisLabel: { fontSize: 10, color: "#59554E" },
      },
      yAxis: {
        type: "value",
        name: "Inflasi / Harga (π %)",
        min: -2,
        max: 16,
        splitLine: { lineStyle: { color: "#D6D1C7", type: "dashed" } },
      },
      series: [
        {
          name: "Agregate Demand (AD)",
          type: "line",
          smooth: true,
          data: modelOutput.adCurve,
          lineStyle: { width: 3, color: "#006BA2" },
          itemStyle: { color: "#006BA2" },
          showSymbol: false,
          endLabel: { show: true, formatter: "AD", color: "#006BA2", fontWeight: 700 },
        },
        {
          name: "Agregate Supply (AS)",
          type: "line",
          smooth: true,
          data: modelOutput.asCurve,
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          showSymbol: false,
          endLabel: { show: true, formatter: "AS", color: "#E3120B", fontWeight: 700 },
          markPoint: {
            symbolSize: 14,
            data: [
              {
                name: "E* AD-AS",
                coord: [modelOutput.eqIdx, modelOutput.inflationStar],
                itemStyle: { color: "#146C43", borderColor: "#FFFFFF", borderWidth: 2 },
                label: { show: true, position: "top", formatter: `E* (π=${modelOutput.inflationStar}%)`, color: "#146C43", fontWeight: 700, fontSize: 10 },
              },
            ],
          },
        },
      ],
    }),
    [modelOutput]
  );

  return (
    <div className="glass-bento p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DA] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-lg font-bold text-[#121212]">
              Modul Interaktif Eksploratif: IS–LM &amp; AS–AD Macro Model
            </h3>
            <span className="rounded border border-[#D6D1C7] bg-[#FAF8F4] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#59554E]">
              EconGraphs Style Live Simulator
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#59554E]">
            Geser parameter fiskal (G), likuiditas moneter (M/P), ekspektasi inflasi (πᵉ), dan guncangan penawaran untuk melihat transmisi simultan kurva makroekonomi secara real-time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFiscalG(85);
              setMoneySupplyM(65);
              setInflationExpectation(3.0);
              setSupplyShock(0.0);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D1C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#121212] hover:border-[#E3120B] hover:text-[#E3120B]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Baseline
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Output Ekuilibrium (Y*)"
          value={`${modelOutput.yStar} unit`}
          deltaText={modelOutput.yStar > 100 ? "Ekspansi di atas potensi" : "Kapasitas menganggur"}
          deltaTone={modelOutput.yStar >= 95 ? "positive" : "neutral"}
        />
        <KpiCard
          title="Suku Bunga Keseimbangan (r*)"
          value={`${modelOutput.rStar}%`}
          deltaText={modelOutput.rStar > 6 ? "Kebijakan Ketat" : "Kondusif"}
          deltaTone={modelOutput.rStar > 6 ? "negative" : "positive"}
        />
        <KpiCard
          title="Inflasi Implied (π*)"
          value={`${modelOutput.inflationStar}%`}
          deltaText={`Ekspektasi: ${inflationExpectation}%`}
          deltaTone={modelOutput.inflationStar > 5 ? "negative" : "positive"}
        />
        <KpiCard
          title="Kondisi Siklus Makro"
          value={modelOutput.yStar > 105 && modelOutput.inflationStar > 4.5 ? "Overheating" : modelOutput.yStar < 90 ? "Resesi / Slack" : "Goldilocks Seimbang"}
          deltaTone="neutral"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Sliders Control Deck */}
        <div className="glass-bento p-4 space-y-4 lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-[#E6E2DA] pb-2">
            <Sliders className="h-4 w-4 text-[#E3120B]" aria-hidden="true" />
            <h4 className="font-serif text-sm font-bold text-[#121212]">
              Kendali Kebijakan &amp; Guncangan
            </h4>
          </div>

          <div className="space-y-4 text-xs">
            <div className="space-y-1 rounded border border-[#E6E2DA] bg-[#FAF8F4] p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#121212]">Belanja Fiskal (G / IS Shift)</span>
                <span className="font-mono-tabular font-bold text-[#E3120B]">{fiscalG}</span>
              </div>
              <p className="text-[10px] text-[#59554E]">Formula IS: r = (G − 0.5Y) / b · Menggeser kurva IS ke kanan atas.</p>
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

            <div className="space-y-1 rounded border border-[#E6E2DA] bg-[#FAF8F4] p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#121212]">Likuiditas Uang (M/P / LM Shift)</span>
                <span className="font-mono-tabular font-bold text-[#006BA2]">{moneySupplyM}</span>
              </div>
              <p className="text-[10px] text-[#59554E]">Formula LM: r = (0.4Y − M/P) / h · Menggeser kurva LM ke kanan bawah.</p>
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

            <div className="space-y-1 rounded border border-[#E6E2DA] bg-[#FAF8F4] p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#121212]">Ekspektasi Inflasi (πᵉ)</span>
                <span className="font-mono-tabular font-bold text-[#121212]">{inflationExpectation}%</span>
              </div>
              <p className="text-[10px] text-[#59554E]">Formula AS: π = πᵉ + 0.35(Y − Y*)/10 + ε · Menentukan jangkar inflasi.</p>
              <input
                type="range"
                min={1.0}
                max={7.0}
                step={0.5}
                value={inflationExpectation}
                onChange={(e) => setInflationExpectation(Number(e.target.value))}
                className="w-full accent-[#121212]"
                aria-label="Ekspektasi Inflasi"
              />
            </div>

            <div className="space-y-1 rounded border border-[#E6E2DA] bg-[#FAF8F4] p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#121212]">Guncangan Penawaran (ε)</span>
                <span className="font-mono-tabular font-bold text-[#B91C1C]">
                  {supplyShock >= 0 ? "+" : ""}
                  {supplyShock.toFixed(1)} pp
                </span>
              </div>
              <p className="text-[10px] text-[#59554E]">Memicu pergeseran biaya input/energi ke atas kurva AS (Stagflasi).</p>
              <input
                type="range"
                min={-3.0}
                max={5.0}
                step={0.5}
                value={supplyShock}
                onChange={(e) => setSupplyShock(Number(e.target.value))}
                className="w-full accent-[#B91C1C]"
                aria-label="Guncangan Penawaran"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] p-3 text-xs space-y-2">
            <div className="font-semibold text-[#121212]">Parameter Manual Elastisitas &amp; Kepekaan:</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="custom-b-sens" className="text-[11px] text-[#59554E]">Elastisitas Investasi (b)</label>
                <input
                  id="custom-b-sens"
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={6.0}
                  value={investmentElasticity}
                  onChange={(e) => setInvestmentElasticity(Number(e.target.value) || 3.0)}
                  className="font-mono-tabular w-full rounded border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="custom-h-sens" className="text-[11px] text-[#59554E]">Kepekaan Uang (h)</label>
                <input
                  id="custom-h-sens"
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={6.0}
                  value={moneySensitivity}
                  onChange={(e) => setMoneySensitivity(Number(e.target.value) || 2.5)}
                  className="font-mono-tabular w-full rounded border border-[#C9C3B8] bg-white px-2 py-1 text-xs text-[#121212]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#D6D1C7] bg-[#FAF8F4] p-3 text-xs space-y-1.5">
            <div className="font-semibold text-[#121212]">Eksperimen Cepat Skenario Sejarah:</div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => { setFiscalG(110); setMoneySupplyM(65); setInflationExpectation(3.0); setSupplyShock(0); }}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#006BA2] hover:border-[#006BA2]"
              >
                Paket Stimulus Fiskal
              </button>
              <button
                type="button"
                onClick={() => { setFiscalG(85); setMoneySupplyM(42); setInflationExpectation(4.5); setSupplyShock(0); }}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#E3120B] hover:border-[#E3120B]"
              >
                Pengetatan Moneter
              </button>
              <button
                type="button"
                onClick={() => { setFiscalG(75); setMoneySupplyM(48); setInflationExpectation(6.5); setSupplyShock(5.2); }}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] hover:border-[#B91C1C]"
              >
                Stagflasi 1970
              </button>
              <button
                type="button"
                onClick={() => { setFiscalG(70); setMoneySupplyM(40); setInflationExpectation(5.8); setSupplyShock(4.8); }}
                className="rounded border border-[#D6D1C7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B45309] hover:border-[#B45309]"
              >
                Disrupsi Rantai Pasok Energi
              </button>
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 gap-5 lg:col-span-8">
          <ChartContainer
            title="Model Pasar Barang & Uang (IS–LM Framework)"
            subtitle="Menampilkan pergeseran simultan kurva IS & LM serta titik ekuilibrium E* (Y*, r*)"
            option={isLmOption}
            height={260}
          />
          <ChartContainer
            title="Model Permintaan & Penawaran Agregat (AD–AS Framework)"
            subtitle="Menampilkan respons inflasi implikasi (π*) terhadap pergeseran output makroekonomi"
            option={asAdOption}
            height={260}
          />
        </div>
      </div>
    </div>
  );
}
