import { describe, expect, it } from "vitest";
import scenes from "./demoScenes.json";
import { lognormalPdf, normalCdf, percentileOf } from "./salary";

describe("salary model", () => {
  it("has the normal CDF's known values", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1)).toBeCloseTo(1 - normalCdf(1), 6);
  });

  it("puts an offer equal to the median at the 50th percentile", () => {
    expect(percentileOf(7, 7, 0.35)).toBeCloseTo(0.5, 6);
    expect(percentileOf(9, 7, 0.35)).toBeGreaterThan(0.5);
    expect(percentileOf(5, 7, 0.35)).toBeLessThan(0.5);
  });

  it("returns 0 for missing or invalid inputs", () => {
    expect(percentileOf(0, 7, 0.35)).toBe(0);
    expect(percentileOf(6, 0, 0.35)).toBe(0);
    expect(lognormalPdf(-1, 7, 0.35)).toBe(0);
  });

  it("agrees with the Java scoring engine for every landing-page campus", () => {
    // demoScenes.json is produced by the backend's SalaryModel; the browser must give the same answer
    for (const scene of scenes) {
      for (const c of scene.campuses) {
        expect(percentileOf(scene.offerLpa, c.median, c.sigma)).toBeCloseTo(c.pct, 2);
      }
    }
  });
});
