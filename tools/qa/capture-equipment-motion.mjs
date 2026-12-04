import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const label = process.argv[2] || "review";
const port = process.env.SALTLINE_CAPTURE_PORT || 5181;
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    `http://127.0.0.1:${port}/?map=berth4&q=low&debug=1&autostart=1&dynres=0&noaudio=1`,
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
    const a = window.__SALTLINE__,
      c = a.context;
    a.runtime.active.stop();
    c.enemies.clear();
    c.game.state = "playing";
    c.player.enabled = true;
    c.player.alive = true;
    c.input.requestLock = () => {};
    c.renderer.setClearColor(0x25313a, 1);
    c.renderer.toneMapping = c.THREE.ACESFilmicToneMapping;
    c.renderer.toneMappingExposure = 1;
    c.camera.updateMatrixWorld(true);
    c.viewCamera.matrixWorld.copy(c.camera.matrixWorld);
    c.viewCamera.matrixWorldInverse.copy(c.camera.matrixWorld).invert();
  });
  await mkdir("artifacts", { recursive: true });
  for (const kind of ["frag", "smoke"]) {
    const result = await page.evaluate((kind) => {
      const c = window.__SALTLINE__.context;
      c.equipment.reset();
      c.equipment.request(kind);
      const sheet = document.createElement("canvas");
      sheet.width = 1920;
      sheet.height = 688;
      const g = sheet.getContext("2d");
      g.fillStyle = "#111d26";
      g.fillRect(0, 0, sheet.width, sheet.height);
      const keys = [0.08, 0.2, 0.32, 0.44, 0, 0.1, 0.16, 0.28];
      let elapsed = 0;
      for (let i = 0; i < keys.length; i++) {
        if (i === 4) {
          c.equipment.throwHeld();
          elapsed = 0;
        }
        while (elapsed + 1e-7 < keys[i]) {
          const dt = Math.min(1 / 120, keys[i] - elapsed);
          c.time.t += dt;
          c.equipment.update(dt);
          elapsed += dt;
        }
        c.renderer.setRenderTarget(null);
        c.renderer.clear();
        c.renderer.render(c.scene, c.viewCamera);
        const x = (i % 4) * 480,
          y = Math.floor(i / 4) * 344;
        g.drawImage(c.dom.canvas, x, y + 24, 480, 320);
        g.fillStyle = "#dbe9e8";
        g.font = "15px monospace";
        g.fillText(
          `${kind} / ${i < 4 ? "PREPARE" : "THROW"} ${keys[i].toFixed(2)}s`,
          x + 12,
          y + 17,
        );
      }
      return sheet.toDataURL("image/png").split(",")[1];
    }, kind);
    await writeFile(
      `artifacts/equipment-${label}-${kind}.png`,
      Buffer.from(result, "base64"),
    );
  }
  console.log(JSON.stringify({ label, errors }));
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
