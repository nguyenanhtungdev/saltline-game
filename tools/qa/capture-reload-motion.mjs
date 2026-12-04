import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const label = process.argv[2] || "review";
const movie = process.argv.includes("--movie");
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    "http://127.0.0.1:5187/?map=berth4&q=low&debug=1&autostart=1&dynres=0&noaudio=1",
  );
  await page.waitForFunction(
    () =>
      ["ready", "error"].includes(
        window.__SALTLINE__?.stores.shell.getSnapshot().phase,
      ),
    null,
    { timeout: 180000 },
  );
  await page.evaluate(() => {
    const app = window.__SALTLINE__,
      c = app.context;
    if (app.stores.shell.getSnapshot().error)
      throw Error(app.stores.shell.getSnapshot().error);
    app.runtime.active.stop();
    c.input.requestLock = () => {};
    c.renderer.setClearColor(0x25313a, 1);
    c.renderer.toneMapping = c.THREE.ACESFilmicToneMapping;
    c.renderer.toneMappingExposure = 1;
    c.scene.environmentIntensity *= 1.35;
    c.camera.updateMatrixWorld(true);
    c.viewCamera.matrixWorld.copy(c.camera.matrixWorld);
    c.viewCamera.matrixWorldInverse.copy(c.camera.matrixWorld).invert();
  });
  await mkdir(`artifacts/reload-${label}-frames`, { recursive: true });
  const reports = [];
  let frameNumber = 0;
  for (const id of ["pac9", "vex45", "m12", "hmr7", "k9", "arc6"])
    for (const empty of [false, true]) {
      const result = await page.evaluate(
        ({ id, empty, movie }) => {
          const c = window.__SALTLINE__.context,
            w = c.weapon;
          w.reset();
          w.setVisible(true);
          w.equip(id);
          w.update(0.4);
          w.syncNetworkAmmo({
            [id]: { ammo: empty ? 0 : w.magSize - 3, reserve: 150 },
          });
          w.reloadNow();
          const duration =
            id === "pac9"
              ? empty
                ? 2.72
                : 2.1
              : id === "m12"
                ? c.weapon.definition.reloadOpen +
                  (empty ? w.magSize : 3) * c.weapon.definition.shellTime +
                  c.weapon.definition.reloadClose
                : c.weapon.definition.reload;
          const sheet = document.createElement("canvas");
          sheet.width = 1440;
          sheet.height = 688;
          const g = sheet.getContext("2d");
          g.fillStyle = "#111d26";
          g.fillRect(0, 0, 1440, 688);
          const keys = [0.14, 0.33, 0.5, 0.71, 0.88, 0.98],
            frames = [];
          let key = 0,
            elapsed = 0;
          const step = movie && empty ? 1 / 24 : 1 / 60;
          const stats = [];
          while (elapsed < duration + 0.22) {
            c.time.t += step;
            w.update(step);
            elapsed += step;
            const capture =
              key < keys.length && elapsed >= keys[key] * duration;
            if (capture || (movie && empty)) {
              c.renderer.shadowMap.needsUpdate = false;
              c.renderer.setRenderTarget(null);
              c.renderer.clear();
              c.renderer.render(c.scene, c.viewCamera);
              if (movie && empty)
                frames.push(c.dom.canvas.toDataURL("image/png").split(",")[1]);
              if (capture) {
                const x = (key % 3) * 480,
                  y = Math.floor(key / 3) * 344;
                g.drawImage(c.dom.canvas, x, y + 24, 480, 320);
                g.fillStyle = "#dbe9e8";
                g.font = "15px monospace";
                g.fillText(
                  `${id.toUpperCase()} / ${empty ? "EMPTY" : "PARTIAL"} / ${Math.round(keys[key] * 100)}%`,
                  x + 12,
                  y + 17,
                );
                const model = w.root.getObjectByName(`viewmodel-${id}`);
                stats.push({
                  progress: w.reloadProgress,
                  hand: model
                    ?.getObjectByName("support-hand")
                    ?.position.toArray(),
                  weapon: model?.rotation.toArray(),
                });
                key++;
              }
            }
          }
          return {
            duration,
            stats,
            sheet: sheet.toDataURL("image/png").split(",")[1],
            frames,
          };
        },
        { id, empty, movie },
      );
      await writeFile(
        `artifacts/reload-${label}-${id}-${empty ? "empty" : "partial"}.png`,
        Buffer.from(result.sheet, "base64"),
      );
      for (const frame of result.frames)
        await writeFile(
          `artifacts/reload-${label}-frames/${String(frameNumber++).padStart(5, "0")}.png`,
          Buffer.from(frame, "base64"),
        );
      reports.push({
        id,
        empty,
        duration: result.duration,
        stats: result.stats,
      });
    }
  await writeFile(
    `artifacts/reload-${label}.json`,
    JSON.stringify({ label, errors, frames: frameNumber, reports }, null, 2),
  );
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    `Reviewed 6 weapons, partial and empty reloads; ${frameNumber} movie frames; no page errors.`,
  );
} finally {
  await browser.close();
}
