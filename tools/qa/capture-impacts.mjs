import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
      viewport: { width: 1300, height: 850 },
    }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("http://127.0.0.1:5181/tools/qa/impact-studio.html");
  await page.waitForFunction(() => window.impactReview?.ready, null, {
    timeout: 90000,
  });
  await page.evaluate(() => {
    const r = window.impactReview;
    r.hit(0, [0, 0, -1], "body");
    r.hit(1, [1, 0, 0], "head");
    r.hit(2, [-1, 0, 0.3], "leg");
    for (let i = 0; i < 6; i++) r.step(1 / 60);
  });
  await page.screenshot({ path: "artifacts/impact-flinches.png" });
  await page.evaluate(() => {
    const r = window.impactReview;
    r.reset();
    r.hit(0, [0, 0, -1], "body", true);
    r.hit(1, [1, 0, 0], "head", true);
    r.hit(2, [0, 0, 1], "leg", true);
    for (let i = 0; i < 25; i++) r.step(1 / 60);
  });
  await page.screenshot({ path: "artifacts/impact-falling.png" });
  await page.evaluate(() => {
    const r = window.impactReview;
    for (let i = 0; i < 155; i++) r.step(1 / 60);
  });
  await page.screenshot({ path: "artifacts/impact-settled.png" });
  console.log(
    JSON.stringify(
      {
        errors,
        states: await page.evaluate(() =>
          window.impactReview.actors.map((a) => ({
            head: a.rig.bones.head
              .getWorldPosition(new a.rig.group.position.constructor())
              .toArray(),
            asleep: a.animation.debug.ragdoll.asleep,
          })),
        ),
      },
      null,
      2,
    ),
  );
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
}
