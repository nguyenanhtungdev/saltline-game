import { chromium } from "@playwright/test";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const report = {
  measuredAt: new Date().toISOString(),
  url: "http://127.0.0.1:5181",
  viewport: { width: 1280, height: 800 },
  method:
    "Linux PSS summed over the isolated Chrome process tree; baseline included in total; no forced GC",
  profiles: [],
};
const mib = (k) => +(k / 1024).toFixed(1);
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function memory(cdp) {
  const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
  // CDP omits Linux zygotes; include descendants so shared mappings are counted
  // proportionally once across the complete isolated browser process group.
  const known = new Map(processInfo.map((p) => [p.id, p]));
  for (const p of known.values()) {
    try {
      const children = await readFile(
        `/proc/${p.id}/task/${p.id}/children`,
        "utf8",
      );
      for (const id of children.trim().split(/\s+/).filter(Boolean).map(Number))
        if (!known.has(id)) known.set(id, { id, type: "zygote-or-child" });
    } catch {}
  }
  const rows = await Promise.all(
    [...known.values()].map(async (p) => {
      try {
        const s = await readFile(`/proc/${p.id}/smaps_rollup`, "utf8");
        const kb = (key) =>
          +(s.match(new RegExp(`^${key}:\\s+(\\d+)`, "m"))?.[1] || 0);
        return {
          pid: p.id,
          type: p.type,
          pss: kb("Pss"),
          rss: kb("Rss"),
          private: kb("Private_Clean") + kb("Private_Dirty"),
        };
      } catch {
        return null;
      }
    }),
  );
  const processes = rows.filter(Boolean),
    sum = (key) => processes.reduce((n, p) => n + p[key], 0);
  return {
    pssMiB: mib(sum("pss")),
    rssMiB: mib(sum("rss")),
    privateMiB: mib(sum("private")),
    processes: processes.map((p) => ({ ...p, pssMiB: mib(p.pss) })),
  };
}
async function profile(quality, withSwitch) {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    args: [
      "--no-sandbox",
      "--enable-webgl",
      "--enable-unsafe-swiftshader",
      "--enable-precise-memory-info",
    ],
  });
  const row = { quality, stages: [], errors: [], peakPssMiB: 0 };
  report.profiles.push(row);
  let timer,
    busy = false;
  try {
    const cdp = await browser.newBrowserCDPSession();
    row.browser = await cdp.send("Browser.getVersion");
    const page = await browser.newPage({
      viewport: report.viewport,
      deviceScaleFactor: 1,
    });
    const pageCdp = await page.context().newCDPSession(page);
    await pageCdp.send("Performance.enable");
    page.on("pageerror", (e) => row.errors.push(e.message));
    async function sample(name) {
      const samples = [];
      for (let i = 0; i < 3; i++) {
        samples.push(await memory(cdp));
        if (i < 2) await delay(1000);
      }
      const metrics = Object.fromEntries(
        (await pageCdp.send("Performance.getMetrics")).metrics.map((x) => [
          x.name,
          x.value,
        ]),
      );
      const game = await page.evaluate(() => {
        const a = window.__SALTLINE__,
          c = a?.context;
        if (!c) return null;
        const gl = c.renderer.getContext(),
          ext = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          map: c.definition.id,
          quality: c.quality.name,
          state: c.game.state,
          enemies: c.enemies.aliveCount(),
          size: c.renderer.getSize(new c.THREE.Vector2()).toArray(),
          gpu: ext
            ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
            : gl.getParameter(gl.RENDERER),
          textures: c.renderer.info.memory.textures,
          geometries: c.renderer.info.memory.geometries,
          fps: a.runtime.active.fps,
          disposedSessions: a.runtime.completed.length,
        };
      });
      const pss = samples.map((s) => s.pssMiB).sort((a, b) => a - b);
      const stage = {
        name,
        pssMiB: pss[1],
        rangePssMiB: [pss[0], pss[2]],
        jsUsedMiB: +((metrics.JSHeapUsedSize || 0) / 1048576).toFixed(1),
        jsAllocatedMiB: +((metrics.JSHeapTotalSize || 0) / 1048576).toFixed(1),
        game,
        processes: samples[1].processes,
      };
      row.stages.push(stage);
      console.log(JSON.stringify(stage));
    }
    await page.goto("about:blank");
    await delay(2000);
    await sample("blank-browser");
    timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const s = await memory(cdp);
        row.peakPssMiB = Math.max(row.peakPssMiB, s.pssMiB);
        if (s.pssMiB > 2800) {
          row.errors.push("Stopped at 2800 MiB PSS memory guard");
          await browser.close();
        }
      } catch {
      } finally {
        busy = false;
      }
    }, 750);
    async function ready(id) {
      await page.waitForFunction(
        (id) => {
          const a = window.__SALTLINE__;
          return (
            a?.stores.shell.getSnapshot().phase === "ready" &&
            a.context?.definition.id === id
          );
        },
        id,
        { timeout: 180000 },
      );
    }
    await page.goto(`${report.url}/?map=breakwater&q=${quality}&debug=1`);
    await ready("breakwater");
    await delay(10000);
    await sample("breakwater-menu");
    await page.evaluate(() =>
      window.__SALTLINE__.context.game.start({ skipIntro: true }),
    );
    await delay(20000);
    await sample("breakwater-playing");
    if (withSwitch) {
      await page.evaluate(() => window.__SALTLINE__.context.game.toTitle());
      await page
        .getByRole("button", { name: /Tiền Đồn Băng Giá .*P3/ })
        .click();
      await ready("polar");
      await page.evaluate(() =>
        window.__SALTLINE__.context.game.start({ skipIntro: true }),
      );
      await delay(20000);
      await sample("polar-playing-after-switch");
      await page.evaluate(() => window.__SALTLINE__.context.game.toTitle());
      await page.getByRole("button", { name: /Đê Chắn Sóng .*B7/ }).click();
      await ready("breakwater");
      await delay(15000);
      await sample("breakwater-menu-after-return");
    }
  } catch (e) {
    row.errors.push(e.message);
    console.log("Profile error", quality, e.message);
  } finally {
    clearInterval(timer);
    await browser.close();
  }
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    "artifacts/browser-memory.json",
    JSON.stringify(report, null, 2),
  );
}
await profile("low", true);
await profile("high", false);
console.log("Report: artifacts/browser-memory.json");
if (report.profiles.some((p) => p.errors.length)) process.exitCode = 1;
