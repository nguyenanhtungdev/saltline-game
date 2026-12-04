// Exercise the actual React scoreboard with deterministic display data.
// Full matchmaking/combat is covered separately by tests/e2e/online.spec.ts.
import { chromium } from "@playwright/test";
import { writeFile, rm } from "node:fs/promises";
const html = "artifacts/.scoreboard-qa.html",
  module = "artifacts/.scoreboard-qa.tsx";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  await writeFile(
    html,
    '<html lang="vi"><div id="board"></div><script type="module" src="/artifacts/.scoreboard-qa.tsx"></script></html>',
  );
  await writeFile(
    module,
    `
import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/big-shoulders-display/700';
import '@fontsource/big-shoulders-display/800';
import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '../src/styles/app.css';
import '../src/styles/game-interface.css';
import { MultiplayerHud } from '../src/ui/hud/MultiplayerHud';
const state = { status: 'idle', self: { id: 'me' }, match: {
  phase: 'finished', id: 'layout-check', winner: null, score: { blue: 1, orange: 1 }, rules: { scoreLimit: 40 },
  players: Array.from({length: 10}, (_, i) => ({ id: i === 0 ? 'me' : String(i), name: i === 0 ? 'Đặc nhiệm · Kiểm tra' : 'Đặc nhiệm ' + i, team: i < 5 ? 'blue' : 'orange', avatar: i === 0 ? 'falcon' : 'wolf', kills: i === 0 || i === 5 ? 1 : 0, deaths: i === 0 || i === 5 ? 1 : 0, alive: true, connected: true }))
}};
const client = { now: Date.now(), store: { getSnapshot: () => state, subscribe: () => () => {}, patch: () => {} }, leave: () => {} };
createRoot(document.getElementById('board')!).render(<MultiplayerHud client={client} onResume={() => {}} />);
`,
  );
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5181/artifacts/.scoreboard-qa.html");
  await page.getByRole("button", { name: "Về sảnh", exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const checks = [];
  for (const [name, width, height] of [
    ["desktop", 1100, 760],
    ["mobile", 390, 844],
    ["landscape", 844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    const layout = await page.evaluate(() => {
      const button = document
        .querySelector(".match-board footer button")
        .getBoundingClientRect();
      const table = document.querySelector(".score-teams");
      const board = document.querySelector(".match-board");
      return {
        buttonVisible:
          button.top >= 0 &&
          button.bottom <= innerHeight &&
          button.right <= innerWidth,
        listHeight: table.clientHeight,
        overflow: board.scrollWidth > board.clientWidth + 1,
      };
    });
    if (!layout.buttonVisible || layout.listHeight < 120 || layout.overflow)
      throw Error(JSON.stringify({ name, ...layout }));
    checks.push({ name, ...layout });
    await page.screenshot({
      path: "artifacts/interface-scoreboard-" + name + ".png",
    });
  }
  if (errors.length) throw Error(errors.join("\n"));
  console.log(JSON.stringify({ checks, errors }, null, 2));
} finally {
  await browser.close();
  await Promise.all([rm(html, { force: true }), rm(module, { force: true })]);
}
