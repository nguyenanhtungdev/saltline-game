import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 850 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const speed = process.argv[2] || "0";
  await page.goto(
    `http://127.0.0.1:5181/tools/qa/character-studio.html?speed=${speed}`,
  );
  await page.waitForFunction(() => window.review?.ready, null, {
    timeout: 60000,
  });
  console.log(
    await page.evaluate(() => {
      const r = window.review,
        b = r.bones;
      return {
        debug: r.animation.debug.weights,
        contacts: r.animation.debug.contacts,
        points: Object.fromEntries(
          [
            "head",
            "hips",
            "handL",
            "handR",
            "armL",
            "armR",
            "footL",
            "footR",
          ].map((n) => [n, b[n].matrixWorld.elements.slice(12, 15)]),
        ),
        scale: r.definition.scale,
        triangles: r.definition.tris,
      };
    }),
  );
  await page.screenshot({ path: `artifacts/character-${speed}.png` });
  console.log({ errors });
} finally {
  await browser.close();
}
