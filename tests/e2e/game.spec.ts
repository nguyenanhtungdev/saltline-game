import { test, expect, type Page } from "@playwright/test";
import { playChapter } from "./helpers/campaign";
const debug = (page: Page, source: string) => page.evaluate(source);
async function ready(page: Page, id: string) {
  await page.waitForFunction(
    (id) => {
      const app = (window as any).__SALTLINE__;
      return (
        app?.stores.shell.getSnapshot().phase === "error" ||
        (app?.runtime.active?.context.definition.id === id &&
          app.stores.shell.getSnapshot().phase === "ready")
      );
    },
    id,
    { timeout: 180_000 },
  );
  expect(
    await debug(page, "window.__SALTLINE__.stores.shell.getSnapshot().error"),
  ).toBeNull();
  await debug(page, "window.__SALTLINE__.runtime.active.stop()");
}
async function pump(page: Page, frames = 80, systems = false) {
  await page.evaluate(
    ({ frames, systems }) => {
      const c = (window as any).__SALTLINE__.context;
      for (let n = 0; n < frames; n++) {
        c.time.t += 0.05;
        c.input.update(0.05);
        c.game.update(0.05);
        if (systems && c.game.state === "playing") {
          c.player.update(0.05);
          c.weapon.update(0.05);
        }
        c.hud.update(0.05);
        c.input.endFrame();
      }
    },
    { frames, systems },
  );
}
test("React shell, real gameplay input, three maps and session cleanup", async ({
  page,
}) => {
  test.setTimeout(420000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/?map=polar&q=low&dynres=0&debug=1");
  await ready(page, "polar");
  await expect(
    page.getByRole("button", { name: "Vào nhiệm vụ P3" }),
  ).toBeVisible();
  await expect(page.locator(".game-root > canvas")).toHaveCount(1);
  expect(
    await debug(page, "window.__SALTLINE__.context.ground.snow.particleCount"),
  ).toBeGreaterThan(5000);
  expect(
    await debug(page, "window.__SALTLINE__.context.level.zones.length"),
  ).toBe(7);
  // Cài đặt are real controlled React inputs, persisted across map sessions.
  await page.getByRole("button", { name: "Cài đặt", exact: true }).click();
  await page.getByRole("slider", { name: "Góc nhìn" }).focus();
  await page.keyboard.press("End");
  expect(await debug(page, "window.__SALTLINE__.context.player.baseFov")).toBe(
    95,
  );
  await page.getByRole("slider", { name: "Mật độ tuyết rơi" }).focus();
  await page.keyboard.press("Home");
  expect(
    await debug(
      page,
      "window.__SALTLINE__.stores.shell.getSnapshot().settings.snow",
    ),
  ).toBe(0);
  await page.getByRole("slider", { name: "Mật độ tuyết rơi" }).press("End");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Điều khiển", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Vào nhiệm vụ P3" }).click();
  await pump(page);
  expect(await debug(page, "window.__SALTLINE__.context.game.state")).toBe(
    "playing",
  );
  expect(await debug(page, "window.__SALTLINE__.context.audio.ctx.state")).toBe(
    "running",
  );
  await expect(page.locator("[data-game-hud]")).toHaveClass(/on/);
  const before = (await debug(
    page,
    "window.__SALTLINE__.context.player.pos.toArray()",
  )) as number[];
  await page.keyboard.down("w");
  await pump(page, 20, true);
  await page.keyboard.up("w");
  const after = (await debug(
    page,
    "window.__SALTLINE__.context.player.pos.toArray()",
  )) as number[];
  expect(
    Math.hypot(after[0] - before[0], after[2] - before[2]),
  ).toBeGreaterThan(0.5);
  const ammo = (await debug(
    page,
    "window.__SALTLINE__.context.weapon.ammo",
  )) as number;
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await pump(page, 5, true);
  await page.mouse.up();
  expect(
    await debug(page, "window.__SALTLINE__.context.weapon.ammo"),
  ).toBeLessThan(ammo);
  await page.keyboard.press("r");
  await pump(page, 70, true);
  expect(await debug(page, "window.__SALTLINE__.context.weapon.ammo")).toBe(
    ammo,
  );
  await debug(
    page,
    "window.__SALTLINE__.context.ground.update(.1);window.__SALTLINE__.context.render.frame(.016)",
  );
  await page.screenshot({ path: "artifacts/gameplay.png" });
  // Complete the authored chapter via real interaction input and mission timers.
  await playChapter(page);
  await pump(page, 85);
  await expect(page.getByRole("button", { name: "Chơi lại" })).toBeVisible();
  await page.getByRole("button", { name: "Chơi lại" }).click();
  await pump(page, 30);
  await debug(page, "window.__SALTLINE__.context.game.pause()");
  await expect(
    page.getByRole("button", { name: "Tiếp tục nhiệm vụ" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tiếp tục nhiệm vụ" }).click();
  expect(await debug(page, "window.__SALTLINE__.context.game.state")).toBe(
    "playing",
  );
  await debug(page, "window.__SALTLINE__.context.player.damage(200)");
  await pump(page, 35);
  await expect(
    page.getByRole("button", { name: "Thử lại nhiệm vụ" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Thử lại nhiệm vụ" }).click();
  await pump(page, 30);
  expect(await debug(page, "window.__SALTLINE__.context.player.health")).toBe(
    100,
  );
  await debug(page, "window.__SALTLINE__.context.game.toTitle()");
  const token = await page.evaluate(() => {
    (window as any).__navigationToken = Math.random();
    (window as any).__old = [];
    return (window as any).__navigationToken;
  });
  for (const [id, label, tag] of [
    ["berth4", "Cảng Saltline", "B4"],
    ["breakwater", "Đê Chắn Sóng", "B7"],
    ["polar", "Tiền Đồn Băng Giá", "P3"],
  ]) {
    await debug(page, "window.__old.push(window.__SALTLINE__.runtime.active)");
    await page
      .getByRole("button", { name: new RegExp(label + " .*" + tag) })
      .click();
    await ready(page, id);
    await expect(
      page.getByRole("button", { name: "Vào nhiệm vụ " + tag }),
    ).toBeVisible();
    expect(await debug(page, "window.__navigationToken")).toBe(token);
    expect(
      await debug(page, "window.__SALTLINE__.context.player.baseFov"),
    ).toBe(95);
    expect(
      await debug(
        page,
        "window.__old.at(-1).context.lifecycle.listenerResources",
      ),
    ).toBe(0);
    expect(
      await debug(page, "window.__old.at(-1).context.lifecycle.pendingTimers"),
    ).toBe(0);
    expect(
      await debug(page, "window.__old.at(-1).context.events.listenerCount"),
    ).toBe(0);
    expect(
      await debug(page, "window.__old.at(-1).context.audio.ctx.state"),
    ).toBe("closed");
    expect(
      await debug(page, "window.__old.at(-1).context.scene.children.length"),
    ).toBe(0);
    await expect(page.locator(".game-root > canvas")).toHaveCount(1);
    expect(
      await debug(page, "window.__SALTLINE__.context.level.objectives.length"),
    ).toBe(3);
    const anchors = await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      return Object.values(c.campaign.world.anchors).every(
        (p: any) =>
          c.physics.nav.isWalkable(p.x, p.z) &&
          c.physics.nav.findPath(c.level.playerStart.pos, p)?.length,
      );
    });
    expect(anchors).toBe(true);
    const patrol = await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      c.game.start({ skipIntro: true });
      const soldiers = c.enemies.list.filter(
        (enemy: any) => enemy.type === "soldier",
      );
      const count = soldiers.length;
      const safe = soldiers.every(
        (enemy: any) =>
          c.physics.nav.isWalkable(enemy.pos.x, enemy.pos.z) &&
          enemy.pos.distanceTo(c.level.playerStart.pos) >= 14,
      );
      c.game.toTitle();
      return { count, safe, cleared: c.enemies.aliveCount() };
    });
    expect(patrol).toEqual({
      count: id === "polar" ? 24 : id === "breakwater" ? 14 : 10,
      safe: true,
      cleared: 0,
    });
    if (id !== "polar") {
      await page.evaluate(() => {
        const c = (window as any).__SALTLINE__.context;
        c.input.requestLock = () => {};
        c.game.start({ skipIntro: true });
      });
      await playChapter(page);
      expect(await debug(page, "window.__SALTLINE__.context.game.state")).toBe(
        "complete",
      );
      await debug(page, "window.__SALTLINE__.context.game.toTitle()");
      expect(
        await debug(
          page,
          "window.__SALTLINE__.context.ground.rain.geometry.instanceCount",
        ),
      ).toBeGreaterThan(0);
      const detail = (await debug(
        page,
        "window.__SALTLINE__.context.props.build('container20').children.length",
      )) as number;
      expect(detail).toBeGreaterThan(5);
    }
  }
  await page.screenshot({ path: "artifacts/title.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "artifacts/mobile-menu.png" });
  expect(
    await page
      .locator(".menu-shell")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  await page.getByRole("button", { name: "Cài đặt", exact: true }).click();
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  expect(
    await panel.evaluate(
      (el) => el.getBoundingClientRect().right <= innerWidth,
    ),
  ).toBe(true);
  expect(await debug(page, "window.__SALTLINE__.runtime.errors")).toEqual([]);
  expect(errors).toEqual([]);
});
