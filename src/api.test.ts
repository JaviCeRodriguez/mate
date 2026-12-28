import { describe, it, expect } from "vitest";
import { validatePath, api, mergeAgentMessage } from "./api";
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
  it("creates folders and moves entries without replacing a destination", async () => {
    await api.open();
    await api.createDirectory("docs");
    await api.move("src/index.ts", "docs/index.ts");
    expect(await api.read("docs/index.ts")).toContain("greet");
    await expect(api.move("docs/index.ts", "README.md")).rejects.toThrow();
    await expect(api.removeDirectory("docs")).rejects.toThrow();
    await api.move("docs/index.ts", "src/index.ts");
    await api.removeDirectory("docs");
  });
});
describe("streamed messages", () => {
  it("appends deltas and replaces full final message without duplication", () => {
    const common = { run_id: "run", item_id: "item" };
    let messages = mergeAgentMessage([], {
      ...common,
      kind: "delta",
      text: "Hello",
    });
    messages = mergeAgentMessage(messages, {
      ...common,
      kind: "delta",
      text: " world",
    });
    expect(messages[0].text).toBe("Hello world");
    messages = mergeAgentMessage(messages, {
      ...common,
      kind: "message",
      text: "Hello world!",
    });
    expect(messages).toEqual([
      { kind: "message", text: "Hello world!", itemId: "item" },
    ]);
  });
  it("bounds chat and ignores non-message controls", () => {
    let messages = Array.from({ length: 120 }, () => ({
      kind: "status" as const,
      text: "x",
    }));
    expect(
      mergeAgentMessage(messages, { run_id: "r", kind: "status", text: "y" }),
    ).toHaveLength(120);
    expect(
      mergeAgentMessage(messages, {
        run_id: "r",
        kind: "approval_closed",
        text: "x",
      }),
    ).toBe(messages);
  });
});
