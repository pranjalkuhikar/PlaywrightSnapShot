import { test, expect } from "@playwright/test";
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
    
    const fs = require("fs");
    const path = require("path");

    // Ensure both files exist
    if (!fs.existsSync("canvas-autodraw.png") || !fs.existsSync("canvas-manual.png")) {
      throw new Error("Missing screenshot files! Run Step 1 and Step 2 first.");
    }

    // 1. Set up the Playwright Snapshot Reference Directory
    // Playwright looks for reference snapshots in: tests/example.spec.js-snapshots/
    const snapshotDir = path.join(__dirname, "example.spec.js-snapshots");
    if (!fs.existsSync(snapshotDir)) {
      fs.mkdirSync(snapshotDir, { recursive: true });
    }

    // 2. Copy the expected baseline (AutoDraw) into the snapshot reference paths with browser/platform suffixes
    const expectedSnapshotPath = path.join(snapshotDir, "triangle-comparison.png");
    fs.copyFileSync("canvas-autodraw.png", expectedSnapshotPath);
    
    const suffixes = ["-chromium-win32.png", "-firefox-win32.png", "-webkit-win32.png"];
    suffixes.forEach(suffix => {
      fs.copyFileSync("canvas-autodraw.png", path.join(snapshotDir, `triangle-comparison${suffix}`));
    });
    console.log("Copied canvas-autodraw.png as the baseline snapshot references for all browsers.");

    // 3. Read the actual manual screenshot
    const actualBuffer = fs.readFileSync("canvas-manual.png");

    // 4. Assert using Playwright's native toMatchSnapshot API
    // This triggers Playwright to perform the visual comparison and generate the interactive diff in the HTML report if they mismatch!
    console.log("Performing native Playwright snapshot assertion...");
    expect(actualBuffer).toMatchSnapshot("triangle-comparison.png", {
      threshold: 0.1,
    });
  });
});
