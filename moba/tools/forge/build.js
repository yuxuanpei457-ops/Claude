// 生成 moba/img/ 里的界面素材：node tools/forge/build.js [icons|skins|名字…]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '../..'), want = process.argv.slice(2);
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0); const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('错误', e.message, e.stack)); p.on('console', (m) => console.log(m.text())); await p.goto(`http://127.0.0.1:${s.address().port}/tools/forge/forge.html`); await p.evaluate(() => document.fonts.load('900 80px HeroTitle', '英').then(() => 1));
  const names = await p.evaluate((w) => F.jobs(w), want); for (const n of names) { const t = Date.now(), r = await p.evaluate((n) => F.run(n), n); for (const [file, url] of r) { const buf = Buffer.from(url.split(',')[1], 'base64'); fs.mkdirSync(path.join(ROOT, path.dirname(file)), { recursive: true }); fs.writeFileSync(path.join(ROOT, file), buf); console.log(file, (buf.length / 1024).toFixed(0) + 'KB', Date.now() - t + 'ms'); } }
  await b.close(); s.close();
})();
