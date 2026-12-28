import { describe, expect, it } from "vitest";
import { normalizeTheme, resolveTheme } from "./theme";

describe("appearance", () => {
  it("uses a strict theme allowlist", () => {
    expect(normalizeTheme("light")).toBe("light");
    expect(normalizeTheme("dark")).toBe("dark");
    expect(normalizeTheme("custom-css")).toBe("system");
    expect(normalizeTheme(null)).toBe("system");
  });
  it("follows OS only when system is selected", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });
});
