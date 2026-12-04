// Focused layout QA of the real menu component. Full gameplay is tested separately.
import { chromium } from "@playwright/test";
import { writeFile, rm } from "node:fs/promises";
const html = "artifacts/.campaign-shell.html",
  module = "artifacts/.campaign-shell.tsx";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  await writeFile(
    html,
    '<html lang="vi"><div id="root"></div><script type="module" src="/artifacts/.campaign-shell.tsx"></script></html>',
  );
  await writeFile(
    module,
    `
import React from 'react';import {createRoot} from 'react-dom/client';
import '@fontsource/big-shoulders-display/700';import '@fontsource/big-shoulders-display/800';import '@fontsource/barlow-condensed/400.css';import '@fontsource/barlow-condensed/600.css';import '@fontsource/ibm-plex-mono/400.css';
import '../src/styles/app.css';import '../src/styles/game-interface.css';import '../src/styles/campaign.css';
import {MissionMenu} from '../src/ui/screens/MissionMenu';import {createGameStores} from '../src/ui/state';import {getCampaignChapter} from '../src/game/missions/campaignCatalog';
const root=createRoot(document.getElementById('root'));const state=createGameStores('breakwater').shell.getSnapshot();const chapter=getCampaignChapter('breakwater');
window.showCampaignScreen=(screen)=>root.render(<div className="game-root"><MissionMenu state={{...state,screen,campaign:{chapterId:'breakwater',chapter:2,title:chapter.title,totalChapters:3,stageIndex:5,totalStages:6,stageTitle:chapter.stages[5].title,kind:'extract',hint:'',progress:0,remaining:null,inZone:true,started:false,checkpointAvailable:screen==='dead',checkpointStage:chapter.stages[5].title,completed:screen==='complete',completedMaps:screen==='complete'?['breakwater']:[],intelFound:true,intelTotal:1,saveAvailable:true},debrief:{time:340,accuracy:.5,kills:25,retries:1,rating:'Tốt',ending:chapter.ending},dead:{time:30,relays:3,total:3}}} onAction={()=>{}} onMap={()=>{}} onOnline={()=>{}} /></div>);
window.showCampaignScreen('title');
`,
  );
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5181/artifacts/.campaign-shell.html");
  await page.getByRole("button", { name: "Vào nhiệm vụ B7" }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const results = [];
  for (const [screen, width, height] of [
    ["title", 390, 844],
    ["complete", 1280, 800],
    ["complete", 390, 844],
    ["dead", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate((screen) => window.showCampaignScreen(screen), screen);
    const action = page.getByRole("button", {
      name:
        screen === "title"
          ? "Vào nhiệm vụ B7"
          : screen === "dead"
            ? "Tiếp tục từ chốt lưu"
            : /Sang chương 3/,
    });
    await action.waitFor();
    const bounds = await action.boundingBox();
    const overflow = await page
      .locator(".menu-shell")
      .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    if (overflow || bounds.y < 0 || bounds.y + bounds.height > height)
      throw Error(JSON.stringify({ screen, width, height, bounds, overflow }));
    await page.screenshot({
      path: "artifacts/campaign-shell-" + screen + "-" + width + ".png",
    });
    results.push({ screen, width, height, buttonVisible: true, overflow });
  }
  if (errors.length) throw Error(errors.join("\n"));
  console.log(JSON.stringify({ results, errors }, null, 2));
} finally {
  await browser.close();
  await Promise.all([rm(html, { force: true }), rm(module, { force: true })]);
}
