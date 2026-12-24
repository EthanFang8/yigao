'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), crypto = require('crypto'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const exe = crypto.randomBytes(3e6), sha = crypto.createHash('sha512').update(exe).digest('base64'); let version = '0.0.9', corrupt = true, up = true, hits = [];
  const srv = http.createServer((q, s) => { hits.push(q.url.split('?')[0]); if (q.headers['x-user-staging-id']) { console.log('带了设备编号'); process.exitCode = 1; } if (!up) { s.statusCode = 500; return s.end(); }
    if (/^\/latest(-linux)?\.yml/.test(q.url)) return s.end(`version: ${version}\nfiles:\n  - url: Yigao-${version}-Windows.exe\n    sha512: ${sha}\n    size: ${exe.length}\npath: Yigao-${version}-Windows.exe\nsha512: ${sha}\nreleaseNotes: "<p>抖音图文更稳</p><p>修了头条选图</p>"\nreleaseDate: '2026-12-24T10:00:00.000Z'\n`);
    if (q.url.endsWith('.exe')) { const b = Buffer.from(exe); if (corrupt) b[1000] ^= 1; s.setHeader('content-length', b.length); return s.end(b); } s.statusCode = 404; s.end(); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const o = 'http://127.0.0.1:' + srv.address().port, data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), cfg = path.join(data, 'up.yml');
  fs.writeFileSync(cfg, `provider: generic\nurl: ${o}\nupdaterCacheDirName: yigao-test-${process.pid}\n`);
  const env = { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: o, YIGAO_DATA: data, YIGAO_UPDATE: cfg };
  const open = async e => { const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', path.join(__dirname, '..')], env: e }); const p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', x => { console.log('界面报错', x.message); process.exitCode = 1; }); return [a, p]; };
  let [a, p] = await open(env);
  try {
    await sleep(1500); assert.equal(await p.locator('nav .up').count(), 0, '旧版本不能提示更新');
    assert.match(await p.textContent('nav .foot'), /版本 \d.*检查更新/); await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-up0.png` }); await p.click('nav [data-a=upcheck]'); await p.waitForSelector('nav >> text=已经是最新版');
    up = false; await p.click('[data-a=upcheck]'); await p.waitForSelector('text=没连上更新服务器', { timeout: 20000 }); up = true;
    version = '9.0.0'; await p.click('[data-a=upcheck]'); for (const v of ['write', 'drafts', 'history', 'accounts']) { await p.click(`nav [data-go=${v}]`); await p.waitForSelector('nav .up >> text=更新到 9.0.0'); } assert.equal(await p.locator('[data-a=upcheck]').count(), 0, '不能两处重复'); assert.equal(await p.locator('#up').isVisible(), false, '不能自己弹窗'); assert(!hits.some(h => h.endsWith('.exe')), '没点就不能下载');
    // 登录一个账号，写点草稿
    await a.evaluate(({ session }) => { global.__t.accounts.push({ id: 'u1', k: 'dy', name: '主号' }); return session.fromPartition('persist:acc-u1').cookies.set({ url: 'https://creator.douyin.com', name: 'sessionid_dy', value: '1', expirationDate: Date.now() / 1000 + 9e5 }); });
    await a.evaluate((_e, d) => require('fs').writeFileSync(d + '/accounts.json', JSON.stringify(global.__t.accounts)), data).catch(() => fs.writeFileSync(data + '/accounts.json', JSON.stringify([{ id: 'u1', k: 'dy', name: '主号' }])));
    // 还有没发完的：不许更新
    await a.evaluate(() => global.__t.jobs.push({ id: 'j', k: 'dy', s: 'ready', a: { id: 'u1', name: '主号' }, w: {} }));
    await p.click('nav .up'); await sleep(400); await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-up.png` }); assert((await p.textContent('.notes')) === '抖音图文更稳\n修了头条选图');
    await p.click('[data-a=uprun]'); await p.waitForSelector('text=还有作品没发完'); assert(!hits.some(h => h.endsWith('.exe'))); await a.evaluate(() => { global.__t.jobs.length = 0; });
    // 文件被改过：拒绝，不安装
    await p.click('[data-a=uprun]'); await p.waitForSelector('text=下载的文件不完整', { timeout: 20000 }); assert(!fs.existsSync(cfg + '.ran'));
    corrupt = false; await p.click('[data-a=upclose]'); await p.click('nav [data-go=write]'); await p.fill('#title', '更新前写的标题'); await p.click('nav .up');
    // 草稿没存上：先不装，存好了再点就行
    const jam = on => a.evaluate((_e, on) => { const fs = process.mainModule.require('fs'); fs.__o ||= fs.openSync; fs.openSync = on ? (p, ...x) => { if (/drafts\.json\.tmp$/.test(p)) throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' }); return fs.__o(p, ...x); } : fs.__o; }, on);
    await jam(true); await p.click('[data-a=upclose]'); await p.fill('#title', '更新前又改了'); await p.click('nav .up'); await p.click('[data-a=uprun]'); await p.waitForSelector('text=还没存上，存好了再点一次就装', { timeout: 20000 }); assert(!fs.existsSync(cfg + '.ran')); await jam(false);
    const closed = a.waitForEvent('close', { timeout: 20000 }); await p.click('[data-a=uprun]'); await closed;
    const ran = JSON.parse(fs.readFileSync(cfg + '.ran')); assert(ran.o.isSilent && ran.o.isForceRunAfter); assert(crypto.createHash('sha512').update(fs.readFileSync(ran.file)).digest('base64') === sha);
    [a, p] = await open(env); await p.waitForSelector('.sw[data-k=dy]'); assert.equal(await p.inputValue('#title'), '更新前又改了'); assert.equal(await a.evaluate(async ({ session }) => (await session.fromPartition('persist:acc-u1').cookies.get({ name: 'sessionid_dy' })).length), 1, '登录要留着'); await a.close();
    // 没填更新地址：不出现，也不联网
    hits = []; [a, p] = await open({ ...env, YIGAO_UPDATE: '' }); await sleep(1500); await p.click('nav [data-go=accounts]'); assert.equal(await p.locator('[data-a=upcheck],nav .up').count(), 0); assert.equal(hits.length, 0); console.log('更新测试通过');
  } catch (e) { console.log('失败', e.message); await p.screenshot({ path: '/tmp/shots/r-upfail.png' }).catch(() => {}); process.exitCode = 1; }
  await a.close().catch(() => {}); process.exit();
})();
