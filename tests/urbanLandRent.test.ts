import { describe, expect, it } from "vitest";
import {
  DEFAULT_URBAN_PARAMS,
  URBAN_CITY_PROFILES,
  buildFarSensitivitySweep,
  buildLvtSensitivitySweep,
  runUrbanLandSimulation,
} from "../src/engines/urbanLandRentEngine";
import {
  THEORY_HUB_MODULES,
  getModulesForCategory,
} from "../src/components/TheoryHubCategoryNav";

describe("Urban Economics & Land Rent Engine (Alonso–Muth–Mills)", () => {
  it("generates strictly decreasing bid-rent curves from CBD (0 km) to fringe (30 km)", () => {
    const jkt = URBAN_CITY_PROFILES.find((p) => p.id === "jkt_jabodetabek")!;
    const out = runUrbanLandSimulation(jkt, DEFAULT_URBAN_PARAMS);
    expect(out.profileByRadius.length).toBe(31);
    for (let i = 1; i < out.profileByRadius.length; i++) {
      expect(out.profileByRadius[i].commercialRent).toBeLessThan(
        out.profileByRadius[i - 1].commercialRent
      );
      expect(out.profileByRadius[i].policyResidentialRent).toBeLessThanOrEqual(
        out.profileByRadius[i - 1].policyResidentialRent
      );
    }
  });

  it("shows upzoning (higher FAR/KLB) lowers core rent and curbs urban sprawl", () => {
    const jkt = URBAN_CITY_PROFILES.find((p) => p.id === "jkt_jabodetabek")!;
    const strictZoning = runUrbanLandSimulation(jkt, {
      ...DEFAULT_URBAN_PARAMS,
      maxFarRatio: 2.0,
    });
    const upzoned = runUrbanLandSimulation(jkt, {
      ...DEFAULT_URBAN_PARAMS,
      maxFarRatio: 8.5,
    });

    expect(upzoned.coreRentIndex).toBeLessThan(strictZoning.coreRentIndex);
    expect(upzoned.urbanFringeKm).toBeLessThan(strictZoning.urbanFringeKm);
    expect(upzoned.avgRentToIncomePct).toBeLessThan(strictZoning.avgRentToIncomePct);
  });

  it("shows transit efficiency lowers average commute burden", () => {
    const jkt = URBAN_CITY_PROFILES.find((p) => p.id === "jkt_jabodetabek")!;
    const lowTransit = runUrbanLandSimulation(jkt, {
      ...DEFAULT_URBAN_PARAMS,
      transitEfficiencyPct: 0,
    });
    const mrtTod = runUrbanLandSimulation(jkt, {
      ...DEFAULT_URBAN_PARAMS,
      transitEfficiencyPct: 50,
    });

    expect(mrtTod.avgCommuteCostIndex).toBeLessThan(lowTransit.avgCommuteCostIndex);
  });

  it("shows rent control creates positive housing shortage while Henry George LVT creates zero shortage", () => {
    const jkt = URBAN_CITY_PROFILES.find((p) => p.id === "jkt_jabodetabek")!;
    const rentCap = runUrbanLandSimulation(jkt, {
      ...DEFAULT_URBAN_PARAMS,
      rentControlDiscountPct: 25,
      landValueTaxPct: 0,
    });
    const lvtOnly = runUrbanLandSimulation(jkt, {
      ...DEFAULT_URBAN_PARAMS,
      rentControlDiscountPct: 0,
      landValueTaxPct: 75,
    });

    expect(rentCap.housingShortagePct).toBeGreaterThan(10);
    expect(lvtOnly.housingShortagePct).toBe(0);
    expect(lvtOnly.lvtRevenueIndex).toBeGreaterThan(rentCap.lvtRevenueIndex);
    expect(lvtOnly.speculativeVacantPct).toBeLessThan(rentCap.speculativeVacantPct);
  });

  it("produces monotonic FAR and LVT sensitivity sweeps", () => {
    const jkt = URBAN_CITY_PROFILES.find((p) => p.id === "jkt_jabodetabek")!;
    const farSweep = buildFarSensitivitySweep(jkt, DEFAULT_URBAN_PARAMS);
    expect(farSweep.length).toBe(9);
    for (let i = 1; i < farSweep.length; i++) {
      expect(farSweep[i].coreRentIndex).toBeLessThanOrEqual(farSweep[i - 1].coreRentIndex);
      expect(farSweep[i].urbanFringeKm).toBeLessThanOrEqual(farSweep[i - 1].urbanFringeKm);
    }

    const lvtSweep = buildLvtSensitivitySweep(jkt, DEFAULT_URBAN_PARAMS);
    expect(lvtSweep.length).toBe(9);
    for (let i = 1; i < lvtSweep.length; i++) {
      expect(lvtSweep[i].lvtRevenueIndex).toBeGreaterThanOrEqual(lvtSweep[i - 1].lvtRevenueIndex);
      expect(lvtSweep[i].speculativeVacantPct).toBeLessThanOrEqual(
        lvtSweep[i - 1].speculativeVacantPct
      );
    }
  });

  it("registers urban land rent simulator inside the 'micro' Theory Hub category", () => {
    const microModules = getModulesForCategory("micro");
    const entry = microModules.find((m) => m.id === "urban");
    expect(entry).toBeDefined();
    expect(entry?.targetId).toBe("urban-land-rent-simulator");
    expect(THEORY_HUB_MODULES.some((m) => m.id === "urban")).toBe(true);
  });
});
