import { test, expect, type Page } from "@playwright/test";
async function run(page: Page, expression: string) {
  return page.evaluate(expression);
}
async function pump(page: Page, frames = 12) {
  await page.evaluate((frames) => {
    const c = (window as any).__SALTLINE__.context;
    for (let n = 0; n < frames; n++) {
      c.time.t += 0.025;
      c.input.update(0.025);
      c.weapon.update(0.025);
      c.fx.update(0.025);
      c.hud.update(0.025);
      c.input.endFrame();
    }
  }, frames);
}

test("six weapons switch, fire, reload and preserve magazines", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?map=polar&q=low&debug=1&dynres=0&autostart=1");
  await page.waitForFunction(
    () => {
      const app = (window as any).__SALTLINE__;
      return (
        app?.stores.shell.getSnapshot().phase === "ready" ||
        app?.stores.shell.getSnapshot().phase === "error"
      );
    },
    null,
    { timeout: 180000 },
  );
  expect(
    await run(page, "window.__SALTLINE__.stores.shell.getSnapshot().error"),
  ).toBeNull();
  await run(
    page,
    "window.__SALTLINE__.runtime.active.stop();window.__SALTLINE__.context.input.exitLock();window.__SALTLINE__.context.audio.resume()",
  );
  // Programmatic aim/movement input is held still; real keyboard events select slots.
  await run(page, "window.__SALTLINE__.context.input.mode='drag'");
  expect(
    await run(page, "window.__SALTLINE__.context.weapon.slots.length"),
  ).toBe(6);
  await pump(page);
  await expect(
    page.getByRole("navigation", { name: "Kho súng" }).getByRole("button"),
  ).toHaveCount(6);
  const ids = ["pac9", "vex45", "m12", "hmr7", "k9", "arc6"];
  for (let i = 0; i < ids.length; i++) {
    await page.keyboard.press(String(i + 1));
    await pump(page, 18);
    expect(
      await run(page, "window.__SALTLINE__.context.weapon.currentId"),
    ).toBe(ids[i]);
    const ammo = (await run(
      page,
      "window.__SALTLINE__.context.weapon.ammo",
    )) as number;
    await page.mouse.move(640, 400);
    await page.mouse.down();
    await pump(page, 1);
    expect(await run(page, "window.__SALTLINE__.context.weapon.ammo")).toBe(
      ammo - 1,
    );
    await run(
      page,
      "window.__SALTLINE__.context.ground.update(.025);window.__SALTLINE__.context.player.update(.025);window.__SALTLINE__.context.hud.update(.06);window.__SALTLINE__.context.render.frame(.016)",
    );
    await page.screenshot({ path: `artifacts/weapon-${ids[i]}.png` });
    await pump(page, 15);
    await page.mouse.up();
    await pump(page, 1);
    const after = (await run(
      page,
      "window.__SALTLINE__.context.weapon.ammo",
    )) as number;
    if (["m12", "hmr7", "k9"].includes(ids[i])) expect(after).toBe(ammo - 1);
    else expect(after).toBeLessThan(ammo - 1);
    await page.keyboard.press("r");
    await pump(page, 130);
    expect(await run(page, "window.__SALTLINE__.context.weapon.ammo")).toBe(
      ammo,
    );
  }
  // Optics must align with the camera and change the real player FOV.
  await page.keyboard.press("4");
  await pump(page, 18);
  await page.mouse.down({ button: "right" });
  await pump(page, 30);
  await run(
    page,
    "for(let n=0;n<30;n++)window.__SALTLINE__.context.player.update(.025);window.__SALTLINE__.context.render.frame(.016)",
  );
  expect(
    await run(page, "window.__SALTLINE__.context.camera.fov"),
  ).toBeLessThan(36);
  expect(
    await run(page, "window.__SALTLINE__.context.weapon.ads"),
  ).toBeGreaterThan(0.98);
  const optic = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    const reticle = c.weapon.root
      .getObjectByName("model-hmr7")
      .getObjectByName("optic-reticle");
    const p = reticle
      .getWorldPosition(reticle.position.clone())
      .project(c.viewCamera);
    const muzzle = c.weapon.muzzleWorld();
    return { x: p.x, y: p.y, muzzle: muzzle.toArray() };
  });
  // Scaling the model must keep the optical axis centred and the muzzle finite.
  expect(Math.hypot(optic.x, optic.y)).toBeLessThan(0.006);
  expect(optic.muzzle.every(Number.isFinite)).toBe(true);
  await page.screenshot({ path: "artifacts/weapon-hmr7-ads.png" });
  await page.mouse.up({ button: "right" });
  await pump(page, 30);
  // Switching during reload must cancel it, while keeping the magazine state.
  await page.keyboard.press("2");
  await pump(page, 18);
  await page.mouse.down();
  await pump(page, 2);
  await page.mouse.up();
  await pump(page, 1);
  const before = await run(page, "window.__SALTLINE__.context.weapon.ammo");
  await page.keyboard.press("r");
  await pump(page, 4);
  await page.keyboard.press("5");
  await pump(page, 18);
  await page.keyboard.press("2");
  await pump(page, 18);
  expect(await run(page, "window.__SALTLINE__.context.weapon.ammo")).toBe(
    before,
  );
  await page.mouse.wheel(0, 120);
  await pump(page, 18);
  expect(await run(page, "window.__SALTLINE__.context.weapon.currentId")).toBe(
    "m12",
  );
  await page.keyboard.press("q");
  await pump(page, 18);
  expect(await run(page, "window.__SALTLINE__.context.weapon.currentId")).toBe(
    "vex45",
  );
  // Standard gamepad shoulder buttons select the previous/next slot.
  await run(
    page,
    `window.__nativePads=navigator.getGamepads;window.__testPad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__testPad]});window.__testPad.buttons[5].pressed=true`,
  );
  await pump(page, 18);
  expect(await run(page, "window.__SALTLINE__.context.weapon.currentId")).toBe(
    "m12",
  );
  await run(page, "window.__testPad.buttons[5].pressed=false");
  await pump(page, 1);
  await run(page, "window.__testPad.buttons[4].pressed=true");
  await pump(page, 18);
  expect(await run(page, "window.__SALTLINE__.context.weapon.currentId")).toBe(
    "vex45",
  );
  await run(
    page,
    `window.__testPad.buttons[4].pressed=false;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:window.__nativePads})`,
  );
  await pump(page, 1);
  await page.keyboard.press("q");
  await pump(page, 18);
  expect(await run(page, "window.__SALTLINE__.context.weapon.currentId")).toBe(
    "pac9",
  );
  // Touch/pointer users can select the same slots directly from the HUD.
  await page.getByRole("button", { name: /Trang bị ARC-6/ }).click();
  await pump(page, 18);
  expect(await run(page, "window.__SALTLINE__.context.weapon.currentId")).toBe(
    "arc6",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await pump(page, 30);
  await run(
    page,
    "for(let n=0;n<25;n++)window.__SALTLINE__.context.player.update(.025);window.__SALTLINE__.context.render.resize();window.__SALTLINE__.context.hud.update(.06);window.__SALTLINE__.context.render.frame(.016)",
  );
  await page.screenshot({ path: "artifacts/armory-mobile.png" });
  await expect(
    page.getByRole("button", { name: /Trang bị ARC-6/ }),
  ).toBeInViewport();
  expect(
    await page
      .locator(".game-root")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  expect(errors).toEqual([]);
});
