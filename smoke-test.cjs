// Run this against the local server from the README. The test profile is disposable.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push(response.url());
    });

    const tap = (selector) => page.locator(selector).first().tap();
    const score = async (text) => {
      await page.waitForFunction(
        (value) => document.getElementById("score").textContent === value,
        text,
      );
    };
    async function placeFirst(size) {
      const piece = page.locator(".tile").first();
      const id = Number(await piece.getAttribute("data-tile"));
      const board = await page.locator("#board").boundingBox();
      await piece.tap();
      await page.touchscreen.tap(
        board.x + (((id % size) + 0.5) * board.width) / size,
        board.y + ((Math.floor(id / size) + 0.5) * board.height) / size,
      );
    }

    await page.goto("http://127.0.0.1:8000/");
    await page.waitForSelector(".tile");
    await tap("#tip");
    assert.equal(await page.locator(".tile").first().getAttribute("aria-pressed"), "true");
    await tap(".tile");
    await placeFirst(4);
    await score("1 / 16");
    await page.reload();
    await score("1 / 16");
    await tap("#level");
    await tap('[data-size="8"]');
    await score("0 / 64");
    await tap("#next");
    await placeFirst(8);
    await score("1 / 64");
    await tap("#level");
    await tap('[data-size="4"]');
    await score("1 / 16");
    for (let i = 2; i <= 16; i++) {
      await placeFirst(4);
      await score(i + " / 16");
    }
    await page.waitForSelector("#victory");
    await tap("#onward");
    await page.waitForFunction(
      () => document.getElementById("sceneName").textContent === "Great Wall",
    );
    await tap("#gallery");
    await page.waitForSelector(".scene");
    assert.ok((await page.locator(".scene").count()) >= 4);
    assert.deepEqual(errors, []);
    console.log("Passed: hints, placement, saves, paging, difficulty, completion and gallery.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
