import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

try {
  await page.goto('http://127.0.0.1:4173/cartoon-studio/', { waitUntil: 'networkidle' });
  await page.waitForSelector('#stage');
  if (!(await page.locator('#stage').evaluate(el => el.width === 960 && el.height === 540))) throw new Error('Canvas did not initialize at its expected size.');
  await page.waitForFunction(() => 'serviceWorker' in navigator && navigator.serviceWorker.getRegistrations().then(x => x.length > 0), null, { timeout: 10000 });

  await page.locator('#epTitle').fill('Automated Studio Test');
  await page.locator('#epTitle').dispatchEvent('change');
  await page.locator('#sceneName').fill('Opening Test Scene');
  await page.locator('#sceneName').dispatchEvent('change');
  await page.locator('#duration').fill('2');
  await page.locator('#duration').dispatchEvent('change');
  await page.locator('#script').fill('JACKSON: Browser test dialogue.\nDAVE: The duck has passed inspection.');
  await page.locator('#applyScript').click();
  if (!(await page.locator('#status').innerText()).includes('Dialogue saved')) throw new Error('Dialogue save action failed.');

  await page.locator('#addScene').click();
  if (await page.locator('#sceneList button').count() !== 3) throw new Error('Add-scene action did not create a third scene.');
  await page.locator('#sceneName').fill('Short Test Scene');
  await page.locator('#sceneName').dispatchEvent('change');
  await page.locator('#duration').fill('2');
  await page.locator('#duration').dispatchEvent('change');
  await page.locator('#save').click();
  if (!(await page.locator('#status').innerText()).includes('Project saved')) throw new Error('Local save failed.');

  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#load').click();
  if (await page.locator('#epTitle').inputValue() !== 'Automated Studio Test') throw new Error('Local save/load did not restore the episode title.');
  if (await page.locator('#sceneList button').count() !== 3) throw new Error('Local save/load did not restore scenes.');

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 10000 }),
    page.locator('#export').click()
  ]);
  const projectPath = await download.path();
  const project = JSON.parse(await fs.readFile(projectPath, 'utf8'));
  if (project.title !== 'Automated Studio Test' || project.scenes.length !== 3) throw new Error('JSON project export is incomplete.');

  await page.locator('#import').click();
  await page.locator('#importFile').setInputFiles({
    name: 'roundtrip.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project))
  });
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Project imported successfully.'));
  if (await page.locator('#sceneList button').count() !== 3) throw new Error('JSON project import did not restore scenes.');

  // Make the two-scene default episode short enough for a real MediaRecorder smoke test.
  await page.locator('#sceneList button').nth(0).click();
  await page.locator('#duration').fill('2');
  await page.locator('#duration').dispatchEvent('change');
  await page.locator('#sceneList button').nth(1).click();
  await page.locator('#duration').fill('2');
  await page.locator('#duration').dispatchEvent('change');
  const [movie] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.locator('#record').click()
  ]);
  const moviePath = await movie.path();
  const movieStat = await fs.stat(moviePath);
  if (movieStat.size < 1000) throw new Error('Recorded video export is empty or too small.');

  if (errors.length) throw new Error('Browser console/runtime errors: ' + errors.join(' | '));
  console.log('PASS: page boot, canvas, service worker, dialogue, scene creation, local save/load, JSON export/import, and MediaRecorder video export.');
  console.log('Video artifact bytes: ' + movieStat.size);
} finally {
  await browser.close();
}
