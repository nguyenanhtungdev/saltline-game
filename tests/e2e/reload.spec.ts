import { test, expect, type Page } from "@playwright/test";
async function step(page: Page, frames = 1) {
  await page.evaluate((frames) => {
    const c = (window as any).__SALTLINE__.context;
    for (let n = 0; n < frames; n++) {
      c.time.t += 0.01;
      c.input.update(0.01);
      c.weapon.update(0.01);
      c.fx.update(0.01);
      c.hud.update(0.01);
      c.input.endFrame();
    }
  }, frames);
}
async function advance(page: Page, progress: number) {
  await page.evaluate((progress) => {
    const c = (window as any).__SALTLINE__.context;
    for (
      let n = 0;
      n < 700 &&
      c.weapon.state === "reloading" &&
      c.weapon.reloadProgress < progress;
      n++
    ) {
      c.time.t += 0.01;
      c.input.update(0.01);
      c.weapon.update(0.01);
      c.fx.update(0.01);
      c.hud.update(0.01);
      c.input.endFrame();
    }
  }, progress);
}
async function capture(page: Page, name: string) {
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.hud.update(0.06);
    c.render.frame(0.016);
  });
  await page.screenshot({ path: `artifacts/reload-${name}.png` });
}

test("new weapons show hand contact, magazine extraction, chambering and per-shell loading", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?map=polar&q=low&debug=1&dynres=0&autostart=1&noaudio=1");
  await page.waitForFunction(
    () =>
      ["ready", "error"].includes(
        (window as any).__SALTLINE__?.stores.shell.getSnapshot().phase,
      ),
    null,
    { timeout: 180000 },
  );
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.stores.shell.getSnapshot().error,
    ),
  ).toBeNull();
  await page.evaluate(() => {
    const a = (window as any).__SALTLINE__;
    a.runtime.active.stop();
    a.context.input.exitLock();
    a.context.input.mode = "drag";
    a.context.player.update(0.025);
  });
  for (const [index, id] of ["vex45", "m12", "hmr7", "k9", "arc6"].entries()) {
    await page.keyboard.press(String(index + 2));
    await step(page, 45);
    const initial = await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      const root = c.weapon.root.getObjectByName(
        `viewmodel-${c.weapon.currentId}`,
      );
      return {
        ammo: c.weapon.ammo,
        hand: root.getObjectByName("support-hand").position.toArray(),
        right: root.getObjectByName("trigger-hand").position.toArray(),
      };
    });
    for (let n = 0; n < (id === "k9" ? 15 : 3); n++) {
      await page.mouse.down();
      await step(page, 1);
      await page.mouse.up();
      await step(page, id === "m12" ? 79 : 23);
    }
    const before = await page.evaluate(() => {
      const w = (window as any).__SALTLINE__.context.weapon;
      return { ammo: w.ammo, reserve: w.reserve };
    });
    await page.keyboard.press("r");
    await step(page, 1);
    expect(
      await page.evaluate(
        () => (window as any).__SALTLINE__.context.weapon.state,
      ),
    ).toBe("reloading");
    await advance(page, 0.32);
    const grasp = await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      const root = c.weapon.root.getObjectByName(
        `viewmodel-${c.weapon.currentId}`,
      );
      const hand = root.getObjectByName("support-hand");
      const magazine = root.getObjectByName("reload-magazine");
      root.updateMatrixWorld(true);
      return {
        hand: hand.position.toArray(),
        right: root.getObjectByName("trigger-hand").position.toArray(),
        roll: root.rotation.z,
        relative: magazine
          ? hand.matrixWorld
              .clone()
              .invert()
              .multiply(magazine.matrixWorld)
              .toArray()
          : null,
      };
    });
    expect(
      Math.hypot(
        ...grasp.hand.map((v: number, i: number) => v - initial.hand[i]),
      ),
    ).toBeGreaterThan(0.05);
    expect(grasp.right).toEqual(initial.right);
    expect(Math.abs(grasp.roll)).toBeGreaterThan(0.25);
    await capture(page, `${id}-extract`);
    await advance(page, 0.62);
    if (id !== "m12") {
      const relative = await page.evaluate(() => {
        const w = (window as any).__SALTLINE__.context.weapon;
        const root = w.root.getObjectByName(`viewmodel-${w.currentId}`);
        root.updateMatrixWorld(true);
        return root
          .getObjectByName("support-hand")
          .matrixWorld.clone()
          .invert()
          .multiply(root.getObjectByName("reload-magazine").matrixWorld)
          .toArray();
      });
      expect(
        Math.max(
          ...relative.map((v: number, i: number) =>
            Math.abs(v - grasp.relative[i]),
          ),
        ),
      ).toBeLessThan(1e-6);
      expect(
        await page.evaluate(
          () => (window as any).__SALTLINE__.context.weapon.ammo,
        ),
      ).toBe(before.ammo);
    } else {
      const ammo = await page.evaluate(
        () => (window as any).__SALTLINE__.context.weapon.ammo,
      );
      expect(ammo).toBeGreaterThan(before.ammo);
      expect(ammo).toBeLessThan(initial.ammo);
    }
    await capture(page, `${id}-insert`);
    await advance(page, 0.87);
    const moving = await page.evaluate(() => {
      const w = (window as any).__SALTLINE__.context.weapon;
      const root = w.root.getObjectByName(`viewmodel-${w.currentId}`);
      return (
        root.getObjectByName("pistol-slide") ||
        root.getObjectByName("charging-handle")
      ).position.z;
    });
    if (id === "k9" || id === "arc6") expect(moving).toBeGreaterThan(0.005);
    else expect(moving).toBe(0);
    await capture(page, `${id}-chamber`);
    await step(page, 100);
    const end = await page.evaluate(() => {
      const w = (window as any).__SALTLINE__.context.weapon;
      return {
        ammo: w.ammo,
        reserve: w.reserve,
        state: w.state,
        hand: w.root
          .getObjectByName(`viewmodel-${w.currentId}`)
          .getObjectByName("support-hand")
          .position.toArray(),
      };
    });
    expect(end.ammo).toBe(initial.ammo);
    expect(end.ammo + end.reserve).toBe(before.ammo + before.reserve);
    expect(end.state).toBe("idle");
    expect(end.hand).toEqual(initial.hand);
    // Check the other reload condition with actual R input, not a forced animation time.
    const empty = id !== "k9";
    await page.evaluate((empty) => {
      const c = (window as any).__SALTLINE__.context,
        w = c.weapon;
      w.syncNetworkAmmo({
        [w.currentId]: { ammo: empty ? 0 : w.magSize - 3, reserve: 150 },
      });
    }, empty);
    await page.keyboard.press("r");
    await step(page, 1);
    await advance(page, id === "m12" ? 0.96 : 0.87);
    const alternate = await page.evaluate(() => {
      const w = (window as any).__SALTLINE__.context.weapon,
        root = w.root.getObjectByName(`viewmodel-${w.currentId}`);
      return {
        bolt: (
          root.getObjectByName("pistol-slide") ||
          root.getObjectByName("charging-handle")
        ).position.z,
        morph:
          root.getObjectByName("support-glove").morphTargetInfluences.length,
      };
    });
    expect(alternate.morph).toBe(1);
    if (empty || id === "arc6") expect(alternate.bolt).toBeGreaterThan(0.005);
    else expect(alternate.bolt).toBe(0);
    await capture(page, `${id}-${empty ? "empty" : "partial"}-charge`);
    await step(page, 120);
  }
  await page.keyboard.press("1");
  await step(page, 45);
  for (const empty of [false, true]) {
    await page.evaluate((empty) => {
      const c = (window as any).__SALTLINE__.context;
      c.weapon.syncNetworkAmmo({
        pac9: { ammo: empty ? 0 : 27, reserve: 150 },
      });
    }, empty);
    await page.keyboard.press("r");
    await step(page, 1);
    await advance(page, 0.79);
    const legacy = await page.evaluate(() => {
      const w = (window as any).__SALTLINE__.context.weapon,
        root = w.root.getObjectByName("viewmodel-pac9");
      return {
        bolt: root.getObjectByName("charging-handle").position.z,
        morph:
          root.getObjectByName("support-glove").morphTargetInfluences.length,
      };
    });
    expect(legacy.morph).toBe(1);
    if (empty) expect(legacy.bolt).toBeGreaterThan(0.02);
    else expect(legacy.bolt).toBe(0);
    await capture(page, `pac9-${empty ? "empty" : "partial"}`);
    await step(page, 150);
    expect(
      await page.evaluate(
        () => (window as any).__SALTLINE__.context.weapon.ammo,
      ),
    ).toBe(30);
  }
  expect(errors).toEqual([]);
});
