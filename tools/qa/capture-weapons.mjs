/** Visual review at an explicit quality; no changes to persisted player settings. */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const map = process.argv[2] || "polar";
const quality = process.argv[3] || "high";
const width = Number(process.env.CAPTURE_WIDTH || 1440);
const height = Number(process.env.CAPTURE_HEIGHT || 900);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width, height },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(
    `http://127.0.0.1:5181/?map=${encodeURIComponent(map)}&q=${encodeURIComponent(quality)}&debug=1&dynres=0&autostart=1&noaudio=1`,
  );
  await page.waitForFunction(
    () =>
      ["ready", "error"].includes(
        window.__SALTLINE__?.stores.shell.getSnapshot().phase,
      ),
    null,
    { timeout: 180000 },
  );
  const loadError = await page.evaluate(
    () => window.__SALTLINE__.stores.shell.getSnapshot().error,
  );
  if (loadError) throw new Error(loadError);
  await page.evaluate(() => {
    const a = window.__SALTLINE__;
    a.runtime.active.stop();
    a.context.input.exitLock();
    a.context.input.mode = "drag";
  });
  await mkdir("artifacts", { recursive: true });
  for (const [slot, id] of [
    [1, "pac9"],
    [2, "vex45"],
    [3, "m12"],
    [4, "hmr7"],
    [5, "k9"],
    [6, "arc6"],
  ]) {
    await page.keyboard.press(String(slot));
    await page.evaluate(() => {
      const c = window.__SALTLINE__.context;
      for (let n = 0; n < 60; n++) {
        c.time.t += 0.025;
        c.input.update(0.025);
        c.player.update(0.025);
        c.weapon.update(0.025);
        c.fx.update(0.025);
        c.hud.update(0.025);
        c.input.endFrame();
      }
      c.ground.update(0.025);
      c.render.frame(0.016);
    });
    const equipped = await page.evaluate(() => {
      const c = window.__SALTLINE__.context;
      c.hud.update(0.06);
      return c.weapon.currentId;
    });
    if (equipped !== id)
      throw new Error(`Expected ${id}, equipped ${equipped}`);
    await page.waitForFunction((slot) => {
      const buttons = document.querySelectorAll(".weapon-slot");
      return buttons[slot - 1]?.getAttribute("aria-pressed") === "true";
    }, slot);
    await page.screenshot({
      path: `artifacts/refined-${map}-${quality}-${id}.png`,
    });
  }
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    `Captured all six weapons: ${map}, ${quality}, ${width}×${height}; no JavaScript/shader errors.`,
  );
} finally {
  await browser.close();
}
