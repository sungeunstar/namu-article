import { chromium } from "playwright";
export const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || undefined,
});
export const base = "http://127.0.0.1:" + (process.env.PORT || 3216);
export async function open(path, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => console.error("PAGE ERROR", e.message));
  await page.goto(base + path);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
