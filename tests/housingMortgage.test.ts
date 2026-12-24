import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_HOUSING_PARAMS,
  HOUSING_CASE_STUDIES,
  HOUSING_PRESETS,
  buildMortgageRateSweep,
  buildTenorLtvSweep,
  buildZoningSubsidySweep,
  clearHousingScenarios,
  deleteHousingScenario,
  loadSavedHousingScenarios,
  runHousingMortgageSimulation,
  saveHousingScenario,
} from "../src/engines/housingMortgageEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idJabodetabek = HOUSING_CASE_STUDIES.find(
  (c) => c.id === "idn_jabodetabek_flpp"
)!;
const idTod = HOUSING_CASE_STUDIES.find((c) => c.id === "idn_tod_rusunawa")!;
const sgpHdb = HOUSING_CASE_STUDIES.find((c) => c.id === "sgp_hdb_cpf")!;
const autVienna = HOUSING_CASE_STUDIES.find(
  (c) => c.id === "aut_vienna_social"
)!;
const jpnTokyo = HOUSING_CASE_STUDIES.find((c) => c.id === "jpn_tokyo_zoning")!;
const usaZon = HOUSING_CASE_STUDIES.find(
  (c) => c.id === "usa_exclusionary_zoning"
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

describe("Housing Market, Mortgage (KPR) & Affordability Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 12-year trajectory and 4 housing segments with finite values", () => {
    const res = runHousingMortgageSimulation(DEFAULT_HOUSING_PARAMS);
    expect(res.timeline.length).toBe(12);
    expect(res.segments.length).toBe(4);

    const lastYr = res.timeline[res.timeline.length - 1];
    expect(lastYr.housingStockIdx).toBeGreaterThan(lastYr.rigidZoningStockIdx);
    expect(lastYr.rigidZoningPriceIdx).toBeGreaterThan(lastYr.realHousePriceIdx);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.realHousePriceIdx)).toBe(true);
      expect(Number.isFinite(pt.cumulativeBacklogClearedPct)).toBe(true);
      expect(Number.isFinite(pt.housingStockIdx)).toBe(true);
    }
  });

  it("captures DiPasquale-Wheaton dynamics when mortgage rates rise from 3% to 14%", () => {
    const sweep = buildMortgageRateSweep(DEFAULT_HOUSING_PARAMS);
    expect(sweep.length).toBe(8);

    const lowRate = sweep[0]; // 3.0%
    const highRate = sweep[sweep.length - 1]; // 14.0%

    expect(highRate.realHousePriceIdx).toBeLessThan(lowRate.realHousePriceIdx);
    expect(highRate.mortgageBurdenPct).toBeGreaterThan(
      lowRate.mortgageBurdenPct
    );
    expect(highRate.newSupplyGrowthPct).toBeLessThan(
      lowRate.newSupplyGrowthPct
    );

    const ratePreset = HOUSING_PRESETS.find(
      (p) => p.id === "rate_hike_freeze"
    )!;
    const simHike = runHousingMortgageSimulation(ratePreset.params);
    expect(simHike.housingMarketStatus).toBe(
      "Krisis Backlog & Beban Cicilan KPR"
    );
  });

  it("demonstrates the demand-subsidy paradox under rigid vs elastic zoning supply", () => {
    const sweep = buildZoningSubsidySweep(DEFAULT_HOUSING_PARAMS);
    expect(sweep.length).toBe(8);

    const rigid = sweep[0]; // 15 pt
    const elastic = sweep[sweep.length - 1]; // 95 pt

    const priceSpikeRigid =
      rigid.priceHighSubsidyIdx - rigid.priceLowSubsidyIdx;
    const priceSpikeElastic =
      elastic.priceHighSubsidyIdx - elastic.priceLowSubsidyIdx;

    expect(priceSpikeRigid).toBeGreaterThan(priceSpikeElastic);
    expect(elastic.supplyHighSubsidyPct).toBeGreaterThan(
      rigid.supplyHighSubsidyPct
    );

    const trapPreset = HOUSING_PRESETS.find(
      (p) => p.id === "flpp_rigid_zoning"
    )!;
    const simTrap = runHousingMortgageSimulation(trapPreset.params);
    expect(simTrap.housingMarketStatus).toBe(
      "Inflasi Harga & Ketimpangan Keterjangkauan"
    );
  });

  it("models the mortgage tenor trade-off between monthly burden and cumulative interest", () => {
    const sweep = buildTenorLtvSweep(DEFAULT_HOUSING_PARAMS);
    expect(sweep.length).toBe(6);

    const shortTenor = sweep[0]; // 10y
    const longTenor = sweep[sweep.length - 1]; // 35y

    expect(longTenor.mortgageBurdenPct).toBeLessThan(
      shortTenor.mortgageBurdenPct
    );
    expect(longTenor.totalInterestPctOfLoan).toBeGreaterThan(
      shortTenor.totalInterestPctOfLoan
    );

    const lowLtv = runHousingMortgageSimulation({
      ...DEFAULT_HOUSING_PARAMS,
      ltvCapPct: 60,
    });
    const highLtv = runHousingMortgageSimulation({
      ...DEFAULT_HOUSING_PARAMS,
      ltvCapPct: 95,
    });
    expect(highLtv.mortgageNplRiskPct).toBeGreaterThan(
      lowLtv.mortgageNplRiskPct
    );
  });

  it("achieves affordable market and shrinking backlog under TOD & HDB supply reform preset", () => {
    const reformPreset = HOUSING_PRESETS.find(
      (p) => p.id === "tod_hdb_supply"
    )!;
    const sim = runHousingMortgageSimulation(reformPreset.params);

    expect(sim.housingMarketStatus).toBe("Pasar Terjangkau & Backlog Menyusut");
    expect(sim.priceToIncomeRatio).toBeLessThanOrEqual(5.4);
    expect(sim.mortgageBurdenPct).toBeLessThanOrEqual(30.0);
    expect(sim.housingAffordabilityIdx).toBeGreaterThanOrEqual(68);
  });

  it("contrasts Indonesia Jabodetabek/TOD with Singapore, Vienna, Tokyo, and US exclusionary zoning and verifies nav wiring", () => {
    expect(HOUSING_CASE_STUDIES.length).toBe(6);

    const simId = runHousingMortgageSimulation(idJabodetabek.defaultParams);
    const simTod = runHousingMortgageSimulation(idTod.defaultParams);
    const simSgp = runHousingMortgageSimulation(sgpHdb.defaultParams);
    const simVie = runHousingMortgageSimulation(autVienna.defaultParams);
    const simTok = runHousingMortgageSimulation(jpnTokyo.defaultParams);
    const simUsa = runHousingMortgageSimulation(usaZon.defaultParams);

    expect(simSgp.housingAffordabilityIdx).toBeGreaterThan(
      simUsa.housingAffordabilityIdx
    );
    expect(simTok.newSupplyGrowthPct).toBeGreaterThan(simUsa.newSupplyGrowthPct);
    expect(simTod.backlogReductionRatePct).toBeGreaterThan(
      simId.backlogReductionRatePct
    );
    expect(simVie.mortgageBurdenPct).toBeLessThan(simUsa.mortgageBurdenPct);

    const link = THEORY_HUB_MODULES.find((m) => m.id === "housing");
    expect(link).toBeDefined();
    expect(link?.category).toBe("markets");
    expect(link?.targetId).toBe("housing-mortgage-simulator");
  });

  it("persists saved housing scenarios in localStorage up to a max of 6 entries", () => {
    clearHousingScenarios();
    const res = runHousingMortgageSimulation(DEFAULT_HOUSING_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveHousingScenario(
        `Hunian ${i}`,
        idJabodetabek,
        DEFAULT_HOUSING_PARAMS,
        res
      );
    }

    const loaded = loadSavedHousingScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Hunian 8");

    const afterDelete = deleteHousingScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearHousingScenarios().length).toBe(0);
  });
});
