import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 720 },
  });
  await page.route("http://127.0.0.1:5181/__impact_video_review", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<!doctype html><body style="margin:0;background:#202c36"><video id="v" width="1100" height="720" src="/artifacts/impact-motion.mp4" muted></video></body>',
    }),
  );
  await page.goto("http://127.0.0.1:5181/__impact_video_review");
  await page.locator("video").evaluate(
    (v) =>
      new Promise((resolve) => {
        if (v.readyState >= 1) resolve();
        else v.onloadedmetadata = resolve;
      }),
  );
  const meta = await page
    .locator("video")
    .evaluate((v) => ({
      duration: v.duration,
      width: v.videoWidth,
      height: v.videoHeight,
    }));
  for (const [fraction, label] of [
    [0.18, "hit"],
    [0.48, "fall"],
    [0.9, "rest"],
  ]) {
    await page.locator("video").evaluate(
      (v, t) =>
        new Promise((resolve) => {
          v.onseeked = resolve;
          v.currentTime = t;
        }),
      meta.duration * fraction,
    );
    await page.screenshot({ path: `artifacts/impact-video-${label}.png` });
  }
  console.log(meta);
} finally {
  await browser.close();
}
