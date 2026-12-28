import { describe, expect, it } from "vitest";
import { defaultPalette, parsePalette } from "./palette";

describe("imported palettes", () => {
  it("accepts a complete JSON palette", () => {
    expect(parsePalette(JSON.stringify(defaultPalette))).toEqual(
      defaultPalette,
    );
  });
  it("rejects CSS injection, missing fields and unreadable text", () => {
    expect(() => parsePalette('{"version":1,"light":{},"dark":{}}')).toThrow();
    expect(() =>
      parsePalette(
        JSON.stringify({
          ...defaultPalette,
          light: { ...defaultPalette.light, bg: "red;display:none" },
        }),
      ),
    ).toThrow();
    expect(() => parsePalette("x".repeat(20000))).toThrow();
  });
  it("requires readable foreground and background contrast", () => {
    expect(() =>
      parsePalette(
        JSON.stringify({
          ...defaultPalette,
          light: { ...defaultPalette.light, text: defaultPalette.light.bg },
        }),
      ),
    ).toThrow();
  });
});
