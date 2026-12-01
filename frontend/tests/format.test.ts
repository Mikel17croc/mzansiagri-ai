import { describe, expect, it } from "vitest";
import { formatZAR, formatDate, titleCase, ageLabel } from "@/utils/format";

describe("format utils", () => {
  it("formats rand with the ZAR symbol and two decimals", () => {
    const s = formatZAR("1234.5");
    expect(s).toContain("R");
    expect(s).toMatch(/1\s?234[,.]50/);
  });
  it("handles empty amounts", () => { expect(formatZAR(null)).toContain("0"); });
  it("formats dates and dashes for missing", () => {
    expect(formatDate("2026-11-30")).toBe("30 Nov 2026");
    expect(formatDate(null)).toBe("—");
  });
  it("title-cases snake_case", () => { expect(titleCase("livestock_sales")).toBe("Livestock Sales"); });
  it("labels unknown age", () => { expect(ageLabel(null)).toBe("Unknown"); });
});
