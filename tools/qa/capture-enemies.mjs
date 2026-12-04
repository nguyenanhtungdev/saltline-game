/** Render actual NPCs in their map; pause the real simulation for a stable review image. */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const map = process.argv[2] || "polar";
const quality = process.argv[3] || "high";
const role = process.argv[4] || "";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(
    `http://127.0.0.1:5181/?map=${encodeURIComponent(map)}&q=${encodeURIComponent(quality)}&dynres=0&debug=1&autostart=1&noaudio=1`,
  );
  await page.waitForFunction(
    () =>
      ["ready", "error"].includes(
        window.__SALTLINE__?.stores.shell.getSnapshot().phase,
      ),
    null,
    { timeout: 180000 },
  );
  const result = await page.evaluate((role) => {
    const a = window.__SALTLINE__,
      c = a.context;
    if (a.stores.shell.getSnapshot().error)
      throw Error(a.stores.shell.getSnapshot().error);
    a.runtime.active.stop();
    c.input.exitLock();
    c.input.mode = "drag";
    c.game.start({ skipIntro: true });
    c.player.update(0.025);
    c.player.invulnerable = true;
    for (let n = 0; n < 400; n++) c.enemies.update(0.025);
    const T = c.THREE;
    const subjects = c.enemies.list.filter((e) => e.type === "soldier");
    let camera, soldier;
    // Prefer a patrol near the entrance with room for a clear full-body view.
    for (const subject of subjects.filter(
      (e) => !role || e.archetype === role,
    )) {
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
        const p = subject.pos
          .clone()
          .add(new T.Vector3(Math.sin(angle) * 4, 0, Math.cos(angle) * 4));
        p.y = c.physics.groundHeight(p.x, p.z, p.y + 0.6);
        if (
          c.physics.nav.isWalkable(p.x, p.z) &&
          c.physics.lineOfSight(
            p.clone().add(new T.Vector3(0, 1.6, 0)),
            subject.sensor,
          )
        ) {
          camera = p;
          soldier = subject;
          break;
        }
      }
      if (camera) break;
    }
    if (!camera) throw Error("No clear camera position");
    c.player.pos.copy(camera);
    c.player.yaw = Math.atan2(
      camera.x - soldier.pos.x,
      camera.z - soldier.pos.z,
    );
    c.player.pitch = 0.035;
    c.player.update(0.025);
    c.weapon.update(0.025);
    c.enemies.update(0.025);
    c.ground.update(0.01);
    c.hud.clearRadio();
    c.hud.message("", 0);
    c.hud.update(0.06);
    // Settle camera velocity/history after moving the review camera.
    for (let frame = 0; frame < 4; frame++) c.render.frame(0.016);
    return {
      count: subjects.length,
      role: soldier.archetype,
      roles: [...new Set(subjects.map((e) => e.archetype))],
      hostiles: c.enemies.aliveCount(),
      subject: soldier.pos.toArray(),
      camera: camera.toArray(),
      triangles: c.enemies.debug.tris.soldier,
    };
  }, role);
  await page.getByLabel(`${result.hostiles} active enemies`).waitFor();
  await mkdir("artifacts", { recursive: true });
  const path = `artifacts/enemies-${role ? role + "-" : ""}${map}-${quality}.png`;
  await page.screenshot({ path });
  if (errors.length) throw Error(errors.join("\n"));
  console.log({ map, quality, path, ...result, errors });
} finally {
  await browser.close();
}
