// Screenshot ng bawat page sa maraming device size + sukat ng page + errors.
// Patakbuhin: SITE=http://localhost:4173/ node scripts/screens.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';

const site = (process.env.SITE || 'http://localhost:4173/').replace(/\/?$/, '/');
const OUT = process.env.OUT || 'screens-out';

// [name, width, height, touch]
const sizes = [
  ['phone-small-portrait', 360, 740, true],
  ['phone-portrait', 390, 844, true],
  ['phone-landscape', 844, 390, true],
  ['tablet-portrait', 820, 1180, true],
  ['tablet-landscape', 1180, 820, true],
  ['laptop-small', 1280, 720, false],
  ['laptop', 1366, 768, false],
  ['desktop', 1920, 1080, false],
];

const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
if (process.env.QUICK) sizes.splice(1);
const pages = ['home', 'focus', 'recall', 'pdf', 'grades', 'baon', 'math', 'companion', 'schedule', 'coffee', 'deadline', 'install'];
// Mga kulay ng pagpindot para sa mas malalim na screen: [file name, page, clicks]
const flows = [
  ['home-more', 'home', ['.tab-more']],
  ['recall-folder', 'recall', ['.folder >> nth=0']],
  ['schedule-options', 'schedule', ['[aria-label="Classes options"]']],
  ['schedule-add-class', 'schedule', ['[aria-label="Classes options"]', '.sch-menu >> text=Add class']],
  ['schedule-add-exam', 'schedule', ['[aria-label="Exams options"]', '.sch-menu >> text=Add exam']],
];

// Sample data para hindi walang laman ang mga page.
const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
const seed = {
  'juantools-classes': [
    { id: 'a', subject: 'Math', day: 1, start: '08:00', end: '09:00', room: 'CE 22' },
    { id: 'b', subject: 'Araling Panlipunan', day: 1, start: '09:30', end: '11:00', room: 'CE 25' },
    { id: 'c', subject: 'Science', day: 4, start: '13:00', end: '14:30', room: '' },
  ],
  'juantools-exams': [{ id: 'e', subject: 'Math', type: 'Midterm', date, time: '08:00', room: 'CE 22', notes: '' }],
  'juantools-subjects': [{ id: 's1', name: 'Math', color: '#c9b6f5' }, { id: 's2', name: 'Science', color: '#d2e8d0' }],
  'juantools-deadlines': [{ id: 1, name: 'Research paper', date, time: '17:00' }],
};
const onboarding = ['juantools-perms', 'juantools-install-seen', 'juantools-widget-asked', 'juantools-intro-seen', 'juantools-ask-perms'];

const shots = [...pages.map(p => [p, p, []]), ...flows].filter(([n]) => !ONLY || ONLY.includes(n));
const report = [];
const browser = await chromium.launch();
fs.mkdirSync(OUT, { recursive: true });

for (const [size, width, height, touch] of sizes) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, timezoneId: 'Asia/Manila' });
  await context.addInitScript(({ seed, onboarding }) => {
    for (const k of onboarding) { localStorage.setItem(k, '1'); sessionStorage.setItem(k, '1'); }
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
  }, { seed, onboarding });

  for (const [name, hash, clicks] of shots) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/api\/|Failed to load resource|favicon/.test(m.text())) errors.push(m.text()); });
    try {
      await page.goto(site + '#' + hash, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForTimeout(2000);
      let missing = '';
      for (const c of clicks) {
        const target = page.locator(c).first();
        if (!(await target.isVisible().catch(() => false))) { missing = c; break; }
        await target.click({ timeout: 5000 });
        await page.waitForTimeout(600);
      }
      if (missing) { report.push(`SKIP  ${size} ${name}: nothing to press (${missing})`); }
      else {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        fs.mkdirSync(`${OUT}/${size}`, { recursive: true });
        await page.screenshot({ path: `${OUT}/${size}/${name}.png`, fullPage: clicks.length === 0 });
        if (overflow > 1) report.push(`WIDE  ${size} ${name}: ${overflow}px sobra sa kanan`);
        if (errors.length) report.push(`ERR   ${size} ${name}: ${errors.slice(0, 3).join(' | ')}`);
      }
    } catch (e) {
      report.push(`FAIL  ${size} ${name}: ${e.message.split('\n')[0]}`);
    }
    await page.close();
  }
  await context.close();
}

await browser.close();
const summary = `Sizes: ${sizes.length}, pages/flows: ${shots.length}, screenshots: ${shots.length * sizes.length - report.filter(r => !r.startsWith('ERR')).length}\n`;
fs.writeFileSync(`${OUT}/report.txt`, summary + (report.join('\n') || 'Walang overflow o error.'));
console.log(summary + report.join('\n'));
