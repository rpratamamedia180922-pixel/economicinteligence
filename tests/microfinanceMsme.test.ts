import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_MICROFINANCE_PARAMS,
  MICROFINANCE_CASE_STUDIES,
  MICROFINANCE_PRESETS,
  buildDigitalGroupScoringSweep,
  buildKurSubsidyGraduationSweep,
  buildStiglitzWeissRateSweep,
  clearMicrofinanceScenarios,
  deleteMicrofinanceScenario,
  loadSavedMicrofinanceScenarios,
  runMicrofinanceSimulation,
  saveMicrofinanceScenario,
} from "../src/engines/microfinanceMsmeEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idKurMekaar = MICROFINANCE_CASE_STUDIES.find(
  (c) => c.id === "idn_kur_bri_mekaar"
)!;
const idFintech = MICROFINANCE_CASE_STUDIES.find(
  (c) => c.id === "idn_fintech_p2p"
)!;
const bgdGrameen = MICROFINANCE_CASE_STUDIES.find(
  (c) => c.id === "bgd_grameen_group"
)!;
const kenMpesa = MICROFINANCE_CASE_STUDIES.find(
  (c) => c.id === "ken_mpesa_mshwari"
)!;
const indMudra = MICROFINANCE_CASE_STUDIES.find(
  (c) => c.id === "ind_jandhan_mudra"
)!;
const braCrediamigo = MICROFINANCE_CASE_STUDIES.find(
  (c) => c.id === "bra_crediamigo"
)!;

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe("Microfinance, MSME & Financial Inclusion Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("produces a 10-year trajectory and 4 MSME segments with finite metrics", () => {
    const res = runMicrofinanceSimulation(DEFAULT_MICROFINANCE_PARAMS);
    expect(res.timeline.length).toBe(10);
    expect(res.segments.length).toBe(4);

    const lastYr = res.timeline[res.timeline.length - 1];
    expect(lastYr.msmeGraduationRatePct).toBeGreaterThan(
      lastYr.passiveSubsidyGraduationPct
    );

    const agri = res.segments.find((s) => s.segmentId === "agri_fishery")!;
    const ultra = res.segments.find((s) => s.segmentId === "ultra_micro")!;
    expect(agri.segmentNplPct).toBeGreaterThan(ultra.segmentNplPct);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.msmeGraduationRatePct)).toBe(true);
      expect(Number.isFinite(pt.nplDefaultRatePct)).toBe(true);
      expect(Number.isFinite(pt.inclusionAccessIdx)).toBe(true);
    }
  });

  it("models the Stiglitz-Weiss inverted-U bank yield curve and credit rationing at extreme interest rates", () => {
    const sweep = buildStiglitzWeissRateSweep(DEFAULT_MICROFINANCE_PARAMS);
    expect(sweep.length).toBe(9);

    const lowRate = sweep[0]; // 4%
    const midOptimal = sweep.find((p) => p.lendingInterestRate === 24)!;
    const extremeRate = sweep[sweep.length - 1]; // 36%

    expect(midOptimal.lenderNetYieldPct).toBeGreaterThan(
      lowRate.lenderNetYieldPct
    );
    expect(midOptimal.lenderNetYieldPct).toBeGreaterThan(
      extremeRate.lenderNetYieldPct
    );
    expect(extremeRate.nplDefaultRatePct).toBeGreaterThan(
      midOptimal.nplDefaultRatePct
    );
    expect(extremeRate.creditRationingGapPct).toBeGreaterThan(
      midOptimal.creditRationingGapPct
    );

    const rationingPreset = MICROFINANCE_PRESETS.find(
      (p) => p.id === "stiglitz_weiss_rationing"
    )!;
    const simRat = runMicrofinanceSimulation(rationingPreset.params);
    expect(simRat.microfinanceStatus).toBe("Penjatahan Kredit & Lonjakan NPL");
  });

  it("substitutes physical collateral, lowers NPL, and displaces moneylenders as QRIS digital cashflow scoring rises", () => {
    const sweep = buildDigitalGroupScoringSweep(DEFAULT_MICROFINANCE_PARAMS);
    expect(sweep.length).toBe(8);

    const lowDigital = sweep[0];
    const highDigital = sweep[sweep.length - 1];

    expect(highDigital.nplDefaultRatePct).toBeLessThan(
      lowDigital.nplDefaultRatePct
    );
    expect(highDigital.effectiveCollateralBurdenPct).toBeLessThan(
      lowDigital.effectiveCollateralBurdenPct
    );
    expect(highDigital.moneylenderDisplacementPct).toBeGreaterThan(
      lowDigital.moneylenderDisplacementPct
    );
  });

  it("shows KUR subsidy achieves significantly higher MSME graduation with strong mentoring than without mentoring", () => {
    const sweep = buildKurSubsidyGraduationSweep(DEFAULT_MICROFINANCE_PARAMS);
    expect(sweep.length).toBe(8);

    for (const pt of sweep) {
      expect(pt.graduationStrongMentoringPct).toBeGreaterThan(
        pt.graduationWeakMentoringPct
      );
    }
    expect(sweep[sweep.length - 1].fiscalSubsidyTrillionIdr).toBeGreaterThan(
      sweep[0].fiscalSubsidyTrillionIdr
    );

    const trapPreset = MICROFINANCE_PRESETS.find(
      (p) => p.id === "cheap_credit_trap"
    )!;
    const simTrap = runMicrofinanceSimulation(trapPreset.params);
    expect(simTrap.microfinanceStatus).toBe(
      "Jebakan Subsidi & Ketergantungan Kredit"
    );
  });

  it("reaches inclusive MSME graduation status under the balanced KUR & digital preset", () => {
    const balancedPreset = MICROFINANCE_PRESETS.find(
      (p) => p.id === "kur_digital_balanced"
    )!;
    const sim = runMicrofinanceSimulation(balancedPreset.params);

    expect(sim.microfinanceStatus).toBe("Ekosistem Inklusif & UMKM Naik Kelas");
    expect(sim.inclusionAccessIdx).toBeGreaterThanOrEqual(74);
    expect(sim.msmeGraduationRatePct).toBeGreaterThanOrEqual(18.5);
    expect(sim.nplDefaultRatePct).toBeLessThanOrEqual(4.8);
  });

  it("covers all 6 Indonesia & global microfinance benchmarks and verifies growth nav wiring", () => {
    expect(MICROFINANCE_CASE_STUDIES.length).toBe(6);

    const simKur = runMicrofinanceSimulation(idKurMekaar.defaultParams);
    const simP2p = runMicrofinanceSimulation(idFintech.defaultParams);
    const simGrameen = runMicrofinanceSimulation(bgdGrameen.defaultParams);
    const simMpesa = runMicrofinanceSimulation(kenMpesa.defaultParams);
    const simMudra = runMicrofinanceSimulation(indMudra.defaultParams);
    const simCred = runMicrofinanceSimulation(braCrediamigo.defaultParams);

    expect(simMpesa.moneylenderDisplacementPct).toBeGreaterThan(70);
    expect(simP2p.effectiveCollateralBurdenPct).toBeLessThan(
      simKur.effectiveCollateralBurdenPct
    );
    expect(simCred.msmeGraduationRatePct).toBeGreaterThan(
      simGrameen.msmeGraduationRatePct
    );
    expect(simMudra.inclusionAccessIdx).toBeGreaterThan(60);

    const link = THEORY_HUB_MODULES.find((m) => m.id === "microfinance");
    expect(link).toBeDefined();
    expect(link?.category).toBe("growth");
    expect(link?.targetId).toBe("microfinance-msme-simulator");
  });

  it("persists saved microfinance scenarios in localStorage up to a max of 6 entries", () => {
    clearMicrofinanceScenarios();
    const res = runMicrofinanceSimulation(DEFAULT_MICROFINANCE_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveMicrofinanceScenario(
        `UMKM ${i}`,
        idKurMekaar,
        DEFAULT_MICROFINANCE_PARAMS,
        res
      );
    }

    const loaded = loadSavedMicrofinanceScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("UMKM 8");

    const afterDelete = deleteMicrofinanceScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearMicrofinanceScenarios().length).toBe(0);
  });
});
