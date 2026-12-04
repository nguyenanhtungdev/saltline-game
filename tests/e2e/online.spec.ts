import { test, expect } from "@playwright/test";
import WebSocket from "ws";
import { mkdir } from "node:fs/promises";
import { createMultiplayerServer } from "../../server/index.js";
let backend: any;
const backendPort = Number(process.env.SALTLINE_SERVER_PORT || 5182);
test.beforeAll(async () => {
  backend = createMultiplayerServer({ database: ":memory:" });
  await new Promise<void>((resolve) =>
    backend.server.listen(backendPort, "127.0.0.1", resolve),
  );
});
test.afterAll(async () => {
  await backend?.close();
});

test("guest profile persists, real 10-client matchmaking starts 5v5, network combat/respawn/results work", async ({
  page,
  request,
}) => {
  test.setTimeout(480000);
  await page.setViewportSize({ width: 1100, height: 760 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const sockets: WebSocket[] = [];
  await mkdir("artifacts", { recursive: true });
  try {
    await page.goto("/?map=berth4&q=low&dynres=0&debug=1&noaudio=1");
    await page
      .getByRole("button", { name: "Ghép trận / 5v5" })
      .waitFor({ timeout: 180000 });
    // Profile UI is independent of the cinematic render loop; freeze that background for QA.
    await page.evaluate(() =>
      (window as any).__SALTLINE__.runtime.active.stop(),
    );
    await page.getByRole("button", { name: /HỒ SƠ NGƯỜI CHƠI/ }).click();
    const profile = page.getByRole("dialog", { name: "Hồ sơ người chơi" });
    await expect(profile.getByLabel("Tên hiển thị")).not.toHaveValue("");
    await profile.getByLabel("Tên hiển thị").fill("QA Vanguard");
    await profile
      .getByRole("button", { name: "Chim ưng", exact: true })
      .click();
    await profile.getByRole("button", { name: "Lưu hồ sơ" }).click();
    await expect(
      profile.getByRole("button", { name: "Đã lưu hồ sơ" }),
    ).toBeVisible();
    const id = await page.evaluate(
      () => (window as any).__SALTLINE__.network.state.profile.id,
    );
    await page.screenshot({ path: "artifacts/online-profile.png" });
    await profile.getByRole("button", { name: "Đóng cửa sổ" }).click();
    await page.reload();
    await page.waitForFunction(() => (window as any).__SALTLINE__?.network);
    await page.evaluate(() =>
      (window as any).__SALTLINE__.network.open("profile"),
    );
    await expect(page.getByLabel("Tên hiển thị")).toHaveValue("QA Vanguard");
    expect(
      await page.evaluate(
        () => (window as any).__SALTLINE__.network.state.profile.id,
      ),
    ).toBe(id);
    await page
      .getByRole("button", { name: "Chơi trực tuyến", exact: true })
      .click();
    await page.getByRole("button", { name: "Tìm trận 5v5" }).click();
    await expect(
      page.getByLabel("1 trên 10 người trong hàng chờ"),
    ).toBeVisible();
    expect(backend.matcher.rooms.size).toBe(0);
    await page.screenshot({ path: "artifacts/online-queue.png" });
    await page.getByRole("button", { name: "Hủy tìm trận" }).click();
    await expect(
      page.getByRole("button", { name: "Tìm trận 5v5" }),
    ).toBeVisible();
    expect(backend.matcher.queue.length).toBe(0);
    await page.getByRole("button", { name: "Tìm trận 5v5" }).click();
    await expect(
      page.getByLabel("1 trên 10 người trong hàng chờ"),
    ).toBeVisible();
    console.log("Online QA: profile persistence and queue cancellation passed");
    // Nine independent protocol clients are test fixtures, never bots in the product.
    for (let n = 0; n < 9; n++) {
      const response = await request.post("/api/profiles", {
        data: { name: `Protocol ${n + 1}`, avatar: "wolf" },
      });
      expect(response.status()).toBe(201);
      const { token } = await response.json();
      const socket = new WebSocket(`ws://127.0.0.1:${backendPort}/socket`);
      sockets.push(socket);
      await new Promise<void>((resolve) => socket.once("open", resolve));
      await new Promise<void>((resolve) => {
        socket.on("message", (data) => {
          const message = JSON.parse(data.toString());
          if (message.type === "welcome") {
            (socket as any).__id = message.profile.id;
            socket.send(JSON.stringify({ type: "queue:join" }));
            resolve();
          }
          if (
            message.type === "match" &&
            message.match.phase === "loading" &&
            !(socket as any).__ready
          ) {
            (socket as any).__ready = true;
            socket.send(JSON.stringify({ type: "match:ready" }));
          }
        });
        socket.send(JSON.stringify({ type: "authenticate", token }));
      });
    }
    await page.waitForFunction(
      () => {
        const a = (window as any).__SALTLINE__;
        return (
          a?.network.state.error ||
          (a?.stores.shell.getSnapshot().phase === "ready" &&
            a.context?.definition.id === "arena" &&
            a.network.state.match?.phase === "playing")
        );
      },
      null,
      { timeout: 180000 },
    );
    expect(
      await page.evaluate(
        () => (window as any).__SALTLINE__.network.state.error,
      ),
    ).toBeNull();
    console.log("Online QA: ten clients loaded and started the arena");
    const room: any = [...backend.matcher.rooms.values()][0],
      human = room.players.find((p: any) => p.id === id);
    expect(room.players.length).toBe(10);
    expect(room.players.filter((p: any) => p.team === "blue").length).toBe(5);
    expect(room.players.filter((p: any) => p.team === "orange").length).toBe(5);
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as any).__SALTLINE__.context.enemies.debug.actors.size,
        ),
      )
      .toBe(9);
    await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      c.input.mode = "drag";
    });
    const start = human.pos.clone();
    await page.keyboard.down("KeyW");
    await expect.poll(() => human.pos.distanceTo(start)).toBeGreaterThan(0.5);
    await page.keyboard.up("KeyW");
    async function clearTacticalLayout() {
      const collisions = await page.evaluate(() => {
        const selectors = [
          ".team-score-strip",
          ".online-match-actions",
          ".tactical-kit",
          ".weapon-belt",
          ".online-identity",
        ];
        const boxes = selectors.map((s) =>
          document.querySelector(s)!.getBoundingClientRect(),
        );
        const pairs = [];
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i],
              b = boxes[j];
            if (
              a.left < b.right &&
              a.right > b.left &&
              a.top < b.bottom &&
              a.bottom > b.top
            )
              pairs.push([selectors[i], selectors[j]]);
          }
        return pairs;
      });
      expect(collisions).toEqual([]);
    }
    await clearTacticalLayout();
    await page.screenshot({ path: "artifacts/online-arena.png" });
    // WebGL was verified above. Park draw calls during protocol/timing checks so
    // software rendering cannot slow the simulation clock relative to the server.
    await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      (window as any).__qaFrame = c.render.frame.bind(c.render);
      c.render.frame = () => {};
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await clearTacticalLayout();
    await page.evaluate(() => {
      for (let n = 0; n < 3; n++) (window as any).__qaFrame(0.016);
    });
    await page.screenshot({ path: "artifacts/online-mobile-tactical.png" });
    await page.setViewportSize({ width: 1100, height: 760 });
    await clearTacticalLayout();
    const weapons = ["pac9", "vex45", "m12", "hmr7", "k9", "arc6"];
    for (const [i, weapon] of weapons.entries()) {
      console.log("Online QA: checking weapon", weapon);
      await page.keyboard.press(`Digit${i + 1}`);
      await expect.poll(() => human.weaponId).toBe(weapon);
      await page.waitForFunction(
        () => (window as any).__SALTLINE__.context.weapon.state !== "switching",
      );
      const before = human.ammo[weapon].ammo;
      await page.keyboard.down("Enter");
      await expect.poll(() => human.ammo[weapon].ammo).toBeLessThan(before);
      await page.keyboard.up("Enter");
      await page.keyboard.press("KeyR");
      await expect.poll(() => human.ammo[weapon].reload !== null).toBe(true);
      await expect
        .poll(() => human.ammo[weapon].ammo, { timeout: 10000 })
        .toBe([30, 40, 8, 10, 15, 24][i]);
      await page.waitForFunction(
        () => (window as any).__SALTLINE__.context.weapon.state !== "reloading",
      );
    }
    console.log("Online QA: movement and all six weapons passed");
    // New quick equipment runs through real keyboard input and server inventory.
    const closeTarget = room.players.find((p: any) => p.team !== human.team);
    human.pos.set(-2, 0, 10);
    human.protectedUntil = 0;
    closeTarget.pos.set(-0.6, 0, 10);
    closeTarget.protectedUntil = 0;
    await expect
      .poll(() => human.ammo[human.weaponId].reload === null)
      .toBe(true);
    await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      c.input.mode = "lock";
      c.input.look.dx = c.input.look.dy = 0;
      c.player.reset({
        pos: new c.THREE.Vector3(-2, 0, 10),
        yaw: -Math.PI / 2,
      });
    });
    await page.keyboard.press("KeyF");
    await expect.poll(() => human.utilitySeq).toBeGreaterThan(0);
    console.log(
      "Online QA: knife request",
      human.utilitySeq,
      human.utility,
      human.pos.toArray(),
      human.yaw,
      closeTarget.pos.toArray(),
    );
    await expect.poll(() => closeTarget.health).toBe(35);
    for (const [key, kind] of [
      ["KeyG", "frag"],
      ["KeyH", "smoke"],
    ]) {
      await page.waitForFunction(
        () =>
          (window as any).__SALTLINE__.context.equipment.state.cooldown <= 0,
      );
      await page.keyboard.press(key);
      await expect.poll(() => human.equipment[kind]).toBe(1);
      await expect.poll(() => human.utility?.phase).toBe("holding");
      await page.waitForTimeout(3000);
      expect(room.projectiles.some((p: any) => p.kind === kind)).toBe(false);
      if (kind === "frag") {
        await page.keyboard.press("KeyR");
        await expect.poll(() => human.utility).toBeNull();
        await expect.poll(() => human.equipment.frag).toBe(2);
        await expect
          .poll(() =>
            page.evaluate(
              () => (window as any).__SALTLINE__.context.equipment.state.frag,
            ),
          )
          .toBe(2);
        await page.waitForFunction(
          () =>
            (window as any).__SALTLINE__.context.equipment.state.cooldown <= 0,
        );
        await page.keyboard.press(key);
        await expect.poll(() => human.utility?.phase).toBe("holding");
        await expect.poll(() => human.equipment.frag).toBe(1);
      }
      await expect(
        page.getByRole("button", { name: "Ném bom đang cầm" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Ném bom đang cầm" }).click();
      await expect
        .poll(() => room.projectiles.some((p: any) => p.kind === kind))
        .toBe(true);
      await expect
        .poll(() =>
          page.evaluate(
            (kind) =>
              (window as any).__SALTLINE__.context.equipment.state[kind],
            kind,
          ),
        )
        .toBe(1);
    }
    await expect.poll(() => room.smokes.length).toBeGreaterThan(0);
    await page.waitForFunction(
      () => (window as any).__SALTLINE__.context.equipment.clouds.length > 0,
    );
    await page.keyboard.press("KeyM");
    await expect(page.locator(".tactical-kit")).toHaveClass(/expanded/);
    await page.keyboard.press("KeyM");
    console.log(
      "Online QA: real knife strike, grenade, smoke inventory and minimap passed",
    );
    // Place real server actors in a clear lane to isolate combat from map travel.
    const victim = room.players.find((p: any) => p.team !== human.team);
    for (const p of room.players)
      if (p !== human && p !== victim) p.pos.set(26, 0, 21);
    human.pos.set(-2, 0, 10);
    human.protectedUntil = 0;
    victim.pos.set(2, 0, 10);
    victim.protectedUntil = 0;
    await page.evaluate(() => {
      const c = (window as any).__SALTLINE__.context;
      c.input.mode = "lock";
      c.input.look.dx = c.input.look.dy = 0;
      c.player.reset({
        pos: new c.THREE.Vector3(-2, 0, 10),
        yaw: -Math.PI / 2,
      });
      c.weapon.equip("pac9");
    });
    await expect.poll(() => human.weaponId).toBe("pac9");
    await page.waitForFunction(
      () => (window as any).__SALTLINE__.context.weapon.state !== "switching",
    );
    await page.keyboard.down("Enter");
    await expect.poll(() => victim.alive).toBe(false);
    await page.keyboard.up("Enter");
    await page.waitForFunction(
      (id) =>
        (window as any).__SALTLINE__.context.enemies.debug.actors.get(id)
          ?.animation.debug.ragdoll.nodes.size === 22,
      victim.id,
    );
    expect(victim.impact.dir.every(Number.isFinite)).toBe(true);
    await page.waitForFunction((id) => {
      const G = (window as any).__SALTLINE__.context,
        a = G.enemies.debug.actors.get(id);
      return a.rig.bones.head.getWorldPosition(new G.THREE.Vector3()).y < 0.7;
    }, victim.id);
    await page.evaluate(() => {
      for (let n = 0; n < 3; n++) (window as any).__qaFrame(0.016);
    });
    await page.screenshot({ path: "artifacts/online-impact-fallen.png" });
    expect(human.kills).toBeGreaterThanOrEqual(1);
    expect(room.score.blue + room.score.orange).toBeGreaterThanOrEqual(1);
    await expect.poll(() => victim.alive, { timeout: 10000 }).toBe(true);
    expect(victim.health).toBe(100);
    await page.waitForFunction((id) => {
      const a = (window as any).__SALTLINE__.context.enemies.debug.actors.get(
        id,
      );
      return (
        a?.animation.debug.ragdoll.nodes.size === 0 &&
        a.rig.weapon.parent === a.rig.rifle
      );
    }, victim.id);
    // A protocol opponent fires back, exercising the local death/respawn path.
    human.pos.set(-2, 0, 10);
    victim.pos.set(2, 0, 10);
    victim.yaw = Math.PI / 2;
    victim.pitch = 0;
    victim.protectedUntil = 0;
    human.protectedUntil = 0;
    const enemySocket = sockets.find(
      (socket) => (socket as any).__id === victim.id,
    )!;
    let seq = victim.shotSeq;
    for (let n = 0; n < 6 && human.alive; n++) {
      enemySocket.send(JSON.stringify({ type: "fire", seq: ++seq }));
      await new Promise((r) => setTimeout(r, 100));
    }
    await expect.poll(() => human.alive).toBe(false);
    await expect(page.getByText(/HỒI SINH SAU/)).toBeVisible();
    await page.waitForFunction(() => {
      const G = (window as any).__SALTLINE__.context;
      return (
        G.player.eye.y - G.player.pos.y < 0.65 &&
        Math.abs(G.camera.rotation.z) > 0.6
      );
    });
    await expect.poll(() => human.alive, { timeout: 10000 }).toBe(true);
    await expect(page.getByText(/HỒI SINH SAU/)).not.toBeVisible();
    expect(
      await page.evaluate(
        () => (window as any).__SALTLINE__.context.weapon.currentId,
      ),
    ).toBe("pac9");
    await page.getByRole("button", { name: "Trình đơn", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Tiếp tục trận" }),
    ).toBeVisible();
    expect(room.phase).toBe("playing");
    await page.getByRole("button", { name: "Tiếp tục trận" }).click();
    room.endsAt = Date.now() + 500;
    await expect(
      page.getByRole("dialog", { name: "Kết quả trận đấu" }),
    ).toBeVisible();
    const result = backend.profiles.get(id);
    expect(result.matches).toBe(1);
    expect(result.history.length).toBe(1);
    expect(result.kills).toBeGreaterThanOrEqual(1);
    await page.evaluate(() => {
      for (let i = 0; i < 3; i++) (window as any).__qaFrame(0.016);
    });
    await expect(
      page.getByRole("button", { name: "Về sảnh", exact: true }),
    ).toBeInViewport();
    await page.screenshot({ path: "artifacts/online-results.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.getByRole("button", { name: "Về sảnh", exact: true }),
    ).toBeInViewport();
    await page.screenshot({ path: "artifacts/online-results-mobile.png" });
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(
      page.getByRole("button", { name: "Về sảnh", exact: true }),
    ).toBeInViewport();
    await page.screenshot({ path: "artifacts/online-results-landscape.png" });
    await page.setViewportSize({ width: 1100, height: 760 });
    await page.getByRole("button", { name: "Về sảnh", exact: true }).click();
    await page
      .getByRole("button", { name: "Tìm trận 5v5" })
      .waitFor({ timeout: 30000 });
    expect(
      await page.evaluate(
        () => (window as any).__SALTLINE__.network.state.match,
      ),
    ).toBeNull();
    await page.getByRole("button", { name: "Hồ sơ", exact: true }).click();
    expect(
      await page.evaluate(
        () => (window as any).__SALTLINE__.network.state.profile.matches,
      ),
    ).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    for (const socket of sockets) socket.terminate();
  }
});
