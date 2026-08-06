import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const outputDir = path.resolve("demo-video");
fs.mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1366, height: 768 },
  recordVideo: { dir: outputDir, size: { width: 1366, height: 768 } }
});

const page = await context.newPage();
await page.goto("http://127.0.0.1:5173", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);

await page.getByRole("button", { name: /View Menu/i }).click();
await page.waitForTimeout(1200);
await page.getByRole("button", { name: /Add/i }).first().click();
await page.waitForTimeout(900);
await page.getByRole("button", { name: /Cart/i }).click();
await page.waitForTimeout(900);
await page.getByRole("button", { name: /Add Food/i }).click();
await page.waitForTimeout(900);
await page.getByLabel("Email").fill("demo@example.com");
await page.getByLabel("Password").fill("123456");
await page.waitForTimeout(900);
await page.locator("form").getByRole("button", { name: /^Login$/i }).click();
await page.waitForTimeout(1200);
await page.getByRole("navigation").getByRole("button", { name: /Register/i }).click();
await page.waitForTimeout(800);
await page.getByLabel("Name").fill("Demo User");
await page.getByLabel("Email").fill("demo@example.com");
await page.getByLabel("Password").fill("123456");
await page.waitForTimeout(900);
await page.getByRole("button", { name: /Create account/i }).click();
await page.waitForTimeout(1300);
await page.getByRole("button", { name: /Menu/i }).click();
await page.waitForTimeout(1400);

await context.close();
await browser.close();

const videos = fs.readdirSync(outputDir)
  .filter((file) => file.endsWith(".webm"))
  .map((file) => path.join(outputDir, file))
  .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);

const latest = videos[0];
if (latest) {
  const finalPath = path.join(outputDir, "food-delivery-demo.webm");
  fs.copyFileSync(latest, finalPath);
  console.log(finalPath);
}
