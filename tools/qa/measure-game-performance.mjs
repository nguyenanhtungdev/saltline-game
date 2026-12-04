import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const label = process.argv[2] || "sample";
const url =
  process.argv[3] ||
  "http://127.0.0.1:5187/?map=polar&q=low&debug=1&autostart=1&noaudio=1&dynres=0";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  await page.goto(url);
  await page.waitForFunction(
    () =>
      ["ready", "error"].includes(
        window.__SALTLINE__?.stores.shell.getSnapshot().phase,
      ),
    null,
    { timeout: 180000 },
  );
  const setup = await page.evaluate(() => {
    const app = window.__SALTLINE__,
      c = app.context;
    if (app.stores.shell.getSnapshot().error)
      throw Error(app.stores.shell.getSnapshot().error);
    app.runtime.active.stop();
    c.player.invulnerable = true;
    c.input.requestLock = () => {};
    const gl = c.renderer.getContext(),
      ext = gl.getExtension("WEBGL_debug_renderer_info");
    window.__perfRender = c.render.frame.bind(c.render);
    c.render.frame = () => {};
    window.__perfCount = 0;
    app.stores.hud.subscribe(() => window.__perfCount++);
    return {
      gpu: ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER),
      map: c.definition.id,
      quality: c.quality.name,
      obstacles: c.tactical.snapshot().obstacles.length,
      enemies: c.enemies.aliveCount(),
    };
  });
  const phases = [];
  for (const phase of ["idle", "near-supply"]) {
    await page.evaluate((phase) => {
      const c = window.__SALTLINE__.context;
      if (phase === "near-supply") {
        const s = c.supplies.stations[0];
        c.player.reset({
          pos: s.approach.clone(),
          yaw: Math.atan2(s.approach.x - s.pos.x, s.approach.z - s.pos.z),
        });
        c.player.enabled = true;
        c.player.invulnerable = true;
      }
    }, phase);
    const before = Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
        m.name,
        m.value,
      ]),
    );
    const result = await page.evaluate(async () => {
      const app = window.__SALTLINE__,
        c = app.context;
      const systems = [
          "game",
          "player",
          "weapon",
          "enemies",
          "equipment",
          "hud",
        ],
        costs = {};
      const originals = {};
      for (const name of systems) {
        const system = c[name],
          original = system.update.bind(system);
        originals[name] = original;
        costs[name] = 0;
        system.update = (...args) => {
          const t = performance.now();
          const result = original(...args);
          costs[name] += performance.now() - t;
          return result;
        };
      }
      const count = window.__perfCount;
      for (let n = 0; n < 180; n++) {
        app.runtime.active.advance(1000 / 60);
        await new Promise(requestAnimationFrame);
      }
      for (const name of systems) c[name].update = originals[name];
      return {
        frames: 180,
        notifications: window.__perfCount - count,
        cpuMs: costs,
        prompt: app.stores.hud.getSnapshot().prompt,
      };
    });
    const after = Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
        m.name,
        m.value,
      ]),
    );
    phases.push({
      phase,
      ...result,
      scriptMs: (after.ScriptDuration - before.ScriptDuration) * 1000,
      taskMs: (after.TaskDuration - before.TaskDuration) * 1000,
      layoutMs: (after.LayoutDuration - before.LayoutDuration) * 1000,
      heapMiB: after.JSHeapUsedSize / 1048576,
      nodes: after.Nodes,
    });
  }
  const render = await page.evaluate(() => {
    const c = window.__SALTLINE__.context;
    window.__perfRender(1 / 60);
    return c.render.stats();
  });
  await mkdir("artifacts", { recursive: true });
  await page.screenshot({ path: `artifacts/perf-${label}.png` });
  const result = {
    label,
    url,
    method:
      "Same seeded solo session, 180 fixed simulation frames per phase with RAF yields for React. 3D drawing suppressed during CPU/HUD samples; NOT an FPS benchmark. Software WebGL is not representative of a physical GPU.",
    setup,
    phases,
    render,
    errors,
  };
  await writeFile(
    `artifacts/perf-${label}.json`,
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
