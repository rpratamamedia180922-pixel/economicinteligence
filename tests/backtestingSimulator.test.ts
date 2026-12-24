import { describe, expect, it } from "vitest";
import {
  COUNTRIES,
  THEORY_MODELS,
  getBacktestData,
} from "../src/engines/realWorldBacktestingEngine";

describe("Real-World Macroeconomic Backtesting Engine", () => {
  it("provides valid historical backtest datasets across all countries and models", () => {
    expect(COUNTRIES.length).toBe(4);
    expect(THEORY_MODELS.length).toBe(4);

    for (const c of COUNTRIES) {
      for (const m of THEORY_MODELS) {
        const data = getBacktestData(c.code, m.id);
        expect(data.length).toBe(10); // 2015 to 2024
        expect(data[0].year).toBe(2015);
        expect(data[data.length - 1].year).toBe(2024);

        for (const pt of data) {
          expect(pt.fitScore).toBeGreaterThanOrEqual(20);
          expect(pt.fitScore).toBeLessThanOrEqual(100);
          expect(pt.story.length).toBeGreaterThan(15);
          expect(typeof pt.actualPredictionMetric).toBe("number");
          expect(typeof pt.modelPredictionMetric).toBe("number");
        }
      }
    }
  });
});
