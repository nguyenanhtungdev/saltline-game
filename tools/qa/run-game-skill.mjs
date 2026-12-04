// Run the unmodified OpenAI skill client with the installed system Chrome.
// The existing game needs a real boot wait for procedural scenery/shader compilation.
import { chromium } from "playwright";
const launch = chromium.launch.bind(chromium);
chromium.launch = async (options) => {
  const browser = await launch({
    ...options,
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: [...options.args, "--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...args) => {
    const page = await newPage(...args),
      goto = page.goto.bind(page);
    page.goto = async (...args) => {
      const response = await goto(...args);
      await page.waitForFunction(
        () =>
          ["ready", "error"].includes(
            window.__SALTLINE__?.stores.shell.getSnapshot().phase,
          ),
        null,
        { timeout: 180000 },
      );
      await page.evaluate(() => {
        const app = window.__SALTLINE__;
        if (app.stores.shell.getSnapshot().error)
          throw Error(app.stores.shell.getSnapshot().error);
        const c = app.context;
        c.input.requestLock = () => {};
        c.player.invulnerable = true;
      });
      return response;
    };
    return page;
  };
  return browser;
};
await import("../../artifacts/skill-research/web_game_playwright_client.js");
