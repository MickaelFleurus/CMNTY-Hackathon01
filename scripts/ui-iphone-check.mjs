// View the game exactly like an iPhone 17: Chromium mobile emulation
// (Playwright device descriptor + touch), screenshot the level-up screen
// (U debug key) and the shop, dump console errors.
// Run: node scripts/ui-iphone-check.mjs  (dev server must be on :5173)
import { chromium } from "playwright";

const iPhone17 = {
  name: "iPhone 17 (emulated)",
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  viewport: { width: 393, height: 852 }, // iPhone 17 logical size
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};

const browser = await chromium.launch({
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const ctx = await browser.newContext({
  ...iPhone17,
  viewport: { width: 393, height: 852 }, // portrait: the shape being tested
});
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
await page.screenshot({ path: "/tmp/iphone-game.png" });

// level-up screen via the U cheat
await page.keyboard.press("u");
await page.waitForTimeout(700);
await page.screenshot({ path: "/tmp/iphone-levelup.png" });

// close it (press 1). Then the style-pick + skill-tree screens: C grants
// coins, P teleports home so the golem interact is in range.
await page.keyboard.press("1");
await page.waitForTimeout(400);
await page.keyboard.press("c");
await page.keyboard.press("p");
await page.waitForTimeout(400);
// style pick: fires on "golem-awake" (end of wave 1) — trigger it via
// the devtools debug bridge (dev builds only).
await page.evaluate(() => { window.__golemDebug?.trigger?.("golem-awake"); });
await page.waitForTimeout(700);
await page.screenshot({ path: "/tmp/iphone-styles.png" });
await page.keyboard.press("1"); // pick a style if the screen opened
await page.waitForTimeout(700);
await page.screenshot({ path: "/tmp/iphone-after-style.png" });
// skill tree (shop): press E again at the golem if it opened
await page.keyboard.press("e");
await page.waitForTimeout(700);
await page.screenshot({ path: "/tmp/iphone-shop.png" });
await page.keyboard.press("e"); // close shop again
await page.waitForTimeout(400);

// landscape check (same phone, rotated): fresh context in landscape viewport
const ctx2 = await browser.newContext({ ...iPhone17, viewport: { width: 852, height: 393 } });
const page2 = await ctx2.newPage();
await page2.goto("http://localhost:5173/", { waitUntil: "networkidle" });
await page2.waitForTimeout(1200);
await page2.screenshot({ path: "/tmp/iphone-landscape-game.png" });
await page2.keyboard.press("u");
await page2.waitForTimeout(700);
await page2.screenshot({ path: "/tmp/iphone-landscape.png" });
await ctx2.close();

console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "OK: no console errors");
await browser.close();
