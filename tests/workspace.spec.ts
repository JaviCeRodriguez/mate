import { test, expect } from "@playwright/test";
import { defaultPalette } from "../src/palette";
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
  for (const theme of ["light", "dark"] as const) {
    await page.evaluate(
      (value) => localStorage.setItem("mate-theme", value),
      theme,
    );
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.getByRole("button", { name: "src", exact: true }).click();
    await page.getByRole("button", { name: "index.ts", exact: true }).click();
    await expect(page.locator(".cm-content")).toContainText("greet");
    await page.screenshot({ path: `screenshots/mate-workspace-${theme}.png` });
  }
});
test("tabs, folders, move and search in preview", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "src", exact: true }).click();
  await page.getByRole("button", { name: "index.ts", exact: true }).click();
  await page.getByRole("button", { name: "README.md", exact: true }).click();
  const stageTop = (await page.locator(".workspace-stage").boundingBox())!.y;
  const tabsTop = (await page.locator(".file-tab").boundingBox())!.y;
  expect(Math.abs(stageTop - tabsTop)).toBeLessThan(2);
  await expect(page.getByRole("tab", { name: "index.ts" })).toBeVisible();
  await page.getByRole("button", { name: "Create folder" }).click();
  await page.getByRole("textbox", { name: "Folder path" }).fill("docs");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create folder" })
    .click();
  await page.getByRole("button", { name: "README.md", exact: true }).click();
  await page
    .getByRole("button", { name: "README.md", exact: true })
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Move to…" }).click();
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
test("explorer renames inline, moves by drag, and keeps chrome unselectable", async ({
  page,
}) => {
  await page.goto("/");
  const searchRow = (await page.locator(".editor-top").boundingBox())!;
  const actionRow = (await page.locator(".explorer-actions").boundingBox())!;
  expect(searchRow.y + searchRow.height).toBeLessThanOrEqual(actionRow.y + 1);
  await page.getByRole("button", { name: "Create folder" }).click();
  await page.getByRole("textbox", { name: "Folder path" }).fill("docs");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create folder" })
    .click();
  await page.getByRole("button", { name: "README.md", exact: true }).dblclick();
  await page
    .getByRole("textbox", { name: "Rename README.md" })
    .fill("guide.md");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "guide.md", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "guide.md", exact: true })
    .dragTo(page.getByRole("button", { name: "docs", exact: true }));
  await page.getByRole("button", { name: "docs", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "guide.md", exact: true }),
  ).toBeVisible();
  expect(
    await page
      .locator(".brand")
      .evaluate((node) => getComputedStyle(node).userSelect),
  ).toBe("none");
  expect(await page.locator(".cm-content").count()).toBeGreaterThan(0);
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
  const oldWidth = (await explorer.boundingBox())!.width;
  await page.getByRole("separator", { name: "Resize editor panel" }).focus();
  await page.keyboard.press("ArrowLeft");
  expect((await explorer.boundingBox())!.width).toBeGreaterThan(oldWidth);
  const explorerHandle = (await page
    .getByRole("separator", { name: "Resize editor panel" })
    .boundingBox())!;
  await page.mouse.move(
    explorerHandle.x + explorerHandle.width / 2,
    explorerHandle.y + 90,
  );
  await page.mouse.down();
  await page.mouse.move(explorerHandle.x - 35, explorerHandle.y + 90);
  await page.mouse.up();
  expect((await explorer.boundingBox())!.width).toBeGreaterThan(oldWidth + 20);
});

