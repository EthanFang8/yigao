'use strict';
// 后台正在自动检查更新时点「检查更新」「更新」：马上有反应，等同一次的结果，不多查一遍，也不打扰下载
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert'), Module = require('module');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const later = () => { let ok, no; const p = new Promise((a, b) => { ok = a; no = b; }); return { p, ok, no }; };
async function unit() { // 只测更新这一块，不开软件
  const cfg = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), 'up.yml'); fs.writeFileSync(cfg, ''); const load = Module._load; Module._load = (n, ...a) => n === 'electron' ? { app: { isPackaged: false } } : load(n, ...a); const make = require('../src/update'); Module._load = load;
  const fresh = () => { const x = { q: [], down: 0, ran: 0, seen: [] }; const u = { on() {}, checkForUpdates() { const l = later(); x.q.push(l); return l.p; }, async downloadUpdate() { x.down++; await sleep(80); }, quitAndInstall() { x.ran++; } }; x.up = make({ send: (_n, s) => x.seen.push(s.s + (s.msg ? ':' + s.msg : '')), busy: () => false, beforeInstall: async () => true, test: { updateConfig: cfg, updater: () => u } }); x.st = () => x.up.state(); return x; };
  const has = v => ({ isUpdateAvailable: true, updateInfo: { version: v, releaseNotes: '' } }), all = [], one = async f => { const x = fresh(); all.push(x); await sleep(600); assert.equal(x.q.length, 1, '后台自己在查'); await f(x); x.up.stop(); };
  await Promise.all([
    one(async x => { assert.equal(x.st().s, 'none', '没点就不吭声'); x.up.check(); x.up.check(); assert.equal(x.st().s, 'check', '点了马上说正在查'); assert.equal(x.q.length, 1, '不多查一遍'); x.q[0].ok({}); await sleep(20); assert.equal(x.st().s, 'latest'); x.up.check(); assert.equal(x.q.length, 2, '查完了再点，照常查'); x.q[1].ok({}); await sleep(20); assert.equal(x.st().s, 'latest'); }),
    one(async x => { x.up.check(); x.q[0].no(new Error('断网')); await sleep(20); assert.match(x.st().msg, /没连上/); x.up.check(); assert.equal(x.st().msg, ''); x.q[1].ok(has('9.0.0')); await sleep(20); assert.equal(x.st().s, 'has'); }),
    one(async x => { x.q[0].no(new Error('断网')); await sleep(20); assert.deepEqual(x.seen, ['none'], '自己查没连上，不打扰'); }),
    one(async x => { x.q[0].ok(has('9.0.0')); await sleep(20); x.up.check(); x.up.run(); x.up.run(); await sleep(20); assert.equal(x.down, 0, '等查完'); x.q[1].ok(has('9.0.0')); await sleep(30); assert.equal(x.st().s, 'down', '查完接着更新，不能点了没反应'); x.up.check(); assert.equal(x.st().s, 'down', '下载时点检查不影响'); assert.equal(x.q.length, 2); await sleep(150); assert.equal(x.down, 1, '只下载一次'); assert.equal(x.ran, 1); assert.equal(x.st().s, 'ready'); x.up.check(); assert.equal(x.st().s, 'ready'); assert.equal(x.q.length, 2); })
  ]); console.log('1 状态都对');
}
(async () => {
  let a; try {
    await unit();
    let up = true, hits = 0; const wait = []; const srv = http.createServer((q, s) => { hits++; wait.push(() => { if (!up) { s.statusCode = 500; return s.end(); } s.end(`version: 0.0.9\nfiles:\n  - url: a.exe\n    sha512: a\n    size: 1\npath: a.exe\nsha512: a\nreleaseDate: '2026-12-24T10:00:00.000Z'\n`); }); }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const o = 'http://127.0.0.1:' + srv.address().port;
    for (const ok of [true, false]) { // 真的开软件，后台那次卡在半路时点
      up = ok; hits = 0; wait.length = 0; const data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), cfg = path.join(data, 'up.yml'); fs.writeFileSync(cfg, `provider: generic\nurl: ${o}\nupdaterCacheDirName: yigao-check-${process.pid}\n`);
      a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', path.join(__dirname, '..')], env: { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: o, YIGAO_DATA: data, YIGAO_UPDATE: cfg } }); const p = await a.firstWindow(); p.setDefaultTimeout(5000); p.on('pageerror', x => { console.log('界面报错', x.message); process.exitCode = 1; });
      for (let i = 0; !hits && i < 80; i++) await sleep(100); assert.equal(hits, 1); await p.click('nav [data-a=upcheck]'); await p.waitForSelector('nav [data-a=upcheck]:disabled >> text=正在检查'); await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-check.png` }); assert.equal(hits, 1); wait.shift()();
      if (!ok) for (let i = 0; i < 20 && !await p.locator('text=没连上更新服务器').count(); i++) { wait.shift()?.(); await sleep(200); } // 没连上时它自己会多试几次
      await p.waitForSelector(ok ? 'nav >> text=已经是最新版' : 'nav >> text=没连上更新服务器'); await p.waitForSelector('nav [data-a=upcheck]:enabled'); await a.close(); a = null; console.log(ok ? '2 正在自动查时点，查完说已经是最新版' : '3 没连上也说清楚，还能再点');
    } console.log('检查更新全部通过');
  } catch (e) { console.log('失败', e.message.split('\n').slice(0, 5).join(' ')); process.exitCode = 1; }
  await a?.close().catch(() => {}); process.exit();
})();
