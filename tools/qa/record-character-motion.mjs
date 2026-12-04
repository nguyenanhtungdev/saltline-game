import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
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
  await page.goto("http://127.0.0.1:5181/tools/qa/character-studio.html");
  await page.waitForFunction(() => window.review?.ready, null, {
    timeout: 60000,
  });
  const result = await page.evaluate(async () => {
    const r = window.review,
      canvas = r.renderer.domElement;
    const mime = [
      "video/mp4;codecs=avc1.42E01E",
      "video/webm;codecs=vp9",
      "video/webm",
    ].find((m) => MediaRecorder.isTypeSupported(m));
    const stream = canvas.captureStream(30),
      recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 4500000,
      });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    recorder.start();
    let last = performance.now(),
      start = last;
    await new Promise((resolve) => {
      const frame = (now) => {
        const time = (now - start) / 1000,
          dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const speed = time < 1 ? 0 : time < 3 ? 1.15 : time < 5 ? 3.15 : 0;
        r.setSpeed(speed);
        r.setReload(time > 5 && time < 7 ? (time - 5) / 2 : 0);
        document.querySelector("#info").textContent =
          "SALTLINE / CHARACTER MOTION\n" +
          (time > 5
            ? "RELOAD"
            : speed > 2
              ? "RUN"
              : speed > 0.3
                ? "WALK"
                : "IDLE");
        r.step(dt);
        if (time < 7.3) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    recorder.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    const bytes = new Uint8Array(
      await new Blob(chunks, { type: mime }).arrayBuffer(),
    );
    let binary = "";
    for (let i = 0; i < bytes.length; i += 32768)
      binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return {
      data: btoa(binary),
      extension: mime.includes("mp4") ? "mp4" : "webm",
      mime,
    };
  });
  const path = `artifacts/character-motion.${result.extension}`;
  const data = Buffer.from(result.data, "base64");
  await writeFile(path, data);
  if (errors.length) throw Error(errors.join("\n"));
  console.log({ path, bytes: data.length, mime: result.mime, errors });
} finally {
  await browser.close();
}
