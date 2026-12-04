import { test, expect } from "@playwright/test";
test("real NPC shots produce body/head flinches, grounded death, weapon release and clean reuse", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?map=berth4&q=low&debug=1&autostart=1&dynres=0&noaudio=1");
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
    const app = (window as any).__SALTLINE__,
      G = app.context,
      T = G.THREE;
    app.runtime.active.stop();
    G.game.start({ skipIntro: true });
    G.enemies.clear();
    G.input.exitLock();
    G.input.mode = "lock";
    let center = null;
    for (let x = -30; x < 26 && !center; x += 3)
      for (let z = -22; z < 24 && !center; z += 3) {
        if (
          G.physics.nav.isWalkable(x, z) &&
          G.physics.nav.isWalkable(x, z + 5) &&
          !G.physics.boxes.some(
            (b: any) =>
              b.min.y < 2 &&
              b.max.y > 0.1 &&
              b.min.x < x + 1.5 &&
              b.max.x > x - 1.5 &&
              b.min.z < z + 5.5 &&
              b.max.z > z - 1.5,
          )
        )
          center = new T.Vector3(x, 0, z);
      }
    if (!center) throw Error("No clear impact review lane");
    G.player.reset({ pos: center.clone().add(new T.Vector3(0, 0, 5)), yaw: 0 });
    G.player.enabled = true;
    G.player.invulnerable = true;
    G.player.update(0.025);
    G.hud.clearRadio();
    const actor = G.enemies.spawn("soldier", center, {
      archetype: "assault",
      passive: true,
      yaw: 0,
    });
    (window as any).__impactActor = actor;
    G.hud.update(0.06);
    G.render.frame(0.016);
  });
  async function step(frames: number, render = false) {
    await page.evaluate(
      ({ frames, render }) => {
        const G = (window as any).__SALTLINE__.context;
        for (let n = 0; n < frames; n++) {
          G.time.t += 1 / 60;
          G.enemies.update(1 / 60);
          G.player.update(1 / 60);
          G.fx.update(1 / 60);
          G.hud.update(1 / 60);
        }
        if (render) for (let n = 0; n < 3; n++) G.render.frame(0.016);
      },
      { frames, render },
    );
  }
  async function shoot(part: string, damage: number) {
    return page.evaluate(
      ({ part, damage }) => {
        const G = (window as any).__SALTLINE__.context,
          a = (window as any).__impactActor;
        const point =
          part === "head"
            ? a.sensor.clone()
            : a.rig.bones.chest.getWorldPosition(new G.THREE.Vector3());
        const dir = point.sub(G.player.eye).normalize();
        return G.combat.playerShot(G.player.eye, dir, { damage })?.part;
      },
      { part, damage },
    );
  }
  expect(await shoot("body", 22)).toBe("body");
  await step(5, true);
  expect(
    await page.evaluate(() =>
      (window as any).__impactActor.animation.debug.reaction.chest.length(),
    ),
  ).toBeGreaterThan(0.005);
  await page.screenshot({ path: "artifacts/impact-game-flinch.png" });
  expect(await shoot("head", 14)).toBe("weak");
  await step(5);
  expect(
    await page.evaluate(() =>
      (window as any).__impactActor.animation.debug.reaction.head.length(),
    ),
  ).toBeGreaterThan(0.005);
  expect(await shoot("body", 100)).toBe("body");
  await step(27, true);
  expect(
    await page.evaluate(
      () => (window as any).__impactActor.animation.debug.ragdoll.nodes.size,
    ),
  ).toBe(22);
  await page.screenshot({ path: "artifacts/impact-game-falling.png" });
  await step(150, true);
  expect(
    await page.evaluate(() => {
      const G = (window as any).__SALTLINE__.context,
        a = (window as any).__impactActor;
      return (
        a.rig.bones.head.getWorldPosition(new G.THREE.Vector3()).y - a.pos.y
      );
    }),
  ).toBeLessThan(0.55);
  expect(
    await page.evaluate(
      () => (window as any).__impactActor.rig.weapon.parent.name,
    ),
  ).toBe("dropped-service-weapon");
  await page.screenshot({ path: "artifacts/impact-game-settled.png" });
  await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context,
      a = (window as any).__impactActor;
    G.enemies.clear();
    (window as any).__impactReused = G.enemies.spawn("soldier", a.pos.clone(), {
      archetype: "assault",
      passive: true,
      yaw: 0,
    });
  });
  await step(3);
  expect(
    await page.evaluate(() => {
      const a = (window as any).__impactReused;
      return (
        a.alive &&
        a.rig.weapon.parent === a.rig.rifle &&
        a.animation.debug.ragdoll.nodes.size === 0
      );
    }),
  ).toBe(true);
  await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context;
    G.player.invulnerable = false;
    G.player.damage(
      150,
      G.player.eye.clone().add(new G.THREE.Vector3(-5, 0, 0)),
    );
  });
  await step(80, true);
  const camera = await page.evaluate(() => {
    const G = (window as any).__SALTLINE__.context;
    return { eye: G.player.eye.y - G.player.pos.y, roll: G.camera.rotation.z };
  });
  expect(camera.eye).toBeLessThan(0.55);
  expect(Math.abs(camera.roll)).toBeGreaterThan(0.9);
  await page.evaluate(() =>
    (window as any).__SALTLINE__.context.game.start({ skipIntro: true }),
  );
  await step(3);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.player.impact.deathAge,
    ),
  ).toBe(0);
  expect(errors).toEqual([]);
});
