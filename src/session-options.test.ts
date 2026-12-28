import { describe, expect, it } from "vitest";
import { forAnotherSession } from "./session-options";

describe("session permission boundary", () => {
  it("drops write access and model overrides when opening another session", () => {
    expect(
      forAnotherSession({ writable: true, model: "a-model", effort: "high" }),
    ).toEqual({
      writable: false,
      model: null,
      effort: null,
    });
  });
});
