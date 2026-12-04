import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 850 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("http://127.0.0.1:5181/tools/qa/enemy-lineup.html");
  await page.waitForFunction(() => window.review?.ready, null, {
    timeout: 60000,
  });
  console.log(
    await page.evaluate(() =>
      window.review.actors.map((a) => ({
        role: a.def.profile.id,
        triangles: a.def.tris,
        contacts: a.animation.debug.contacts,
      })),
    ),
  );
  await page.screenshot({ path: "artifacts/enemy-lineup.png" });
  console.log({ errors });
} finally {
  await browser.close();
}
