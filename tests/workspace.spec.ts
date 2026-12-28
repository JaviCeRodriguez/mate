import { test, expect } from "@playwright/test";
test("fixture editor create/save/delete via UI", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Browser preview")).toBeVisible();
  await page.getByRole("button", { name: "src", exact: true }).click();
  await page.getByRole("button", { name: "index.ts", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("greet");
  await page.getByRole("button", { name: "Create file", exact: true }).click();
  await page.getByRole("textbox", { name: "File path" }).fill("src/hello.ts");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create file", exact: true })
    .click();
  await expect(page.getByRole("tab", { name: "hello.ts" })).toBeVisible();
  await page.locator(".cm-content").fill("export const hello = 1;");
  await page.getByRole("button", { name: "Save file" }).click();
  await expect(page.getByRole("status")).toContainText("Saved src/hello.ts");
  await page.getByRole("button", { name: "index.ts", exact: true }).click();
  await page.getByRole("button", { name: "hello.ts", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText(
    "export const hello = 1;",
  );
  await page.getByRole("button", { name: "Delete file" }).click();
  await page
    .getByRole("textbox", { name: "File name confirmation" })
    .fill("hello.ts");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete file" })
    .click();
  await expect(page.getByRole("status")).toContainText("File deleted");
  await expect(
    page.getByRole("button", { name: "hello.ts", exact: true }),
  ).toHaveCount(0);
});
test("desktop preview and agent safety", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "Agent prompt" })
    .fill("Explain this preview project without changing files.");
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  await page.getByRole("button", { name: "Agent provider" }).click();
  await expect(
    page.getByRole("dialog", { name: "Agent provider" }).getByRole("button", {
      name: "Claude Code terminal",
    }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Codex model and reasoning" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Codex model and reasoning" })
      .getByRole("button", {
        name: "Load available models",
      }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "src", exact: true }).click();
  await page.getByRole("button", { name: "index.ts", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("greet");
  await page.screenshot({ path: "screenshots/mate-workspace.png" });
});
test("tabs, folders, move and search in preview", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "src", exact: true }).click();
  await page.getByRole("button", { name: "index.ts", exact: true }).click();
  await page.getByRole("button", { name: "README.md", exact: true }).click();
  await expect(page.getByRole("tab", { name: "index.ts" })).toBeVisible();
  await page.getByRole("button", { name: "Create folder" }).click();
  await page.getByRole("textbox", { name: "Folder path" }).fill("docs");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create folder" })
    .click();
  await page.getByRole("button", { name: "README.md", exact: true }).click();
  await page.getByRole("button", { name: "Move or rename selected" }).click();
  await page.getByRole("textbox", { name: "New path" }).fill("docs/guide.md");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Move", exact: true })
    .click();
  await page.getByRole("button", { name: "Search workspace" }).click();
  await page.getByRole("textbox", { name: "Search text" }).fill("Bienvenido");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Search", exact: true })
    .click();
  await expect(
    page.getByRole("listitem").filter({ hasText: /docs\/guide.md/ }),
  ).toBeVisible();
});
test("session composer grows and panels resize", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /What should we build/ }),
  ).toBeVisible();
  const prompt = page.getByRole("textbox", { name: "Agent prompt" });
  const initialHeight = (await prompt.boundingBox())!.height;
  await prompt.fill(
    Array.from({ length: 12 }, (_, i) => `Line ${i}`).join("\n"),
  );
  const grownHeight = (await prompt.boundingBox())!.height;
  expect(grownHeight).toBeGreaterThan(initialHeight);
  expect(grownHeight).toBeLessThanOrEqual(220);
  const sidebar = page.locator(".sidebar");
  const before = (await sidebar.boundingBox())!.width;
  const handle = (await page
    .getByRole("separator", { name: "Resize sessions panel" })
    .boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + 60);
  await page.mouse.down();
  await page.mouse.move(handle.x + 55, handle.y + 60);
  await page.mouse.up();
  expect((await sidebar.boundingBox())!.width).toBeGreaterThan(before);
  const explorer = page.locator(".file-tree");
  const oldHeight = (await explorer.boundingBox())!.height;
  await page.getByRole("separator", { name: "Resize explorer" }).focus();
  await page.keyboard.press("ArrowDown");
  expect((await explorer.boundingBox())!.height).toBeGreaterThan(oldHeight);
});
