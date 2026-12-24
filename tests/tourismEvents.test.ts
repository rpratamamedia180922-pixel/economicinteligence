import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_TOURISM_PARAMS,
  TOURISM_CASE_STUDIES,
  TOURISM_PRESETS,
  buildLeakageMultiplierSweep,
  buildMegaEventCapexSweep,
  buildTourismTaxSweep,
  clearTourismScenarios,
  deleteTourismScenario,
  loadSavedTourismScenarios,
  runTourismEventsSimulation,
  saveTourismScenario,
} from "../src/engines/tourismEventsEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idBali = TOURISM_CASE_STUDIES.find(
  (c) => c.id === "idn_bali_overtourism"
)!;
const idMandalika = TOURISM_CASE_STUDIES.find(
  (c) => c.id === "idn_mandalika_motogp"
)!;
const idBajo = TOURISM_CASE_STUDIES.find(
  (c) => c.id === "idn_jogja_bajo_quality"
)!;
const jpnKyoto = TOURISM_CASE_STUDIES.find(
  (c) => c.id === "jpn_kyoto_overtourism"
)!;
const euVenice = TOURISM_CASE_STUDIES.find(
  (c) => c.id === "eu_venice_barcelona"
)!;
const gloOlympics = TOURISM_CASE_STUDIES.find(
  (c) => c.id === "glo_olympics_white_elephant"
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

describe("Tourism Economics, Mega-Events & Keynesian Multiplier Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 10-year trajectory and 4 tourism segments with finite metrics", () => {
    const res = runTourismEventsSimulation(DEFAULT_TOURISM_PARAMS);
    expect(res.timeline.length).toBe(10);
    expect(res.segments.length).toBe(4);

    const lastYr = res.timeline[res.timeline.length - 1];
    expect(lastYr.netLocalValueAddedT).toBeGreaterThan(
      lastYr.unmanagedValueAddedT
    );
    expect(lastYr.carryingCapacityPressurePct).toBeLessThan(
      lastYr.unmanagedPressurePct
    );

    const culinary = res.segments.find((s) => s.segmentId === "culinary_sme")!;
    const transport = res.segments.find(
      (s) => s.segmentId === "transport_tickets"
    )!;
    expect(culinary.leakagePct).toBeLessThan(transport.leakagePct);

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.netLocalValueAddedT)).toBe(true);
      expect(Number.isFinite(pt.carryingCapacityPressurePct)).toBe(true);
      expect(Number.isFinite(pt.eventFiscalCumulativeT)).toBe(true);
    }
  });

  it("lowers local multiplier and net value added as import leakage rises", () => {
    const sweep = buildLeakageMultiplierSweep(DEFAULT_TOURISM_PARAMS);
    expect(sweep.length).toBe(7);

    const lowLeak = sweep[0]; // 10%
    const highLeak = sweep[sweep.length - 1]; // 75%

    expect(highLeak.multiplierStrongSme).toBeLessThan(
      lowLeak.multiplierStrongSme
    );
    expect(highLeak.netValueStrongSmeT).toBeLessThan(
      lowLeak.netValueStrongSmeT
    );

    for (const pt of sweep) {
      expect(pt.multiplierStrongSme).toBeGreaterThan(pt.multiplierWeakSme);
      expect(pt.netValueStrongSmeT).toBeGreaterThan(pt.netValueWeakSmeT);
    }
  });

  it("reduces overtourism carrying capacity pressure and raises conservation revenue with Pigouvian tourism tax", () => {
    const sweep = buildTourismTaxSweep(DEFAULT_TOURISM_PARAMS);
    expect(sweep.length).toBe(7);

    const noTax = sweep[0]; // 0 rb
    const maxTax = sweep[sweep.length - 1]; // 300 rb

    expect(maxTax.carryingCapacityPressurePct).toBeLessThan(
      noTax.carryingCapacityPressurePct
    );
    expect(maxTax.tourismTaxRevenueTrillionIdr).toBeGreaterThan(
      noTax.tourismTaxRevenueTrillionIdr
    );
    expect(maxTax.housingCrowdingOutPct).toBeLessThan(
      noTax.housingCrowdingOutPct
    );
  });

  it("captures mega-event white elephant risk when post-event utilization is low", () => {
    const sweep = buildMegaEventCapexSweep(DEFAULT_TOURISM_PARAMS);
    expect(sweep.length).toBe(7);

    const highCapex = sweep[sweep.length - 1]; // 25 T
    expect(highCapex.fiscalNetLowUtilT).toBeLessThan(0);
    expect(highCapex.fiscalNetHighUtilT).toBeGreaterThan(
      highCapex.fiscalNetLowUtilT
    );
    expect(highCapex.netValueHighUtilT).toBeGreaterThan(
      highCapex.netValueLowUtilT
    );
  });

  it("classifies the 4 tourism policy presets into their expected destination statuses", () => {
    const quality = runTourismEventsSimulation(
      TOURISM_PRESETS.find((p) => p.id === "quality_local_chain")!.params
    );
    const overtourism = runTourismEventsSimulation(
      TOURISM_PRESETS.find((p) => p.id === "overtourism_housing_squeeze")!
        .params
    );
    const whiteElephant = runTourismEventsSimulation(
      TOURISM_PRESETS.find((p) => p.id === "white_elephant_mega_event")!.params
    );
    const balanced = runTourismEventsSimulation(
      TOURISM_PRESETS.find((p) => p.id === "balanced_transition")!.params
    );

    expect(quality.destinationStatus).toBe(
      "Wisata Berkualitas & Rantai Lokal Kuat"
    );
    expect(overtourism.destinationStatus).toBe(
      "Overtourism & Tekanan Warga Lokal"
    );
    expect(whiteElephant.destinationStatus).toBe(
      "Jebakan Mega-Event & Kebocoran Tinggi"
    );
    expect(balanced.destinationStatus).toBe(
      "Ekspansi Seimbang & Pengelolaan Aktif"
    );
  });

  it("contrasts Bali, Mandalika & Bajo/Jogja with Japan, Venice/Barcelona & Olympics and verifies nav wiring", () => {
    expect(TOURISM_CASE_STUDIES.length).toBe(6);

    const simBali = runTourismEventsSimulation(idBali.defaultParams);
    const simMandalika = runTourismEventsSimulation(idMandalika.defaultParams);
    const simBajo = runTourismEventsSimulation(idBajo.defaultParams);
    const simJpn = runTourismEventsSimulation(jpnKyoto.defaultParams);
    const simVenice = runTourismEventsSimulation(euVenice.defaultParams);
    const simOlympics = runTourismEventsSimulation(gloOlympics.defaultParams);

    expect(simJpn.localMultiplier).toBeGreaterThan(simBali.localMultiplier);
    expect(simBajo.importLeakageEffectivePct).toBeLessThan(
      simMandalika.importLeakageEffectivePct
    );
    expect(simOlympics.eventFiscalNetTrillionIdr).toBeLessThan(
      simBajo.eventFiscalNetTrillionIdr
    );
    expect(simVenice.carryingCapacityPressurePct).toBeGreaterThan(
      simBajo.carryingCapacityPressurePct
    );

    const link = THEORY_HUB_MODULES.find((m) => m.id === "tourism");
    expect(link).toBeDefined();
    expect(link?.category).toBe("markets");
    expect(link?.targetId).toBe("tourism-events-simulator");
  });

  it("persists saved tourism scenarios in localStorage up to a max of 6 entries", () => {
    clearTourismScenarios();
    const res = runTourismEventsSimulation(DEFAULT_TOURISM_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveTourismScenario(`Bali ${i}`, idBali, DEFAULT_TOURISM_PARAMS, res);
    }

    const loaded = loadSavedTourismScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Bali 8");

    const afterDelete = deleteTourismScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearTourismScenarios().length).toBe(0);
  });
});
