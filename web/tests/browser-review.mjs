import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE
    ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href
    : "playwright"
);
const origin = process.env.PREVIEW_URL || "http://127.0.0.1:4180/mate/";
const target = process.env.REVIEW_OUTPUT || "web/dist/review";
await mkdir(target, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_EXECUTABLE
    ? { executablePath: process.env.CHROME_EXECUTABLE }
    : {}),
  args: ["--disable-gpu"],
});
const errors = [];
try {
  for (const [name, viewport] of [
    ["desktop", { width: 1440, height: 1000 }],
    ["mobile", { width: 390, height: 844 }],
  ]) {
    const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.mateCopiedCode = text;
          },
        },
      });
    });
    for (const [route, key] of [
      ["", "landing"],
      ["docs/getting-started/", "docs"],
      ["docs/roadmap/", "roadmap"],
      ["docs/proactive-bots/", "proactive-bots"],
      ["docs/architecture/", "architecture"],
    ]) {
      const response = await page.goto(new URL(route, origin).href);
      assert.equal(response.status(), 200);
      assert.equal(await page.locator("h1").count(), 1);
      await page.evaluate(() => document.fonts.ready);
      const geom = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        width: window.innerWidth,
        body: document.body.scrollWidth,
      }));
      assert.ok(
        geom.scroll <= geom.width + 1 && geom.body <= geom.width + 1,
        name + " " + key + " overflows: " + JSON.stringify(geom),
      );
      if (await page.locator(".reveal").count())
        assert.equal(
          await page
            .locator(".reveal")
            .first()
            .evaluate((el) => getComputedStyle(el).opacity),
          "1",
        );
      if (key === "docs") {
        await page
          .getByRole("button", { name: "Copy code block" })
          .first()
          .click();
        assert.match(
          await page.evaluate(() => window.mateCopiedCode),
          /git clone/,
        );
      }
      if (key === "architecture") {
        const image = page.locator(".mermaid-image");
        await image.scrollIntoViewIfNeeded();
        await image.evaluate((el) => el.decode());
        assert.ok(await image.isVisible(), "Mermaid image visible");
        assert.ok(await image.evaluate((el) => el.naturalWidth > 0), "Mermaid SVG decoded");
        assert.equal(await page.locator(".mermaid-source").getAttribute("open"), null);
        assert.equal(await page.locator(".mermaid-source pre").isVisible(), false);
        assert.equal(await page.locator(".mermaid-scroll").evaluate((el) => el.scrollWidth > el.clientWidth), name === "mobile");
        await page.locator(".mermaid-source summary").click();
        assert.ok(await page.locator(".mermaid-source pre").isVisible());
        await page.locator(".mermaid-source summary").click();
      }
      if (key === "proactive-bots") {
        assert.equal(await page.locator("h1").innerText(), "Future proactive bots");
        assert.match(await page.locator("main").innerText(), /A bot with a job and a boundary/);
        assert.match(await page.locator("main").innerText(), /planned for W3[^\n]*not implemented/);
      }
      await page.screenshot({
        path: resolve(target, name + "-" + key + ".png"),
        fullPage: key !== "roadmap",
        animations: "disabled",
      });
    }
    await page.goto(origin);
    await page.keyboard.press("Tab");
    assert.equal(
      await page.evaluate(() => document.activeElement.getAttribute("href")),
      "#main",
      "Skip link first in focus order",
    );
    if (name === "mobile") {
      await page.locator(".mobile-nav summary").click();
      await page.locator(".mobile-nav a").filter({ hasText: "Docs" }).click();
      assert.equal(await page.locator("h1").innerText(), "Overview");
      await page.locator(".doc-mobile summary").click();
      await page
        .locator(".doc-mobile a")
        .filter({ hasText: "Agent providers" })
        .click();
      assert.equal(await page.locator("h1").innerText(), "Agent providers");
    } else {
      await page.locator(".topnav a").filter({ hasText: "Docs" }).click();
      assert.equal(await page.locator("h1").innerText(), "Overview");
      await page
        .locator(".docs-nav a")
        .filter({ hasText: "Agent providers" })
        .click();
      assert.equal(await page.locator("h1").innerText(), "Agent providers");
    }
    await page.close();
  }
  for (const preference of ["light", "dark"]) {
    for (const [name, viewport] of [["desktop", {width:1440,height:1000}], ["mobile", {width:390,height:844}]]) {
      const page = await browser.newPage({ viewport, colorScheme: preference, reducedMotion: "reduce" });
      await page.goto(origin);
      assert.equal(await page.locator("#theme-choice").inputValue(), "system");
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), preference);
      const alternate = preference === "light" ? "dark" : "light";
      await page.locator("#theme-choice").selectOption(alternate);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), alternate);
      assert.equal(await page.evaluate(() => localStorage.getItem("mate-theme")), alternate);
      await page.reload();
      assert.equal(await page.locator("#theme-choice").inputValue(), alternate);
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), alternate);
      await page.locator("#theme-choice").selectOption(preference);
      const fixture = page.locator(".hero-fixture-" + preference);
      await fixture.evaluate((el) => el.decode());
      assert.ok(await fixture.isVisible());
      assert.ok((await fixture.getAttribute("src")).endsWith(`mate-workspace-${preference}.png`));
      assert.equal(await page.locator(".hero-fixture-" + alternate).isVisible(), false);
      await page.screenshot({path:resolve(target,name+"-"+preference+"-landing.png"),fullPage:true,animations:"disabled"});
      await page.goto(new URL("docs/design-system/",origin).href);
      assert.equal(await page.locator("#theme-choice").inputValue(), preference);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1));
      await page.screenshot({path:resolve(target,name+"-"+preference+"-docs.png"),fullPage:true,animations:"disabled"});
      await page.locator("#theme-choice").selectOption("system");
      assert.equal(await page.evaluate(() => document.documentElement.hasAttribute("data-theme")), false);
      await page.close();
    }
  }
  const motion = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "no-preference",
  });
  await motion.goto(origin);
  await motion.locator(".studio").hover();
  assert.equal(await motion.locator(".studio").evaluate((el) => el.classList.contains("is-pointing")), true);
  assert.notEqual(
    await motion
      .locator(".studio")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await motion.locator(".section").first().scrollIntoViewIfNeeded();
  await motion.waitForFunction(() =>
    document.querySelector(".section")?.classList.contains("is-visible"),
  );
  await motion.waitForFunction(
    () => getComputedStyle(document.querySelector(".section")).opacity === "1",
  );
  await motion.close();
  const nojs = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  await nojs.goto(origin);
  assert.equal(
    await nojs
      .locator(".section")
      .first()
      .evaluate((el) => getComputedStyle(el).opacity),
    "1",
  );
  await nojs.goto(new URL("docs/architecture/", origin).href);
  assert.ok(await nojs.locator(".mermaid-image").isVisible(), "Diagram works without JavaScript");
  await nojs.close();
  assert.deepEqual(errors, [], "Browser exceptions");
  console.log(
    "Browser review passed: desktop/mobile layouts, docs navigation, keyboard order, reduced motion, reveal on scroll, and no-JS visibility.",
  );
} finally {
  await browser.close();
}
