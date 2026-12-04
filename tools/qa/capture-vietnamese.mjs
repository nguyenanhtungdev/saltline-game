import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(
    "http://127.0.0.1:5181/?map=breakwater&q=low&dynres=0&debug=1&noaudio=1",
  );
  await page.waitForFunction(
    () => window.__SALTLINE__?.stores.shell.getSnapshot().phase === "ready",
    null,
    { timeout: 180000 },
  );
  await page.evaluate(() => {
    const app = window.__SALTLINE__,
      c = app.context;
    app.runtime.active.stop();
    for (let i = 0; i < 60; i++) {
      c.time.t += 0.05;
      c.game.update(0.05);
    }
    c.render.frame(0.05);
  });
  await mkdir("artifacts", { recursive: true });
  async function capture(name) {
    const result = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      overflow: document.body.scrollWidth > innerWidth,
      remainingEnglish:
        document.body.innerText.match(
          /\b(?:TACTICAL|LIVE|OBJECTIVE|HOSTILES|RELOADING|SWITCHING|Deploy|Settings|Controls|UPLINKS|NEUTRALIZED|FIELD OPERATOR)\b/g,
        ) || [],
    }));
    if (
      result.lang !== "vi" ||
      result.overflow ||
      result.remainingEnglish.length
    )
      throw Error(JSON.stringify({ name, ...result }));
    await page.screenshot({ path: `artifacts/vi-${name}.png` });
  }
  await capture("menu-desktop");
  await page.getByRole("button", { name: "Điều khiển", exact: true }).click();
  await capture("controls");
  await page.getByRole("button", { name: "Đóng cửa sổ" }).click();
  await page.getByRole("button", { name: "Cài đặt", exact: true }).click();
  await capture("settings");
  await page.getByRole("button", { name: "Đóng cửa sổ" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await capture("menu-mobile");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => {
    const c = window.__SALTLINE__.context;
    c.game.start({ skipIntro: true });
    c.player.update(0.05);
    c.weapon.update(0.05);
    c.hud.update(0.05);
    c.render.frame(0.05);
  });
  await capture("hud");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const c = window.__SALTLINE__.context;
    c.hud.update(0.05);
    c.render.frame(0.05);
  });
  await capture("hud-mobile");
  await page.evaluate(() => {
    const c = window.__SALTLINE__.context;
    c.player.damage(10000, c.player.pos.clone().addScalar(2));
    for (let i = 0; i < 30; i++) {
      c.player.update(0.05);
      c.game.update(0.05);
      c.hud.update(0.05);
    }
    c.render.frame(0.05);
  });
  await capture("death-mobile");
  if (errors.length) throw Error(errors.join("\n"));
  console.log({ screens: 7, errors });
} finally {
  await browser.close();
}
