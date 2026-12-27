import { describe, it, expect } from "vitest";
import { validatePath, api } from "./api";
describe("path boundaries", () => {
  it("permits normal paths", () => {
    expect(validatePath("src/new-file.ts")).toBe(true);
  });
  it("rejects absolute, traversal, hidden and reserved paths", () => {
    for (const p of [
      "../x",
      "/x",
      "foo/../x",
      ".git/config",
      "C:/foo",
      "x\\y",
      "x:ads",
      "CON.txt",
      "node_modules/a",
      "x//y",
      "foo/",
    ])
      expect(validatePath(p), p).toBe(false);
  });
});
describe("fixture lifecycle", () => {
  it("creates, reads, edits, guards against stale writes and deletes", async () => {
    await api.open();
    await api.create("src/hello.ts");
    expect(await api.read("src/hello.ts")).toBe("");
    await api.save("src/hello.ts", "", "hello");
    expect(await api.read("src/hello.ts")).toBe("hello");
    await expect(api.save("src/hello.ts", "", "x")).rejects.toThrow();
    await expect(api.delete("src/hello.ts", "wrong")).rejects.toThrow();
    await api.delete("src/hello.ts", "hello.ts");
    expect((await api.list("src")).some((e) => e.name === "hello.ts")).toBe(
      false,
    );
  });
});
