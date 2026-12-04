import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("http://127.0.0.1:5181/tools/qa/impact-studio.html");
  await page.waitForFunction(() => window.impactReview?.ready, null, {
    timeout: 90000,
  });
  const result = await page.evaluate(async () => {
    const r = window.impactReview;
    r.renderer.setSize(900, 600);
    r.renderer.shadowMap.enabled = false;
    r.camera.aspect = 1.5;
    r.camera.updateProjectionMatrix();
    r.reset();
    const mime = [
      "video/mp4;codecs=avc1.42E01E",
      "video/webm;codecs=vp9",
      "video/webm",
    ].find((m) => MediaRecorder.isTypeSupported(m));
    const stream = r.renderer.domElement.captureStream(30),
      recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 3500000,
      });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const stopped = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    let last = performance.now(),
      elapsed = 0,
      hit = false,
      killed = false;
    await new Promise((resolve) => {
      function frame(now) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        elapsed += dt;
        if (!hit && elapsed > 0.8) {
          hit = true;
          r.hit(0, [0, 0, -1], "body");
          r.hit(1, [1, 0, 0], "head");
          r.hit(2, [-1, 0, 0.3], "leg");
        }
        if (!killed && elapsed > 2.2) {
          killed = true;
          r.hit(0, [0, 0, -1], "body", true);
          r.hit(1, [1, 0, 0], "head", true);
          r.hit(2, [0, 0, 1], "leg", true);
        }
        document.querySelector("#info").textContent =
          "SALTLINE / REAL-TIME CHARACTER REVIEW\n" +
          (elapsed < 0.8
            ? "Idle / skinned body"
            : elapsed < 2.2
              ? "Directional body · head · leg reactions"
              : elapsed < 3.4
                ? "Loss of support · gravity · weapon release"
                : "Ground contact · relaxed limbs · settled pose");
        r.step(dt);
        if (elapsed < 6.4) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    const bytes = new Uint8Array(
      await new Blob(chunks, { type: mime }).arrayBuffer(),
    );
    let binary = "";
    for (let n = 0; n < bytes.length; n += 32768)
      binary += String.fromCharCode(...bytes.subarray(n, n + 32768));
    return {
      data: btoa(binary),
      ext: mime.includes("mp4") ? "mp4" : "webm",
      mime,
    };
  });
  const path = `artifacts/impact-motion.${result.ext}`;
  await writeFile(path, Buffer.from(result.data, "base64"));
  console.log({ path, mime: result.mime, errors });
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
}
