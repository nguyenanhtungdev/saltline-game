import { test, expect } from "@playwright/test";
import {
  pumpMission,
  moveMissionTarget,
  completeMissionStage,
  playChapter,
} from "./helpers/campaign";
async function ready(page: any) {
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
    const app = (window as any).__SALTLINE__;
    app.runtime.active.stop();
    app.context.input.requestLock = () => {};
  });
}
test("chapter objectives, physical quest props, radio journal, checkpoint recovery, uploads and saved progression", async ({
  page,
}) => {
  test.setTimeout(420000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?map=breakwater&q=low&debug=1&noaudio=1&dynres=0");
  await ready(page);
  await pumpMission(page, 3, true);
  await page.screenshot({ path: "artifacts/campaign-lobby.png" });
  await page
    .getByRole("button", { name: "Xem cốt truyện và kế hoạch nhiệm vụ" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Nhật ký nhiệm vụ" }),
  ).toBeVisible();
  await expect(page.locator(".journal-stages li")).toHaveCount(6);
  await page.screenshot({ path: "artifacts/campaign-journal.png" });
  await page.getByRole("button", { name: "Đóng cửa sổ" }).click();
  await page.getByRole("button", { name: "Vào nhiệm vụ B7" }).click();
  await pumpMission(page, 4);
  // Being at extraction early does not win, even if someone tries to take a shortcut.
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.player.pos.copy(c.level.extraction.pos);
  });
  await pumpMission(page, 0.2);
  expect(
    await page.evaluate(() => (window as any).__SALTLINE__.context.game.state),
  ).toBe("playing");
  await moveMissionTarget(page);
  await pumpMission(page, 0.2, true);
  await expect(
    page.getByText("Khóa van nhiên liệu", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "artifacts/campaign-terminal.png" });
  await completeMissionStage(page);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.campaign.checkpoint.index,
    ),
  ).toBe(1);
  // Death resumes this stage, not the first stage. Restored patrols keep away from the checkpoint.
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.player.invulnerable = false;
    c.player.damage(10000);
  });
  await pumpMission(page, 1.7);
  await page.getByRole("button", { name: "Tiếp tục từ chốt lưu" }).click();
  await pumpMission(page, 1.5);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.campaign.state.index,
    ),
  ).toBe(1);
  const restored = await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    return {
      player: c.player.pos.toArray(),
      enemies: c.enemies.list
        .filter((e: any) => e.alive && e.type !== "gull")
        .map((e: any) => ({
          id: e.id,
          type: e.type,
          pos: e.pos.toArray(),
          distance: e.pos.distanceTo(c.player.pos),
        })),
    };
  });
  expect(
    restored.enemies.every((e: any) => e.distance >= 13),
    JSON.stringify(restored),
  ).toBe(true);
  // Journal pauses gameplay and can be closed via Escape, preserving the current stage.
  await page.keyboard.press("j");
  await expect(
    page.getByRole("dialog", { name: "Nhật ký nhiệm vụ" }),
  ).toBeVisible();
  const clock = await page.evaluate(
    () => (window as any).__SALTLINE__.context.game.run.time,
  );
  await pumpMission(page, 2);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.game.run.time,
    ),
  ).toBe(clock);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Tiếp tục nhiệm vụ" }).click();
  await moveMissionTarget(page, "intel");
  await page.keyboard.down("e");
  await pumpMission(page, 1.6);
  await page.keyboard.up("e");
  expect(
    await page.evaluate(
      () =>
        (window as any).__SALTLINE__.stores.hud.getSnapshot().campaign
          .intelFound,
    ),
  ).toBe(true);
  await completeMissionStage(page);
  await completeMissionStage(page);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.campaign.current.kind,
    ),
  ).toBe("upload");
  await moveMissionTarget(page);
  await page.keyboard.down("e");
  await pumpMission(page, 1.8);
  await page.keyboard.up("e");
  await pumpMission(page, 4, true);
  await page.screenshot({ path: "artifacts/campaign-upload.png" });
  const elapsed = await page.evaluate(
    () => (window as any).__SALTLINE__.context.campaign.state.elapsed,
  );
  await page.evaluate(() => {
    const c = (window as any).__SALTLINE__.context;
    c.player.reset(c.level.playerStart);
  });
  await pumpMission(page, 5);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.campaign.state.elapsed,
    ),
  ).toBe(elapsed);
  await page.setViewportSize({ width: 390, height: 844 });
  await moveMissionTarget(page);
  await pumpMission(page, 0.2, true);
  await page.screenshot({ path: "artifacts/campaign-mobile.png" });
  expect(
    await page.locator(".campaign-journal-toggle").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth;
    }),
  ).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
  // A page reload offers the durable checkpoint and preserves collected evidence/disabled relays.
  await page.reload();
  await ready(page);
  await page.getByRole("button", { name: "Chơi tiếp chốt lưu" }).click();
  await pumpMission(page, 1.6);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.campaign.state.index,
    ),
  ).toBe(3);
  expect(
    await page.evaluate(
      () => (window as any).__SALTLINE__.context.game.run.cut,
    ),
  ).toBe(3);
  expect(
    await page.evaluate(
      () =>
        (window as any).__SALTLINE__.stores.hud.getSnapshot().campaign
          .intelFound,
    ),
  ).toBe(true);
  await completeMissionStage(page);
  await moveMissionTarget(page);
  await pumpMission(page, 4, true);
  await page.screenshot({ path: "artifacts/campaign-defense.png" });
  await completeMissionStage(page);
  await playChapter(page);
  await pumpMission(page, 3.5, true);
  await expect(
    page.getByRole("button", { name: /Sang chương 3/ }),
  ).toBeVisible();
  await page.screenshot({ path: "artifacts/campaign-complete.png" });
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("saltline.campaign.v1")!).completed
          .breakwater.intel,
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("saltline.campaign.v1")!).checkpoints
          .breakwater,
    ),
  ).toBeUndefined();
  await page.getByRole("button", { name: /Sang chương 3/ }).click();
  await ready(page);
  await expect(
    page.getByRole("button", { name: "Vào nhiệm vụ P3" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        (window as any).__SALTLINE__.stores.shell.getSnapshot().campaign
          .completedMaps,
    ),
  ).toContain("breakwater");
  expect(errors).toEqual([]);
});
