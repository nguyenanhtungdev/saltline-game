import { expect, type Page } from "@playwright/test";
export async function pumpMission(page: Page, seconds: number, render = false) {
  await page.evaluate(
    ({ seconds, render }) => {
      const c = (window as any).__SALTLINE__.context;
      for (let remaining = seconds; remaining > 1e-8;) {
        const dt = Math.min(0.05, remaining);
        remaining -= dt;
        c.time.t += dt;
        c.input.update(dt);
        c.game.update(dt);
        c.hud.update(dt);
        c.input.endFrame();
      }
      if (render) {
        c.ground.update(0.05);
        c.weapon.update(0.05);
        c.render.frame(0.016);
      }
    },
    { seconds, render },
  );
}
export async function moveMissionTarget(page: Page, id?: string) {
  await page.evaluate((id) => {
    const c = (window as any).__SALTLINE__.context,
      stage = c.campaign.current;
    const target = id?.startsWith("relay_")
      ? c.game.run.relays.find((r: any) => r.id === id).o.pos
      : id
        ? c.campaign.world.anchors[id]
        : stage.kind === "extract"
          ? c.level.extraction.pos
          : c.campaign.world.anchors[stage.id];
    const pos = target.clone();
    if (stage.kind !== "extract" || id) {
      const choices = [
        [0, 1.25],
        [1.25, 0],
        [0, -1.25],
        [-1.25, 0],
        [0.7, 0.7],
      ];
      const offset = choices.find(([x, z]) =>
        c.physics.nav.isWalkable(target.x + x, target.z + z),
      ) || [0, 0.65];
      pos.x += offset[0];
      pos.z += offset[1];
    }
    c.player.reset({
      pos,
      yaw: Math.atan2(pos.x - target.x, pos.z - target.z),
    });
    c.player.enabled = true;
    c.player.invulnerable = true;
    c.hud.update(0.1);
  }, id);
  await pumpMission(page, 0.1);
}
export async function completeMissionStage(page: Page) {
  const stage = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    return { ...c.campaign.current, index: c.campaign.state.index };
  });
  if (stage.kind === "relays") {
    for (const id of ["relay_a", "relay_b", "relay_c"]) {
      await moveMissionTarget(page, id);
      await page.keyboard.down("e");
      await pumpMission(page, 2.6);
      await page.keyboard.up("e");
    }
    await pumpMission(page, 0.15);
  } else {
    await moveMissionTarget(page);
    if (stage.kind === "interact" || stage.kind === "upload") {
      await page.keyboard.down("e");
      await pumpMission(
        page,
        stage.kind === "upload" ? 1.8 : stage.seconds + 0.15,
      );
      await page.keyboard.up("e");
    }
    if (stage.kind === "upload" || stage.kind === "defend")
      await pumpMission(page, stage.seconds + 0.15);
    else await pumpMission(page, 0.15);
  }
  if (stage.kind !== "extract") {
    expect(
      await page.evaluate(
        () => (window as any).__SALTLINE__.context.campaign.state.index,
      ),
    ).toBe(stage.index + 1);
  }
}
export async function playChapter(page: Page) {
  for (let n = 0; n < 8; n++) {
    const mode = await page.evaluate(
      () => (window as any).__SALTLINE__.context.game.state,
    );
    if (mode !== "playing") break;
    await completeMissionStage(page);
  }
}
