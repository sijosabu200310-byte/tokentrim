import { describe, expect, it } from "vitest";
import { countUpValue, easeOutCubic } from "../src/lib/useCountUp";

describe("count-up easing", () => {
  it("eases progress and returns the exact target at completion", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBe(0.875);
    expect(countUpValue(12.345, 0)).toBe(0);
    expect(countUpValue(12.345, 0.5)).toBe(10.801875);
    expect(countUpValue(12.345, 1)).toBe(12.345);
  });
});