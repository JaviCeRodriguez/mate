import { describe, expect, it } from "vitest";
import { moveDestination } from "./explorer-actions";
import type { Entry } from "./api";

const file = (path: string): Entry => ({
  path,
  name: path.split("/").at(-1)!,
  directory: false,
});
const folder = (path: string): Entry => ({
  path,
  name: path.split("/").at(-1)!,
  directory: true,
});

describe("explorer drop boundaries", () => {
  it("moves a file into a folder or back to the root", () => {
    expect(moveDestination(file("README.md"), folder("docs"))).toBe(
      "docs/README.md",
    );
    expect(moveDestination(file("docs/README.md"), null)).toBe("README.md");
  });
  it("rejects self, descendant, same parent and non-folder targets", () => {
    expect(moveDestination(folder("docs"), folder("docs"))).toBeNull();
    expect(moveDestination(folder("docs"), folder("docs/inner"))).toBeNull();
    expect(moveDestination(file("docs/a.txt"), folder("docs"))).toBeNull();
    expect(moveDestination(file("a.txt"), file("b.txt"))).toBeNull();
    expect(moveDestination(file("a.txt"), null)).toBeNull();
  });
});
