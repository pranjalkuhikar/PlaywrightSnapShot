import { test } from "@playwright/test";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import fs from "fs";
import sharp from "sharp";

test.describe("Google AutoDraw Triangle Visual Comparison", () => {
  // Run tests in order
  test.describe.configure({ mode: 'serial' });

  // Clear any existing screenshots from previous runs
  test.beforeAll(() => {
    const files = ["canvas-autodraw.png", "canvas-manual.png", "diff.png"];
    files.forEach(file => {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    });
  });

  test("Step 1: Draw perfect triangle via AutoDraw AI", async ({ page }) => {
    test.setTimeout(60000); // Give ample time for load and draw
    console.log("Navigating to AutoDraw...");
    await page.goto("https://www.autodraw.com/", { waitUntil: "domcontentloaded" });

    // Click Start Drawing
    const startButton = page.locator('text="Start Drawing"').first();
    await startButton.waitFor({ state: 'visible', timeout: 15000 });
    await startButton.click();
    await page.waitForTimeout(2000);

    // Make sure AutoDraw tool is selected
    await page.locator('.tool.autodraw').click();
    await page.waitForTimeout(500);

    // Bounding box of canvas to check size
    const canvas = page.locator('canvas');
    const box = await canvas.boundingBox();
    console.log("Canvas bounds:", box);

    // Draw a rough triangle using coordinate drags
    console.log("Drawing a rough triangle...");
    await page.mouse.move(640, 250);
    await page.mouse.down();
    await page.mouse.move(790, 500, { steps: 12 });
    await page.mouse.move(490, 500, { steps: 12 });
    await page.mouse.move(640, 250, { steps: 12 });
    await page.mouse.up();

    console.log("Waiting for AI suggestions...");
    await page.waitForTimeout(4000);

    // Click perfect triangle suggestion (triangle-03.svg)
    const suggestion = page.locator('#autodraw-suggestions img[src*="triangle-03.svg"]');
    await suggestion.waitFor({ state: 'visible', timeout: 5000 });
    await suggestion.click();
    await page.waitForTimeout(1000);

    // Select pointer tool and click blank area to deselect (hiding dotted selection box)
    await page.locator('.tool.pointer').click();
    await page.waitForTimeout(500);
    await page.mouse.click(200, 200);
    await page.waitForTimeout(500);

    // Capture perfect screenshot
    await canvas.screenshot({ path: "canvas-autodraw.png" });
    console.log("Saved canvas-autodraw.png successfully!");
  });

  test("Step 2: Draw freehand triangle manually", async ({ page }) => {
    test.setTimeout(60000); // Give ample time for load and draw
    console.log("Navigating to AutoDraw...");
    await page.goto("https://www.autodraw.com/", { waitUntil: "domcontentloaded" });

    // Click Start Drawing
    const startButton = page.locator('text="Start Drawing"').first();
    await startButton.waitFor({ state: 'visible', timeout: 15000 });
    await startButton.click();
    await page.waitForTimeout(2000);

    // Click pencil/draw tool to select manual freehand draw
    await page.locator('.tool.pencil').click();
    await page.waitForTimeout(500);

    const canvas = page.locator('canvas');

    // Draw a freehand triangle using identical coordinates
    console.log("Drawing a freehand triangle...");
    await page.mouse.move(640, 250);
    await page.mouse.down();
    await page.mouse.move(790, 500, { steps: 12 });
    await page.mouse.move(490, 500, { steps: 12 });
    await page.mouse.move(640, 250, { steps: 12 });
    await page.mouse.up();

    await page.waitForTimeout(2000);

    // Capture manual screenshot
    await canvas.screenshot({ path: "canvas-manual.png" });
    console.log("Saved canvas-manual.png successfully!");
  });

  test("Step 3: Compare both screenshots visually", async () => {
    console.log("Running visual comparison...");
    
    // Ensure both files exist
    if (!fs.existsSync("canvas-autodraw.png") || !fs.existsSync("canvas-manual.png")) {
      throw new Error("Missing screenshot files! Run Step 1 and Step 2 first.");
    }

    const img1Buffer = fs.readFileSync("canvas-autodraw.png");
    const img2Buffer = fs.readFileSync("canvas-manual.png");

    // Get metadata from image 1 to align sizes
    const meta = await sharp(img1Buffer).metadata();
    const width = meta.width;
    const height = meta.height;

    // Resize both to identical sizes and extract raw pixel data
    const rawImg1 = await sharp(img1Buffer)
      .resize(width, height)
      .ensureAlpha()
      .raw()
      .toBuffer();

    const rawImg2 = await sharp(img2Buffer)
      .resize(width, height)
      .ensureAlpha()
      .raw()
      .toBuffer();

    // Create diff buffer
    const diffBuffer = Buffer.alloc(width * height * 4);

    console.log("Running pixelmatch...");
    const mismatchPixels = pixelmatch(rawImg1, rawImg2, diffBuffer, width, height, {
      threshold: 0.1,
    });

    console.log(`Mismatch pixel count: ${mismatchPixels}`);

    // Save the diff image
    const diffPNG = new PNG({ width, height });
    diffPNG.data = diffBuffer;
    fs.writeFileSync("diff.png", PNG.sync.write(diffPNG));
    console.log("Saved diff.png successfully!");
  });
});
