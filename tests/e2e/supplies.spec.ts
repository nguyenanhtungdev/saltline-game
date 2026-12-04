import { test, expect, type Page } from "@playwright/test";
import { pumpMission, completeMissionStage } from "./helpers/campaign";
async function ready(page: Page) {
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
    a.context.input.requestLock = () => {};
  });
}
async function openCache(page: Page) {
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context,
      s = c.supplies.stations[0];
    c.player.reset({
      pos: s.approach.clone(),
      yaw: Math.atan2(s.approach.x - s.pos.x, s.approach.z - s.pos.z),
    });
    c.player.enabled = true;
    c.player.invulnerable = true;
  });
  await pumpMission(page, 0.1, true);
  await page.keyboard.down("e");
  await pumpMission(page, 0.3);
  await expect(
    page.getByRole("dialog", { name: "Trạm tiếp tế 01" }),
  ).toHaveCount(0);
  await pumpMission(page, 0.5);
  await page.keyboard.up("e");
  await expect(
    page.getByRole("dialog", { name: "Trạm tiếp tế 01" }),
  ).toBeVisible();
}
test("four accessible supply caches on each chapter, reserve replenishment, cooldown and weapon selection", async ({
  page,
}) => {
  test.setTimeout(420000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?map=berth4&q=low&debug=1&noaudio=1&dynres=0&autostart=1");
  await ready(page);
  await completeMissionStage(page);
  const before = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.weapon.syncNetworkAmmo(
      Object.fromEntries(
        c.weapon.slots.map((s: any) => [
          s.id,
          { ammo: 3, reserve: s.id === "arc6" ? 140 : 1 },
        ]),
      ),
    );
    return {
      stage: c.campaign.state.index,
      cp: c.campaign.checkpoint.index,
      frag: c.equipment.state.frag,
    };
  });
  // E cannot open a cache from the mission target, or while the hands are busy.
  await page.keyboard.down("e");
  await pumpMission(page, 0.8);
  await page.keyboard.up("e");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context,
      s = c.supplies.stations[0];
    c.player.reset({
      pos: s.approach.clone(),
      yaw: Math.atan2(s.approach.x - s.pos.x, s.approach.z - s.pos.z),
    });
    c.player.enabled = true;
    c.player.invulnerable = true;
    c.weapon.equip("vex45");
  });
  await page.keyboard.down("e");
  await pumpMission(page, 0.8);
  await page.keyboard.up("e");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.weapon.update(0.4);
    c.weapon.equip("pac9");
    c.weapon.update(0.4);
    c.equipment.request("frag");
    for (let n = 0; n < 90; n++) c.equipment.update(1 / 60);
  });
  await page.keyboard.down("e");
  await pumpMission(page, 0.8);
  await page.keyboard.up("e");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.equipment.cancelHeld();
    for (let n = 0; n < 30; n++) c.equipment.update(1 / 60);
  });
  await openCache(page);
  const clock = await page.evaluate(
    () => (window as any).__SALTLINE__.context.game.run.time,
  );
  await pumpMission(page, 5);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.game.run.time,
    ),
  ).toBe(clock);
  await page.getByRole("button", { name: /Nhận \d+ viên đạn/ }).click();
  await expect(page.getByRole("status")).toContainText("Đã nhận");
  const resupply = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    return {
      slots: c.weapon.slots,
      stage: c.campaign.state.index,
      cp: c.campaign.checkpoint.index,
      frag: c.equipment.state.frag,
      remaining: c.supplies.stations[0].stock.remaining,
    };
  });
  expect(
    resupply.slots.every((s: any) => s.ammo === 3 && s.reserve >= s.maxReserve),
  ).toBe(true);
  expect(resupply.slots.find((s: any) => s.id === "arc6").reserve).toBe(140);
  expect(resupply.remaining).toBe(60);
  expect(resupply.stage).toBe(before.stage);
  expect(resupply.cp).toBe(before.cp);
  expect(resupply.frag).toBe(before.frag);
  await page.screenshot({ path: "artifacts/supplies-desktop.png" });
  await page.getByRole("button", { name: "Lấy súng M12" }).click();
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.weapon.update(0.4);
    c.hud.update(0.1);
  });
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.weapon.currentId,
    ),
  ).toBe("m12");
  expect(
    await page.evaluate(() => (window as any).__SALTLINE__.context.game.state),
  ).toBe("playing");
  await openCache(page);
  await expect(
    page.getByRole("button", { name: "Đang bổ sung đạn" }),
  ).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "artifacts/supplies-mobile.png" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const bounds = await page.getByRole("dialog").boundingBox();
  expect(bounds!.width).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(() => (window as any).__SALTLINE__.context.game.state),
  ).toBe("playing");
  await pumpMission(page, 61);
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.weapon.addAmmo(-20);
  });
  await openCache(page);
  await expect(
    page.getByRole("button", { name: "Nhận 20 viên đạn" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Nhận 20 viên đạn" }).click();
  await page.getByRole("button", { name: "Trở lại chiến đấu" }).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await pumpMission(page, 0.1, true);
  await page.screenshot({ path: "artifacts/supplies-world.png" });
  for (const map of ["berth4", "breakwater", "polar"]) {
    if (map !== "berth4") {
      await page.goto(
        `/?map=${map}&q=low&debug=1&noaudio=1&dynres=0&autostart=1`,
      );
      await ready(page);
    }
    const layout = await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      return {
        stations: c.supplies.stations.map((s: any) => ({
          id: s.id,
          path: !!c.physics.nav.findPath(c.level.playerStart.pos, s.approach)
            ?.length,
          collider: c.physics.boxes.some(
            (b: any) =>
              b.tag === "supply" && b.min.x < s.pos.x && b.max.x > s.pos.x,
          ),
        })),
        markers: c.tactical.snapshot().supplies.length,
        quests: Object.values(c.campaign.world.anchors).every(
          (p: any) =>
            !!c.physics.nav.findPath(c.level.playerStart.pos, p)?.length,
        ),
      };
    });
    expect(layout.stations).toHaveLength(4);
    expect(layout.markers).toBe(4);
    expect(layout.quests).toBe(true);
    expect(layout.stations.every((s: any) => s.path && s.collider)).toBe(true);
    if (map !== "berth4") {
      await openCache(page);
      await page.keyboard.press("Escape");
    }
  }
  expect(errors).toEqual([]);
});
