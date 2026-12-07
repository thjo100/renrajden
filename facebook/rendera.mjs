import { createRequire } from "node:module"; const { chromium } = createRequire("/usr/lib/node_modules/")("playwright");
import { fileURLToPath } from "node:url";
import path from "node:path";
const dir = path.dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1005 } });
await p.goto("file://" + path.join(dir, "omslag.html")); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
await p.screenshot({ path: path.join(dir, "renrajden-2027-facebook-omslag.png") }); await b.close();
