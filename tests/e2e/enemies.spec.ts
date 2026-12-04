import { test, expect } from "@playwright/test";

test("human patrols navigate, shoot, respect cover, receive headshots and reset with the mission", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?map=polar&q=low&dynres=0&debug=1&autostart=1&noaudio=1");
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
  const population = await page.evaluate(() => {
    const a = (window as any).__SALTLINE__,
      c = a.context;
    a.runtime.active.stop();
    c.input.exitLock();
    c.input.mode = "drag";
    c.game.start({ skipIntro: true });
    c.player.update(0.025);
    c.hud.update(0.06);
    const soldiers = c.enemies.list.filter((e: any) => e.type === "soldier");
    (window as any).__entrySoldier = soldiers[0].pos.clone();
    return {
      soldiers: soldiers.length,
      roles: [...new Set(soldiers.map((e: any) => e.archetype))].sort(),
      all: c.enemies.aliveCount(),
      safe: soldiers.every((e: any) => e.pos.distanceTo(c.player.pos) >= 14),
      walkable: soldiers.every((e: any) =>
        c.physics.nav.isWalkable(e.pos.x, e.pos.z),
      ),
    };
  });
  expect(population).toEqual({
    soldiers: 24,
    roles: ["assault", "breacher", "heavy", "marksman", "scout"],
    all: 27,
    safe: true,
    walkable: true,
  });
  await expect(page.getByLabel("27 kẻ địch còn hoạt động")).toBeVisible();
  const patrol = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    const soldiers = c.enemies.list.filter((e: any) => e.type === "soldier");
    const positions = soldiers.map((e: any) => e.pos.clone());
    let shots = 0;
    c.events.on("enemy:fire", (e: any) => {
      if (e.type === "soldier") shots++;
    });
    c.player.invulnerable = true;
    for (let n = 0; n < 400; n++) c.enemies.update(0.025);
    return {
      moved: soldiers.filter(
        (e: any, i: number) => e.pos.distanceTo(positions[i]) > 0.5,
      ).length,
      shots,
      tokens: c.enemies.debug.ctx.tokens,
    };
  });
  expect(patrol.moved).toBeGreaterThan(16);
  expect(patrol.shots).toBeGreaterThan(0);
  expect(patrol.tokens).toBeLessThanOrEqual(3);

  const combat = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context,
      T = c.THREE;
    c.enemies.clear();
    c.player.reset(c.level.playerStart);
    c.player.update(0.025);
    c.player.invulnerable = false;
    const pos = (window as any).__entrySoldier;
    const enemy = c.enemies.spawn("soldier", pos, {
      state: "alert",
      target: c.player.pos,
      yaw: Math.atan2(c.player.pos.x - pos.x, c.player.pos.z - pos.z),
    });
    let fired = 0,
      reloadSeen = false;
    const off = c.events.on("enemy:fire", (e: any) => {
      if (e.enemy === enemy) fired++;
    });
    for (let n = 0; n < 1200; n++) {
      c.enemies.update(0.025);
      reloadSeen ||= enemy.combatPhase === "reload";
    }
    off();
    const damaged = c.player.health < 100;
    // The imported rig's Head bone begins at the neck; aim at the eye/head
    // volume rather than the old procedural rig's bone origin.
    const target = enemy.sensor.clone();
    // The patrol may finish its combat sample behind a prop. Test head damage
    // from a verified clear, walkable viewpoint; cover is exercised separately.
    let viewpoint = null;
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
      const p = enemy.pos
        .clone()
        .add(new T.Vector3(Math.sin(angle) * 3, 0, Math.cos(angle) * 3));
      p.y = c.physics.groundHeight(p.x, p.z, p.y + 0.6);
      if (
        c.physics.nav.isWalkable(p.x, p.z) &&
        c.physics.lineOfSight(p.clone().add(new T.Vector3(0, 1.6, 0)), target)
      ) {
        viewpoint = p;
        break;
      }
    }
    if (!viewpoint) throw Error("No clear headshot viewpoint");
    c.player.pos.copy(viewpoint);
    c.player.update(0.025);
    const headVisible = c.physics.lineOfSight(c.player.eye, target);
    const dir = target.clone().sub(c.player.eye).normalize();
    const hp = enemy.hp;
    const first = c.combat.playerShot(c.player.eye, dir, { damage: 30 });
    const headDamage = hp - enemy.hp;
    const last = c.combat.playerShot(c.player.eye, dir, { damage: 100 });
    const killed = !enemy.alive;
    c.hud.update(0.06);
    const stats = { ...c.combat.stats };
    for (let n = 0; n < 620; n++) c.enemies.update(0.025);
    return {
      fired,
      damaged,
      reloadSeen,
      part: first?.part,
      headDamage,
      headVisible,
      killed,
      stats,
      retired: !enemy.active,
      tokens: c.enemies.debug.ctx.tokens,
    };
  });
  expect(combat.fired).toBeGreaterThanOrEqual(12);
  expect(combat.damaged).toBe(true);
  expect(combat.reloadSeen).toBe(true);
  expect(combat.headVisible).toBe(true);
  expect(combat.part).toBe("weak");
  expect(combat.headDamage).toBe(66);
  expect(combat.killed).toBe(true);
  expect(combat.stats.kills).toBe(1);
  expect(combat.retired).toBe(true);
  expect(combat.tokens).toBe(0);
  await expect(page.locator(".kill-feed")).toContainText(
    "Đã hạ lính xung kích",
  );

  const cover = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context,
      T = c.THREE;
    c.enemies.clear();
    c.player.reset(c.level.playerStart);
    c.player.update(0.025);
    c.player.invulnerable = false;
    const pos = (window as any).__entrySoldier;
    const mid = pos.clone().add(c.player.pos).multiplyScalar(0.5);
    const box = c.physics.addBox(
      new T.Vector3(mid.x - 5, 0, mid.z - 1),
      new T.Vector3(mid.x + 5, 4, mid.z + 1),
      "concrete",
    );
    const enemy = c.enemies.spawn("soldier", pos, {
      state: "alert",
      target: c.player.pos,
      yaw: 0,
    });
    let fired = 0;
    const off = c.events.on("enemy:fire", () => fired++);
    // A solid wall must block sight and the underlying combat raycast.
    const visible = c.physics.lineOfSight(enemy.sensor, c.player.eye);
    const dir = c.player.eye.clone().sub(enemy.muzzle).normalize();
    const hit = c.combat.enemyShot(enemy.muzzle, dir, {
      damage: 20,
      range: 36,
    });
    const health = c.player.health;
    // Hold position for this isolated cover test.
    enemy.passive = true;
    for (let n = 0; n < 200; n++) c.enemies.update(0.025);
    off();
    c.physics.removeBox(box);
    return { visible, hit, health, fired };
  });
  expect(cover).toEqual({ visible: false, hit: false, health: 100, fired: 0 });

  const reinforcements = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.game.start({ skipIntro: true });
    c.player.update(0.025);
    const counts: number[] = [];
    let closeSpawns = 0;
    const off = c.events.on("enemy:spawn", (e: any) => {
      if (
        Math.hypot(
          e.enemy.pos.x - c.player.pos.x,
          e.enemy.pos.z - c.player.pos.z,
        ) < 18
      )
        closeSpawns++;
    });
    c.game.debugCut();
    for (let n = 0; n < 500; n++) {
      c.game.update(0.025);
      counts.push(c.enemies.aliveCount());
    }
    const atCap = c.enemies.aliveCount();
    const queued = c.game.run.queue.length;
    const victim = c.enemies.list.find(
      (e: any) => e.type === "soldier" && e.alive,
    );
    victim.damage(1000, victim.pos, null, "body");
    for (let n = 0; n < 160; n++) c.game.update(0.025);
    off();
    const afterReplacement = c.enemies.aliveCount();
    c.game.toTitle();
    const cleared = c.enemies.aliveCount();
    c.game.start({ skipIntro: true });
    c.hud.update(0.06);
    return {
      max: Math.max(...counts),
      atCap,
      queued,
      afterReplacement,
      closeSpawns,
      cleared,
      restarted: c.enemies.aliveCount(),
      soldiers: c.enemies.list.filter((e: any) => e.type === "soldier").length,
    };
  });
  expect(reinforcements.max).toBeLessThanOrEqual(32);
  expect(reinforcements.atCap).toBe(32);
  expect(reinforcements.queued).toBeGreaterThan(0);
  expect(reinforcements.afterReplacement).toBe(32);
  expect(reinforcements.closeSpawns).toBe(0);
  expect(reinforcements.cleared).toBe(0);
  expect(reinforcements.restarted).toBe(27);
  expect(reinforcements.soldiers).toBe(24);
  expect(errors).toEqual([]);
});
