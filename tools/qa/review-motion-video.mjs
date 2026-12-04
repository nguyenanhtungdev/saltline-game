import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 850 },
  });
  await page.goto("http://127.0.0.1:5181/tools/qa/character-studio.html");
  await page.setContent(
    '<body style="margin:0;background:#202c36"><video id="v" width="1100" height="850" src="http://127.0.0.1:5181/artifacts/character-motion.mp4" muted></video></body>',
  );
  await page.locator("video").evaluate(
    (v) =>
      new Promise((resolve) => {
        if (v.readyState >= 1) resolve();
        else v.onloadedmetadata = resolve;
      }),
  );
  for (const [time, label] of [
    [2.5, "walk"],
    [4.2, "run"],
    [6.1, "reload"],
  ]) {
    await page.locator("video").evaluate(
      (v, time) =>
        new Promise((resolve) => {
          v.onseeked = resolve;
          v.currentTime = time;
        }),
      time,
    );
    await page.screenshot({ path: `artifacts/character-video-${label}.png` });
  }
  console.log(
    await page
      .locator("video")
      .evaluate((v) => ({
        duration: v.duration,
        width: v.videoWidth,
        height: v.videoHeight,
      })),
  );
} finally {
  await browser.close();
}
