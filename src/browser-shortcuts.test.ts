import { describe, expect, it } from "vitest";
import { isBrowserShortcut } from "./browser-shortcuts";

describe("embedded browser shortcuts", () => {
  it("blocks browser chrome while preserving editing and Mate commands", () => {
    expect(
      isBrowserShortcut({
        key: "F12",
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        altKey: false,
      }),
    ).toBe(true);
    for (const key of ["j", "i", "r", "u", "l", "h", "n", "t"]) {
      expect(
        isBrowserShortcut({
          key,
          ctrlKey: true,
          metaKey: false,
          shiftKey: false,
          altKey: false,
        }),
      ).toBe(true);
    }
    for (const key of ["c", "v", "x", "a", "z", "s", "p", "w"]) {
      expect(
        isBrowserShortcut({
          key,
          ctrlKey: true,
          metaKey: false,
          shiftKey: false,
          altKey: false,
        }),
      ).toBe(false);
    }
  });
});
