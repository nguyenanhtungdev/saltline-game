import { test, expect } from "@playwright/test";

test("knife, frag, smoke, tactical map, refill and disposal operate in a real 3D session", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?map=polar&q=low&debug=1&dynres=0&noaudio=1");
  await page
    .getByRole("button", { name: "Vào nhiệm vụ P3" })
    .waitFor({ timeout: 180000 });
  await page.evaluate(() => {
    const app = (window as any).__SALTLINE__;
    app.runtime.active.stop();
    // Exercise real mouse/touch HUD controls in the supported unlocked fallback.
    // Pointer lock routes every mouse click to the canvas, including Playwright clicks.
    app.context.input.requestLock = () => {};
  });
  await page.getByRole("button", { name: "Vào nhiệm vụ P3" }).click();
  async function pump(n: number, render = false) {
    await page.evaluate(
      ({ n, render }) => {
        const G = (window as any).__SALTLINE__.context;
        for (let i = 0; i < n; i++) {
          const dt = 0.025;
          G.time.t += dt;
          G.input.update(dt);
          G.game.update(dt);
          if (G.game.state === "playing") {
            G.player.update(dt);
            G.equipment.update(dt);
            G.weapon.update(dt);
            G.enemies.update(dt);
          }
          G.hud.update(dt);
          G.fx.update(dt);
          G.input.endFrame();
        }
        if (render) G.render.frame(0.016);
      },
      { n, render },
    );
  }
  await pump(180);
  await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context;
    G.enemies.clear();
    G.player.reset({ pos: G.level.playerStart.pos.clone(), yaw: -0.45 });
    G.input.mode = "lock";
    G.player.enabled = true;
    G.input.setGameplay(true);
  });
  await pump(3, true);
  await expect(
    page.getByRole("region", { name: "Bản đồ chiến thuật" }),
  ).toBeVisible();
  const stats = await page.evaluate(
    () => (window as any).__SALTLINE__.context.worldDetails.stats,
  );
  expect(stats.props).toBeGreaterThan(8);
  expect(stats.panels).toBeGreaterThan(0);
  await page.keyboard.press("m");
  await pump(1);
  await expect(page.locator(".tactical-kit")).toHaveClass(/expanded/);
  await page.screenshot({ path: "artifacts/tactical-map-polar.png" });
  await page.keyboard.press("m");
  await pump(1);
  await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context;
    G.camera.updateMatrixWorld(true);
    const point = G.player.pos
      .clone()
      .add(
        new G.THREE.Vector3(
          -Math.sin(G.player.yaw),
          0,
          -Math.cos(G.player.yaw),
        ).multiplyScalar(1.5),
      );
    (window as any).__knifeTarget = G.enemies.spawn("soldier", point, {
      archetype: "assault",
      passive: true,
      yaw: G.player.yaw + Math.PI,
    });
  });
  const ammo = await page.evaluate(
    () => (window as any).__SALTLINE__.context.weapon.ammo,
  );
  await page.keyboard.down("f");
  await page.keyboard.down("Enter");
  await pump(10, true);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.busy,
    ),
  ).toBe(true);
  expect(
    await page.evaluate(() => (window as any).__SALTLINE__.context.weapon.ammo),
  ).toBe(ammo);
  expect(await page.evaluate(() => (window as any).__knifeTarget.hp)).toBe(25);
  await page.screenshot({ path: "artifacts/equipment-knife.png" });
  await page.keyboard.up("f");
  await page.keyboard.up("Enter");
  await pump(38);
  await page.keyboard.press("f");
  await pump(38);
  expect(await page.evaluate(() => (window as any).__knifeTarget.alive)).toBe(
    false,
  );
  await page.evaluate(() =>
    (window as any).__SALTLINE__.context.enemies.clear(),
  );
  await page.locator(".game-root > canvas").focus();
  await page.keyboard.down("Enter");
  await pump(2);
  await page.keyboard.up("Enter");
  await pump(2);
  const grenadeAmmo = await page.evaluate(
    () => (window as any).__SALTLINE__.context.weapon.ammo,
  );
  expect(grenadeAmmo).toBeLessThan(ammo);
  await page.keyboard.press("g");
  await pump(9, true);
  await page.screenshot({ path: "artifacts/equipment-frag.png" });
  await pump(220, true);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.state.phase,
    ),
  ).toBe("holding");
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.projectiles.length,
    ),
  ).toBe(0);
  await expect(page.getByText("SẴN SÀNG NÉM", { exact: true })).toBeVisible();
  await page.screenshot({ path: "artifacts/equipment-grenade-held.png" });
  await page.evaluate(() => (window as any).__SALTLINE__.context.game.pause());
  await pump(50);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.projectiles.length,
    ),
  ).toBe(0);
  await page.getByRole("button", { name: "Tiếp tục nhiệm vụ" }).click();
  await page.keyboard.press("r");
  await pump(2);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.state.frag,
    ),
  ).toBe(2);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.weapon.state,
    ),
  ).not.toBe("reloading");
  await pump(12);
  await page.keyboard.press("g");
  await pump(24);
  await page.evaluate(() => {
    (window as any).__SALTLINE__.context.input.mode = "drag";
  });
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await pump(40);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.projectiles.length,
    ),
  ).toBe(1);
  expect(
    await page.evaluate(() => (window as any).__SALTLINE__.context.weapon.ammo),
  ).toBe(grenadeAmmo);
  await page.mouse.up();
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.state.frag,
    ),
  ).toBe(1);
  await pump(90, true);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.projectiles.length,
    ),
  ).toBe(0);
  await page.keyboard.press("h");
  await pump(10, true);
  await page.getByRole("button", { name: "Ném bom đang cầm" }).click();
  await pump(12, true);
  await page.screenshot({ path: "artifacts/equipment-smoke-throw.png" });
  await pump(140, true);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.clouds.length,
    ),
  ).toBe(1);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.state.smoke,
    ),
  ).toBe(1);
  // Move beside the actual simulated smoke landing position for visual inspection and inside-volume obscuration.
  await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context,
      p = G.equipment.clouds[0].pos;
    G.player.pos.copy(p).add({ x: 0, y: 0, z: 7 });
    G.player.yaw = 0;
    G.player.pitch = 0;
  });
  await pump(3, true);
  await page.screenshot({ path: "artifacts/equipment-smoke-cloud.png" });
  await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context;
    G.player.pos.copy(G.equipment.clouds[0].pos);
    G.player.pos.y = 0;
  });
  await pump(3, true);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.state.obscured,
    ),
  ).toBeGreaterThan(0.8);
  await page.screenshot({ path: "artifacts/equipment-inside-smoke.png" });
  await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context;
    G.weapon.reset();
    G.hud.update(0.1);
  });
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.state.smoke,
    ),
  ).toBe(2);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.clouds.length,
    ),
  ).toBe(0);
  // Inspect the actual new service cluster, not a mockup or a rendered illustration.
  await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context,
      [x, z] = G.worldDetails.stations[0];
    G.player.reset({
      pos: new G.THREE.Vector3(x - 4, 0, z + 5),
      yaw: -Math.atan2(4, 5),
    });
    G.player.enabled = true;
    G.hud.clearRadio();
  });
  await pump(3, true);
  await pump(3, true);
  await pump(3, true);
  await page.screenshot({ path: "artifacts/polar-service-detail.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await pump(3, true);
  await pump(3, true);
  await pump(3, true);
  await expect(
    page.getByRole("button", { name: /BOM KHÓI \(H\)/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /BOM KHÓI \(H\)/ }).click();
  await pump(30, true);
  await expect(
    page.getByRole("button", { name: "Ném bom đang cầm" }),
  ).toBeVisible();
  await page.screenshot({ path: "artifacts/equipment-held-mobile.png" });
  await page.getByRole("button", { name: "Cất bom đang cầm" }).click();
  await pump(1);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.state.smoke,
    ),
  ).toBe(2);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.equipment.busy,
    ),
  ).toBe(false);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  expect(overflow).toBe(false);
  await page.screenshot({ path: "artifacts/equipment-mobile.png" });
  await page.evaluate(() =>
    (window as any).__SALTLINE__.runtime.active.dispose(),
  );
  expect(errors).toEqual([]);
});
