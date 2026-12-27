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
  await expect(page.locator(".file-tab")).toContainText("src/hello.ts");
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
  await page.getByRole("button", { name: "Explore this codebase" }).click();
  await expect(page.getByRole("textbox", { name: "Agent prompt" })).toHaveValue(
    /Explain the structure/,
  );
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  await page.getByRole("button", { name: "src", exact: true }).click();
  await page.getByRole("button", { name: "index.ts", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("greet");
  await page.screenshot({ path: "screenshots/mate-workspace.png" });
});
