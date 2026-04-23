import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer';

const VOLCANO_MAP = path.resolve('src/data/volcano-map.json');
const VEI_CONFIG = path.resolve('src/data/vei-config.json');

async function scrapeVEI(url) {
  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle2' });

  const vei = await page.evaluate(() => {
    const text = document.body.innerText;
    const match = text.match(/VEI\s*[:\-]?\s*(\d+)/i);
    return match ? parseInt(match[1], 10) : null;
  });

  await browser.close();
  return vei;
}

async function run() {
  const volcanoData = JSON.parse(fs.readFileSync(VOLCANO_MAP, 'utf8'));
  const updatedVEI = {};

  for (const [region, volcanoes] of Object.entries(volcanoData)) {
    let maxVEI = 0;

    for (const [name, id] of Object.entries(volcanoes)) {
      const url = `https://volcano.si.edu/volcano.cfm?vn=${id}`;
      try {
        const vei = await scrapeVEI(url);
        if (vei !== null) {
          console.log(`📡 ${name} (VEI ${vei})`);
          maxVEI = Math.max(maxVEI, vei);
        } else {
          console.warn(`⚠️ VEI not found for ${name}`);
        }
      } catch (e) {
        console.error(`❌ Error scraping ${name}:`, e.message);
      }
    }

    updatedVEI[region] = maxVEI || null;
  }

  fs.writeFileSync(VEI_CONFIG, JSON.stringify(updatedVEI, null, 2));
  console.log('✅ VEI config updated:', VEI_CONFIG);
}

run();