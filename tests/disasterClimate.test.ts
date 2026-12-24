import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_DISASTER_PARAMS,
  DISASTER_CASE_STUDIES,
  DISASTER_PRESETS,
  buildMitigationBcrSweep,
  buildParametricSamaritanSweep,
  buildPayoutLagSweep,
  clearDisasterScenarios,
  deleteDisasterScenario,
  loadSavedDisasterScenarios,
  runDisasterClimateSimulation,
  saveDisasterScenario,
} from "../src/engines/disasterClimateEngine";
import { THEORY_HUB_MODULES } from "../src/components/TheoryHubCategoryNav";

const idPfb = DISASTER_CASE_STUDIES.find(
  (c) => c.id === "idn_pfb_archipelago"
)!;
const idAceh = DISASTER_CASE_STUDIES.find((c) => c.id === "idn_aceh_palu_bbb")!;
const jpnBousai = DISASTER_CASE_STUDIES.find((c) => c.id === "jpn_bousai_jer")!;
const phlTyphoon = DISASTER_CASE_STUDIES.find(
  (c) => c.id === "phl_pcip_typhoon"
)!;
const mexFonden = DISASTER_CASE_STUDIES.find(
  (c) => c.id === "mex_fonden_catbond"
)!;
const criCcrif = DISASTER_CASE_STUDIES.find(
  (c) => c.id === "cri_ccrif_caribbean"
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

describe("Natural Disaster, Climate Insurance & Reconstruction Engine", () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
      writable: true,
    });
  });

  it("generates a 12-year shock-recovery trajectory and 4 exposure segments with finite metrics", () => {
    const res = runDisasterClimateSimulation(DEFAULT_DISASTER_PARAMS);
    expect(res.timeline.length).toBe(12);
    expect(res.segments.length).toBe(4);

    const lastYr = res.timeline[res.timeline.length - 1];
    expect(lastYr.capitalOutputIdx).toBeGreaterThan(
      lastYr.reactiveNoMitigationIdx
    );
    expect(lastYr.fiscalDeficitPctGdp).toBeLessThan(
      lastYr.reactiveDeficitPctGdp
    );

    const agri = res.segments.find((s) => s.segmentId === "agri_rural")!;
    const seismic = res.segments.find((s) => s.segmentId === "seismic_ring")!;
    expect(seismic.insuranceCoveragePct).toBeGreaterThan(
      agri.insuranceCoveragePct
    );

    for (const pt of res.timeline) {
      expect(Number.isFinite(pt.capitalOutputIdx)).toBe(true);
      expect(Number.isFinite(pt.fiscalDeficitPctGdp)).toBe(true);
      expect(Number.isFinite(pt.cumulativeAdaptationGainPct)).toBe(true);
    }
  });

  it("lowers expected annual direct losses when mitigation and adaptation investment increases", () => {
    const sweep = buildMitigationBcrSweep(DEFAULT_DISASTER_PARAMS);
    expect(sweep.length).toBe(8);

    const lowInv = sweep[0];
    const highInv = sweep[sweep.length - 1];

    expect(highInv.expectedAnnualLossPctGdp).toBeLessThan(
      lowInv.expectedAnnualLossPctGdp
    );
    expect(highInv.totalEconomicLossPctGdp).toBeLessThan(
      lowInv.totalEconomicLossPctGdp
    );
  });

  it("amplifies indirect output loss, recovery duration, and poverty trap risk when payout disbursement lag grows", () => {
    const sweep = buildPayoutLagSweep(DEFAULT_DISASTER_PARAMS);
    expect(sweep.length).toBe(8);

    const fastPayout = sweep[0]; // 5 days
    const slowPayout = sweep[sweep.length - 1]; // 180 days

    expect(slowPayout.indirectOutputLossPctGdp).toBeGreaterThan(
      fastPayout.indirectOutputLossPctGdp
    );
    expect(slowPayout.recoveryMonths).toBeGreaterThan(
      fastPayout.recoveryMonths
    );
    expect(slowPayout.povertyTrapRiskPct).toBeGreaterThan(
      fastPayout.povertyTrapRiskPct
    );
  });

  it("shows Samaritan's Dilemma weakens parametric insurance fiscal protection", () => {
    const sweep = buildParametricSamaritanSweep(DEFAULT_DISASTER_PARAMS);
    expect(sweep.length).toBe(8);

    const highParametric = sweep[sweep.length - 1];
    const zeroParametric = sweep[0];

    expect(highParametric.deficitLowSamaritanPct).toBeLessThan(
      zeroParametric.deficitLowSamaritanPct
    );
    expect(highParametric.deficitLowSamaritanPct).toBeLessThan(
      highParametric.deficitHighSamaritanPct
    );
    expect(highParametric.recoveryLowSamaritanMo).toBeLessThan(
      highParametric.recoveryHighSamaritanMo
    );
  });

  it("classifies all 4 disaster policy presets into their intended system statuses", () => {
    const opt = runDisasterClimateSimulation(
      DISASTER_PRESETS.find((p) => p.id === "resilient_parametric_optimal")!
        .params
    );
    const uninsured = runDisasterClimateSimulation(
      DISASTER_PRESETS.find((p) => p.id === "mega_disaster_uninsured")!.params
    );
    const bbb = runDisasterClimateSimulation(
      DISASTER_PRESETS.find((p) => p.id === "build_back_better_rebound")!
        .params
    );
    const trap = runDisasterClimateSimulation(
      DISASTER_PRESETS.find((p) => p.id === "adhoc_samaritan_trap")!.params
    );

    expect(opt.disasterSystemStatus).toBe(
      "Ketahanan Iklim & Parametrik Optimal"
    );
    expect(uninsured.disasterSystemStatus).toBe(
      "Krisis Likuiditas & Jurang Asuransi"
    );
    expect(bbb.disasterSystemStatus).toBe(
      "Rekonstruksi Terkendali & Adaptasi Tumbuh"
    );
    expect(trap.disasterSystemStatus).toBe(
      "Jebakan Bantuan Ad-Hoc & Defisit Fiskal"
    );
  });

  it("contrasts Indonesia PFB & Aceh/Palu with Japan, Philippines, Mexico, and Caribbean CCRIF and verifies nav wiring", () => {
    expect(DISASTER_CASE_STUDIES.length).toBe(6);

    const simId = runDisasterClimateSimulation(idPfb.defaultParams);
    const simAceh = runDisasterClimateSimulation(idAceh.defaultParams);
    const simJpn = runDisasterClimateSimulation(jpnBousai.defaultParams);
    const simPhl = runDisasterClimateSimulation(phlTyphoon.defaultParams);
    const simMex = runDisasterClimateSimulation(mexFonden.defaultParams);
    const simCri = runDisasterClimateSimulation(criCcrif.defaultParams);

    expect(simJpn.insuranceCoveragePct).toBeGreaterThan(
      simId.insuranceCoveragePct
    );
    expect(simJpn.recoveryMonths).toBeLessThan(simAceh.recoveryMonths);
    expect(simCri.recoveryMonths).toBeLessThan(simPhl.recoveryMonths);
    expect(simMex.fiscalDeficitShockPctGdp).toBeLessThan(
      simPhl.fiscalDeficitShockPctGdp
    );

    const link = THEORY_HUB_MODULES.find((m) => m.id === "disaster");
    expect(link).toBeDefined();
    expect(link?.category).toBe("growth");
    expect(link?.targetId).toBe("disaster-climate-simulator");
  });

  it("persists saved disaster scenarios in localStorage up to a max of 6 entries", () => {
    clearDisasterScenarios();
    const res = runDisasterClimateSimulation(DEFAULT_DISASTER_PARAMS);

    for (let i = 1; i <= 8; i++) {
      saveDisasterScenario(
        `Bencana ${i}`,
        idPfb,
        DEFAULT_DISASTER_PARAMS,
        res
      );
    }

    const loaded = loadSavedDisasterScenarios();
    expect(loaded.length).toBe(6);
    expect(loaded[0].name).toBe("Bencana 8");

    const afterDelete = deleteDisasterScenario(loaded[0].id);
    expect(afterDelete.length).toBe(5);
    expect(clearDisasterScenarios().length).toBe(0);
  });
});
