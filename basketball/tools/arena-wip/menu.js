// node menu.js port tag t1,t2 [dpr] [ui]: the title screen as it stands after so many seconds
const { chromium } = require('playwright'), fs = require('fs'); const [,, port = '8765', tag = 'menu', times = '1,6', dpr = '2', ui = '', pre = ''] = process.argv;
(async () => { const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const page = await browser.newPage({ viewport: { width: 956, height: 440 }, deviceScaleFactor: +dpr }); page.on('pageerror', e => console.log('ERR', e.message)); await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
 await page.addInitScript(() => { window.requestAnimationFrame = f => { window._raf = f; return 1; }; }); await page.goto(`http://localhost:${port}/index.html`); await page.waitForFunction(() => peopleReady() && FANS.ready, null, { timeout: 90000, polling: 100 });
 if (pre) await page.evaluate(p => { (0, eval)(p); }, pre);
 const st = await page.evaluate(() => ({ mode: game.mode, cover: typeof COVER !== 'undefined' && COVER.on })); console.log(JSON.stringify(st));
 let t = 0; await page.evaluate(() => { window._pt = performance.now(); performance.now = () => window._pt; window._gr = gfxRender; });
 for (const T of times.split(',').map(Number)) { await page.evaluate(({ n }) => { gfxRender = () => {}; for (let i = 0; i < n; i++) { window._pt += 1000 / 30; const f = window._raf; if (f) f(window._pt); } gfxRender = window._gr; }, { n: Math.round((T - t) * 30) }); t = T;
  const u = await page.evaluate(() => { for (let k = 0; k < 3; k++) { window._pt += 1000 / 60; window._raf(window._pt); } return renderer.domElement.toDataURL('image/png').split(',')[1]; }); fs.writeFileSync(`/tmp/w/out/${tag}_${T}.png`, Buffer.from(u, 'base64')); console.log(T, await page.evaluate(() => JSON.stringify([game.mode, COVER.on, COVER.t]))); }
 await browser.close(); })().catch(e => { console.error(String(e.stack).slice(0, 900)); process.exit(1); });
