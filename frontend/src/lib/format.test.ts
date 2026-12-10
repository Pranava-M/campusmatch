import { describe, expect, it } from "vitest";
import { km, lpa, pct, plural, share } from "./format";

describe("formatting", () => {
  it("formats money, shares and distances the way the UI shows them", () => {
    expect(lpa(6.5)).toBe("6.5 LPA");
    expect(lpa(7)).toBe("7.0 LPA");
    expect(pct(87.6)).toBe("88%");
    expect(share(0.416)).toBe("42%");
    expect(km(4.25)).toBe("4.3 km");
    expect(km(24.8)).toBe("25 km");
  });

  it("pluralises role names", () => {
    expect(plural("Frontend developer", 1)).toBe("Frontend developer");
    expect(plural("Frontend developer", 10)).toBe("Frontend developers");
  });
});