test("session and file tabs, preview, and delayed autosave", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("tab", { name: "New session" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("button", { name: "New thread" })).toBeVisible();
  await page.getByRole("button", { name: "README.md", exact: true }).click();
  await expect(page.getByRole("tab", { name: "README.md" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("button", { name: "Toggle preview" }).click();
  const frame = page.frameLocator('iframe[title="Preview README.md"]');
  await expect(
    frame.getByRole("heading", { name: "Bienvenido a Mate" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Toggle preview" }).click();
  await page.locator(".cm-content").fill("# Auto saved\n");
  await expect(page.getByRole("status")).toContainText("Saved README.md", {
    timeout: 8000,
  });
  await page.getByRole("tab", { name: "New session" }).click();
  await expect(page.getByRole("tab", { name: "New session" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("tab", { name: "README.md" }).click();
  await expect(page.locator(".cm-content")).toContainText("Auto saved");
});

test("panel layout and settings stay configurable", async ({ page }) => {
  await page.goto("/");
  const sessions = page.locator(".sidebar");
  const explorer = page.locator(".file-tree");
  const content = page.locator(".file-tab");
  expect((await sessions.boundingBox())!.x).toBeLessThan(
    (await content.boundingBox())!.x,
  );
  expect((await content.boundingBox())!.x).toBeLessThan(
    (await explorer.boundingBox())!.x,
  );
  await page.getByRole("button", { name: "Archived sessions" }).click();
  const archiveSearch = page.getByRole("textbox", {
    name: "Search archived sessions",
  });
  await archiveSearch.focus();
  expect(
    await archiveSearch.evaluate(
      (input) => getComputedStyle(input).outlineStyle,
    ),
  ).toBe("none");
  expect(
    (await archiveSearch.boundingBox())!.x +
      (await archiveSearch.boundingBox())!.width,
  ).toBeLessThanOrEqual(
    (await sessions.boundingBox())!.x + (await sessions.boundingBox())!.width,
  );
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Create project…" }),
  ).toBeVisible();
  await expect(page.getByText("Review before changes")).toHaveCount(0);
  await page.getByRole("button", { name: "Layout", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Left panel" })
    .selectOption("explorer");
  await expect(
    page.getByText("Toggle explorer", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Appearance", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Import JSON…" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export JSON…" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  expect((await explorer.boundingBox())!.x).toBeLessThan(
    (await content.boundingBox())!.x,
  );
  expect((await content.boundingBox())!.x).toBeLessThan(
    (await sessions.boundingBox())!.x,
  );
  const sessionWidth = (await sessions.boundingBox())!.width;
  const sessionHandle = (await page
    .getByRole("separator", { name: "Resize sessions panel" })
    .boundingBox())!;
  await page.mouse.move(sessionHandle.x + 2, sessionHandle.y + 80);
  await page.mouse.down();
  await page.mouse.move(sessionHandle.x - 35, sessionHandle.y + 80);
  await page.mouse.up();
  expect((await sessions.boundingBox())!.width).toBeGreaterThan(sessionWidth);
  const explorerWidth = (await explorer.boundingBox())!.width;
  const explorerHandle = (await page
    .getByRole("separator", { name: "Resize editor panel" })
    .boundingBox())!;
  await page.mouse.move(explorerHandle.x + 2, explorerHandle.y + 80);
  await page.mouse.down();
  await page.mouse.move(explorerHandle.x + 35, explorerHandle.y + 80);
  await page.mouse.up();
  expect((await explorer.boundingBox())!.width).toBeGreaterThan(explorerWidth);
  await page.getByRole("button", { name: "Toggle sessions panel" }).click();
  await page.getByRole("button", { name: "Toggle explorer panel" }).click();
  await expect(sessions).toHaveCount(0);
  await expect(explorer).toBeHidden();
  await expect(page.getByRole("tab", { name: "New session" })).toBeVisible();
  await page.reload();
  await expect(sessions).toHaveCount(0);
  await page.keyboard.press("Control+Alt+1");
  await page.keyboard.press("Control+Alt+2");
  await expect(sessions).toBeVisible();
  await expect(explorer).toBeVisible();
  expect((await explorer.boundingBox())!.x).toBeLessThan(
    (await sessions.boundingBox())!.x,
  );
});

test("all panel orders keep tabs and both side panels in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 720 });
  await page.goto("/");
  const orders = [
    ["sessions", "content", "explorer"],
    ["sessions", "explorer", "content"],
    ["content", "sessions", "explorer"],
    ["content", "explorer", "sessions"],
    ["explorer", "sessions", "content"],
    ["explorer", "content", "sessions"],
  ];
  for (const order of orders) {
    await page.evaluate(
      (value) => localStorage.setItem("mate-panels", JSON.stringify(value)),
      order,
    );
    await page.reload();
    const rects = await Promise.all(
      ["sessions", "content", "explorer"].map(async (role) => {
        const selector =
          role === "sessions"
            ? ".sidebar"
            : role === "content"
              ? ".file-tab"
              : ".file-tree";
        return { role, box: (await page.locator(selector).boundingBox())! };
      }),
    );
    expect(
      rects.sort((a, b) => a.box.x - b.box.x).map((item) => item.role),
    ).toEqual(order);
    expect(
      rects.every(
        (item) => item.box.x >= 0 && item.box.x + item.box.width <= 901,
      ),
    ).toBe(true);
    await expect(page.getByRole("tab", { name: "New session" })).toBeVisible();
  }
});

test("HTML preview stays sandboxed and palette JSON imports", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create file", exact: true }).click();
  await page.getByRole("textbox", { name: "File path" }).fill("demo.html");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create file", exact: true })
    .click();
  await page
    .locator(".cm-content")
    .fill("<h1>HTML view</h1><script>parent.injected = true</script>");
  await page.getByRole("button", { name: "Toggle preview" }).click();
  const iframe = page.locator('iframe[title="Preview demo.html"]');
  await expect(iframe).toHaveAttribute("sandbox", "");
  await expect(
    page
      .frameLocator('iframe[title="Preview demo.html"]')
      .getByRole("heading", { name: "HTML view" }),
  ).toBeVisible();
  expect(await page.evaluate(() => "injected" in window)).toBe(false);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Appearance", exact: true }).click();
  const colors = structuredClone(defaultPalette);
  colors.light["info-soft"] = "#d0e0f0";
  await page.getByLabel("Palette JSON file").setInputFiles({
    name: "colors.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(colors)),
  });
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.style.getPropertyValue("--mate-info-soft"),
      ),
    )
    .toBe("#d0e0f0");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON…" }).click();
  expect((await download).suggestedFilename()).toBe("mate-palette.json");
});

test("agent Markdown formats Mermaid and opens an enlarged diagram", async ({
  page,
}) => {
  const text =
    "**Battle plan**\n\n```mermaid\ngraph TD\n A[Start] --> B[Finish]\n```";
  await page.goto(
    `http://127.0.0.1:5182/tests/fixtures/agent-message.html?text=${encodeURIComponent(text)}`,
  );
  await expect(page.locator("strong")).toHaveText("Battle plan");
  await expect(
    page.getByRole("button", { name: "Enlarge diagram" }),
  ).toBeVisible({ timeout: 20000 });
  await expect(page.locator('iframe[title="Mermaid diagram"]')).toHaveAttribute(
    "sandbox",
    "",
  );
  await page.getByRole("button", { name: "Enlarge diagram" }).click();
  await expect(
    page.getByRole("dialog", { name: "Enlarged Mermaid diagram" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close diagram" }).click();
  await expect(
    page.getByRole("dialog", { name: "Enlarged Mermaid diagram" }),
  ).toHaveCount(0);
});
