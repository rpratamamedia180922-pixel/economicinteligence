import { useEffect, useMemo, useState } from "react";
import * as echarts from "echarts";
import { Award, CheckCircle2, RotateCcw, ShieldAlert } from "lucide-react";
import { ChartContainer, TERMINAL_CHART_BASE } from "./ChartContainer";
import {
  buildLiveOligopolyMatrix,
  CLASSIC_NORMAL_FORM_GAMES,
  CartelStabilityAnalysis,
  NormalFormMatrix,
  OligopolyParams,
  solveNormalFormGame,
} from "../engines/oligopolyGameEngine";

interface OligopolyMatrixPanelProps {
  mode: "cournot" | "bertrand";
  params: OligopolyParams;
  stability: CartelStabilityAnalysis;
}

export function OligopolyMatrixPanel({
  mode,
  params,
  stability,
}: OligopolyMatrixPanelProps) {
  const liveMatrix = useMemo(
    () => buildLiveOligopolyMatrix(mode, params),
    [mode, params]
  );

  const [selectedPresetId, setSelectedPresetId] = useState<string>("live_oligopoly");
  const [customMatrix, setCustomMatrix] = useState<NormalFormMatrix>(liveMatrix);
  const [discountFactor, setDiscountFactor] = useState<number>(0.65);

  useEffect(() => {
    if (selectedPresetId === "live_oligopoly") {
      setCustomMatrix(liveMatrix);
    }
  }, [liveMatrix, selectedPresetId]);

  const handleSelectPreset = (id: string) => {
    setSelectedPresetId(id);
    if (id === "live_oligopoly") {
      setCustomMatrix(liveMatrix);
      return;
    }
    const found = CLASSIC_NORMAL_FORM_GAMES.find((g) => g.id === id);
    if (found) {
      setCustomMatrix({
        ...found,
        payoffs: [
          [
            [...found.payoffs[0][0]] as [number, number],
            [...found.payoffs[0][1]] as [number, number],
          ],
          [
            [...found.payoffs[1][0]] as [number, number],
            [...found.payoffs[1][1]] as [number, number],
          ],
        ],
      });
    }
  };

  const updateCell = (row: 0 | 1, col: 0 | 1, player: 0 | 1, val: number) => {
    const num = Number.isFinite(val) ? val : 0;
    setCustomMatrix((prev) => {
      const next: NormalFormMatrix = {
        ...prev,
        payoffs: [
          [
            [...prev.payoffs[0][0]] as [number, number],
            [...prev.payoffs[0][1]] as [number, number],
          ],
          [
            [...prev.payoffs[1][0]] as [number, number],
            [...prev.payoffs[1][1]] as [number, number],
          ],
        ],
      };
      next.payoffs[row][col][player] = num;
      return next;
    });
    setSelectedPresetId("custom_edited");
  };

  const solution = useMemo(() => solveNormalFormGame(customMatrix), [customMatrix]);

  const isCellPureNE = (r: number, c: number) =>
    solution.pureNashEquilibria.some((e) => e.row === r && e.col === c);
  const isCellPareto = (r: number, c: number) =>
    solution.paretoOptimalCells.some((e) => e.row === r && e.col === c);
  const isP1BR = (r: number, c: number) =>
    solution.p1BestResponses.some((e) => e.row === r && e.col === c);
  const isP2BR = (r: number, c: number) =>
    solution.p2BestResponses.some((e) => e.row === r && e.col === c);

  // Mixed-strategy reaction correspondence chart in (q, p) probability space
  const mixedChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const pay = customMatrix.payoffs;
    // Expected payoff for P1 playing Row 0 vs Row 1 as a function of q (P2 plays Col 0)
    const qGrid = Array.from({ length: 21 }, (_, i) => Number((i * 0.05).toFixed(2)));
    const p1Diff = (q: number) =>
      q * pay[0][0][0] + (1 - q) * pay[0][1][0] - (q * pay[1][0][0] + (1 - q) * pay[1][1][0]);

    const p2Diff = (p: number) =>
      p * pay[0][0][1] + (1 - p) * pay[1][0][1] - (p * pay[0][1][1] + (1 - p) * pay[1][1][1]);

    // P1's BR(q): array of [q, p]
    const br1Points: Array<[number, number]> = qGrid.map((q) => {
      const d = p1Diff(q);
      if (d > 1e-5) return [q, 1];
      if (d < -1e-5) return [q, 0];
      return [q, 0.5];
    });

    // If mixed Nash exists, refine exact vertical step at q* for clean ECharts rendering
    const refinedBr1: Array<[number, number]> = [];
    if (solution.mixedNash.exists) {
      const qS = solution.mixedNash.qCol0;
      const dLeft = p1Diff(Math.max(0, qS - 0.05));
      const pLeft = dLeft > 0 ? 1 : 0;
      const pRight = 1 - pLeft;
      refinedBr1.push([0, pLeft], [qS, pLeft], [qS, pRight], [1, pRight]);
    } else {
      for (const pt of br1Points) refinedBr1.push(pt);
    }

    const refinedBr2: Array<[number, number]> = [];
    if (solution.mixedNash.exists) {
      const pS = solution.mixedNash.pRow0;
      const dBottom = p2Diff(Math.max(0, pS - 0.05));
      const qBottom = dBottom > 0 ? 1 : 0;
      const qTop = 1 - qBottom;
      refinedBr2.push([qBottom, 0], [qBottom, pS], [qTop, pS], [qTop, 1]);
    } else {
      const pGrid = Array.from({ length: 21 }, (_, i) => Number((i * 0.05).toFixed(2)));
      for (const p of pGrid) {
        const d = p2Diff(p);
        refinedBr2.push([d > 1e-5 ? 1 : d < -1e-5 ? 0 : 0.5, p]);
      }
    }

    const neMarkers: Array<{ name: string; coord: [number, number]; itemStyle: { color: string }; label: { formatter: string } }> = [];
    if (solution.mixedNash.exists) {
      neMarkers.push({
        name: "Mixed NE",
        coord: [solution.mixedNash.qCol0, solution.mixedNash.pRow0],
        itemStyle: { color: "#146C43" },
        label: {
          formatter: `NE* (${(solution.mixedNash.qCol0 * 100).toFixed(0)}%, ${(solution.mixedNash.pRow0 * 100).toFixed(0)}%)`,
        },
      });
    }
    for (const ne of solution.pureNashEquilibria) {
      const qVal = ne.col === 0 ? 1 : 0;
      const pVal = ne.row === 0 ? 1 : 0;
      neMarkers.push({
        name: `Pure NE (${ne.row},${ne.col})`,
        coord: [qVal, pVal],
        itemStyle: { color: "#B45309" },
        label: { formatter: `NE Murni (${qVal},${pVal})` },
      });
    }

    return {
      ...TERMINAL_CHART_BASE,
      legend: { top: 0, textStyle: { fontSize: 10, color: "#4A4640" } },
      grid: { top: 38, left: 48, right: 28, bottom: 38, containLabel: true },
      xAxis: {
        type: "value",
        name: `q = Prob(${customMatrix.p2Name}: ${customMatrix.p2Strategies[0]})`,
        nameLocation: "middle",
        nameGap: 26,
        min: 0,
        max: 1,
        axisLabel: { fontSize: 10, formatter: (v: number) => `${Math.round(v * 100)}%` },
      },
      yAxis: {
        type: "value",
        name: `p = Prob(${customMatrix.p1Name})`,
        min: 0,
        max: 1,
        axisLabel: { fontSize: 10, formatter: (v: number) => `${Math.round(v * 100)}%` },
        splitLine: { lineStyle: { color: "#E6E2DA", type: "dashed" } },
      },
      series: [
        {
          name: `BR ${customMatrix.p1Name} (p*(q))`,
          type: "line",
          data: refinedBr1,
          lineStyle: { width: 3, color: "#E3120B" },
          itemStyle: { color: "#E3120B" },
          showSymbol: false,
        },
        {
          name: `BR ${customMatrix.p2Name} (q*(p))`,
          type: "line",
          data: refinedBr2,
          lineStyle: { width: 3, color: "#006BA2", type: "dashed" },
          itemStyle: { color: "#006BA2" },
          showSymbol: false,
          markPoint: {
            symbolSize: 14,
            itemStyle: { borderColor: "#FFFFFF", borderWidth: 2 },
            label: {
              show: true,
              position: "top",
              color: "#121212",
              fontSize: 10,
              fontWeight: 700,
              backgroundColor: "rgba(255,255,255,0.92)",
              padding: [2, 5],
              borderRadius: 3,
            },
            data: neMarkers,
          },
        },
      ],
    };
  }, [customMatrix, solution]);

  const cartelSustained =
    stability.bindingDiscountFactor !== null &&
    discountFactor >= stability.bindingDiscountFactor;

  return (
    <div className="space-y-5">
      {/* Preset selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2DA] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectPreset("live_oligopoly")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedPresetId === "live_oligopoly"
                ? "bg-[#E3120B] text-white"
                : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#E3120B]"
            }`}
          >
            Live Oligopoli ({mode === "cournot" ? "Cournot" : "Bertrand"})
          </button>
          {CLASSIC_NORMAL_FORM_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => handleSelectPreset(g.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedPresetId === g.id
                  ? "bg-[#121212] text-white"
                  : "border border-[#D6D1C7] bg-white text-[#3F3D39] hover:border-[#121212]"
              }`}
            >
              {g.title}
            </button>
          ))}
        </div>
        {selectedPresetId === "custom_edited" && (
          <button
            type="button"
            onClick={() => handleSelectPreset("live_oligopoly")}
            className="inline-flex items-center gap-1 rounded-md border border-[#D6D1C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#59554E] hover:text-[#121212] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Kembalikan ke Live
          </button>
        )}
      </div>

      {/* Main Grid: Editable 2x2 Matrix + Mixed Strategy Reaction Plot */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="space-y-4 lg:col-span-7">
          <div>
            <h4 className="font-serif text-base font-bold text-[#121212]">
              {customMatrix.title}
            </h4>
            <p className="mt-0.5 text-xs text-[#59554E]">
              {customMatrix.subtitle} Ubah angka langsung di dalam sel untuk menguji sensitivitas ekuilibrium Nash.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] border border-[#D6D1C7] bg-white text-xs">
              <thead>
                <tr className="bg-[#FAF8F4]">
                  <th className="w-36 border-b border-r border-[#D6D1C7] px-3 py-2.5 text-left font-semibold text-[#59554E]">
                    {customMatrix.p1Name} \ {customMatrix.p2Name}
                  </th>
                  {[0, 1].map((col) => (
                    <th
                      key={col}
                      className="border-b border-r border-[#D6D1C7] px-3 py-2.5 text-center font-bold text-[#006BA2]"
                    >
                      {customMatrix.p2Strategies[col]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {([0, 1] as const).map((row) => (
                  <tr key={row}>
                    <th className="border-b border-r border-[#D6D1C7] bg-[#FAF8F4] px-3 py-3 text-left font-bold text-[#E3120B]">
                      {customMatrix.p1Strategies[row]}
                    </th>
                    {([0, 1] as const).map((col) => {
                      const ne = isCellPureNE(row, col);
                      const pareto = isCellPareto(row, col);
                      const br1 = isP1BR(row, col);
                      const br2 = isP2BR(row, col);
                      const [u1, u2] = customMatrix.payoffs[row][col];

                      return (
                        <td
                          key={col}
                          className={`border-b border-r border-[#D6D1C7] p-3 align-top transition-colors ${
                            ne
                              ? "bg-[#ECFDF3]"
                              : pareto
                              ? "bg-[#EFF6FF]/60"
                              : "bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-center gap-2">
                            <div className="space-y-0.5 text-center">
                              <label
                                htmlFor={`pay-${row}-${col}-0`}
                                className="block text-[10px] font-semibold text-[#E3120B]"
                              >
                                {br1 ? "π₁ (BR)" : "π₁"}
                              </label>
                              <input
                                id={`pay-${row}-${col}-0`}
                                type="number"
                                value={u1}
                                onChange={(e) => updateCell(row, col, 0, Number(e.target.value))}
                                className={`font-mono-tabular w-20 rounded border px-1.5 py-1 text-center text-sm font-bold outline-none focus:border-[#E3120B] ${
                                  br1
                                    ? "border-[#E3120B] bg-white text-[#E3120B] underline"
                                    : "border-[#D6D1C7] bg-white text-[#121212]"
                                }`}
                              />
                            </div>
                            <span className="pt-4 font-bold text-[#A8A29E]">,</span>
                            <div className="space-y-0.5 text-center">
                              <label
                                htmlFor={`pay-${row}-${col}-1`}
                                className="block text-[10px] font-semibold text-[#006BA2]"
                              >
                                {br2 ? "π₂ (BR)" : "π₂"}
                              </label>
                              <input
                                id={`pay-${row}-${col}-1`}
                                type="number"
                                value={u2}
                                onChange={(e) => updateCell(row, col, 1, Number(e.target.value))}
                                className={`font-mono-tabular w-20 rounded border px-1.5 py-1 text-center text-sm font-bold outline-none focus:border-[#006BA2] ${
                                  br2
                                    ? "border-[#006BA2] bg-white text-[#006BA2] underline"
                                    : "border-[#D6D1C7] bg-white text-[#121212]"
                                }`}
                              />
                            </div>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-semibold">
                            {ne && (
                              <span className="inline-flex items-center gap-1 text-[#146C43]">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                Ekuilibrium Nash
                              </span>
                            )}
                            {ne && pareto && <span className="text-[#A8A29E]">·</span>}
                            {pareto && (
                              <span className="inline-flex items-center gap-1 text-[#006BA2]">
                                <Award className="h-3 w-3" aria-hidden="true" />
                                Pareto Optimal
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Automatic Solver Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-[#E6E2DA] bg-[#FAF8F4] p-3 space-y-1.5">
              <div className="font-bold text-[#121212]">Strategi Dominan &amp; IESDS</div>
              <div className="text-[#3F3D39]">
                <strong>{customMatrix.p1Name}:</strong>{" "}
                {solution.p1Dominant
                  ? `${customMatrix.p1Strategies[solution.p1Dominant.index]} (dominan ${solution.p1Dominant.type === "strict" ? "ketat" : "lemah"})`
                  : "Tidak ada strategi dominan"}
              </div>
              <div className="text-[#3F3D39]">
                <strong>{customMatrix.p2Name}:</strong>{" "}
                {solution.p2Dominant
                  ? `${customMatrix.p2Strategies[solution.p2Dominant.index]} (dominan ${solution.p2Dominant.type === "strict" ? "ketat" : "lemah"})`
                  : "Tidak ada strategi dominan"}
              </div>
              <div className="border-t border-[#E6E2DA] pt-1.5 text-[11px] text-[#59554E] space-y-1">
                {solution.iesdsSteps.map((step, i) => (
                  <p key={i}>{step}</p>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-[#E6E2DA] bg-[#FAF8F4] p-3 space-y-1.5">
              <div className="font-bold text-[#121212]">
                Status Ekuilibrium ({solution.isPrisonersDilemma ? "Dilema Tahanan" : "Klasifikasi Umum"})
              </div>
              <div className="text-[#3F3D39]">
                <strong>Nash Murni:</strong>{" "}
                {solution.pureNashEquilibria.length > 0
                  ? solution.pureNashEquilibria
                      .map(
                        (e) =>
                          `(${customMatrix.p1Strategies[e.row]}, ${customMatrix.p2Strategies[e.col]})`
                      )
                      .join(" · ")
                  : "Tidak ada (harus strategi campuran)"}
              </div>
              <div className="text-[#3F3D39]">
                <strong>Nash Campuran:</strong>{" "}
                {solution.mixedNash.exists
                  ? `p*=${(solution.mixedNash.pRow0 * 100).toFixed(1)}%, q*=${(solution.mixedNash.qCol0 * 100).toFixed(1)}% (E[π₁]=${solution.mixedNash.expectedP1}, E[π₂]=${solution.mixedNash.expectedP2})`
                  : "Tidak ada solusi interior"}
              </div>
              <p className="border-t border-[#E6E2DA] pt-1.5 text-[11px] text-[#59554E]">
                {solution.isPrisonersDilemma
                  ? "Terdeteksi paradoks Dilema Tahanan: Ekuilibrium Nash murni tidak efisien secara Pareto."
                  : solution.mixedNash.explanation}
              </p>
            </div>
          </div>
        </div>

        {/* Mixed-Strategy Reaction Chart */}
        <div className="lg:col-span-5">
          <ChartContainer
            title="Kurva Reaksi Probabilitas (Strategi Campuran)"
            subtitle="Perpotongan garis merah p*(q) dan biru q*(p) menunjukkan seluruh Ekuilibrium Nash murni & campuran"
            option={mixedChartOption}
            height={300}
            embedded={false}
          />
        </div>
      </div>

      {/* Repeated Game / Grim Trigger Cartel Stability Panel */}
      <div className="border-t border-[#E6E2DA] pt-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-center">
          <div className="space-y-1.5 lg:col-span-5">
            <h4 className="font-serif text-sm font-bold text-[#121212]">
              Permainan Berulang &amp; Teorema Folk (Grim Trigger)
            </h4>
            <p className="text-xs text-[#59554E]">
              Geser faktor diskonto kesabaran perusahaan (δ) untuk menguji apakah kolusi kartel pada parameter aktif ({mode === "cournot" ? "Cournot" : "Bertrand"}) dapat bertahan selamanya tanpa defeksi.
            </p>
            <div className="pt-1 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="grim-delta-slider" className="font-semibold text-[#121212]">
                  Faktor Diskonto Kesabaran (δ)
                </label>
                <span className="font-mono-tabular font-bold text-[#121212]">
                  {discountFactor.toFixed(2)}
                </span>
              </div>
              <input
                id="grim-delta-slider"
                type="range"
                min={0.05}
                max={0.99}
                step={0.01}
                value={discountFactor}
                onChange={(e) => setDiscountFactor(Number(e.target.value))}
                className="w-full accent-[#E3120B]"
              />
              <div className="flex justify-between font-mono-tabular text-[10px] text-[#59554E]">
                <span>0.05 (Miopik)</span>
                <span>
                  δ* ={" "}
                  {stability.bindingDiscountFactor !== null
                    ? stability.bindingDiscountFactor.toFixed(3)
                    : "—"}
                </span>
                <span>0.99 (Sangat Sabar)</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7 text-xs">
            <div className="rounded-lg border border-[#E6E2DA] bg-[#FAF8F4] p-3">
              <div className="text-[11px] text-[#59554E]">Laba Kartel vs Defeksi (P1)</div>
              <div className="font-mono-tabular mt-1 text-sm font-bold text-[#121212]">
                {stability.cartelProfit1.toFixed(0)} vs {stability.defectProfit1.toFixed(0)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#59554E]">
                Hukuman Nash: <span className="font-mono-tabular font-semibold">{stability.punishmentProfit1.toFixed(0)}</span>
              </div>
            </div>
            <div className="rounded-lg border border-[#E6E2DA] bg-[#FAF8F4] p-3">
              <div className="text-[11px] text-[#59554E]">Ambang Kesabaran δ*</div>
              <div className="font-mono-tabular mt-1 text-sm font-bold text-[#006BA2]">
                {stability.bindingDiscountFactor !== null
                  ? `≥ ${stability.bindingDiscountFactor.toFixed(3)}`
                  : "Stabil"}
              </div>
              <div className="font-mono-tabular mt-0.5 text-[11px] text-[#59554E]">
                P1: {stability.minDiscountFactor1?.toFixed(3) ?? "—"} · P2: {stability.minDiscountFactor2?.toFixed(3) ?? "—"}
              </div>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                cartelSustained
                  ? "border-[#146C43]/30 bg-[#ECFDF3] text-[#14532D]"
                  : "border-[#B91C1C]/30 bg-[#FEF2F2] text-[#991B1B]"
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                {cartelSustained ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{cartelSustained ? "Kartel Stabil" : "Kartel Runtuh"}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug">
                {cartelSustained
                  ? "Ancaman perang harga permanen cukup kuat untuk mencegah defeksi."
                  : "Keuntungan defeksi jangka pendek melampaui hukuman masa depan."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
