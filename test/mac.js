'use strict';
// Mac 版才有的几处，在别的系统上也能跑：Edge 装在哪、全选用哪个键、有没有菜单、有新版只打开下载页
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const { find } = require('../src/edge'), { Driver } = require('../src/driver');
(async () => {
  let a, p, srv;
  try {
    // Edge：装给所有人的、只装给自己的、没装
    const t = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), root = path.join(t, 'root'), home = path.join(t, 'home'), app = d => path.join(d, 'Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'), put = f => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); }, o = { platform: 'darwin', root, home };
    assert.equal(find('', o), null); put(app(home)); assert.equal(find('', o), app(home)); put(app(root)); assert.equal(find('', o), app(root));
    // Windows 找的地方不变
    const win = path.join(t, 'pf', 'Microsoft', 'Edge', 'Application', 'msedge.exe'); put(win); assert.equal(find('', { platform: 'win32', env: { ProgramFiles: path.join(t, 'pf') } }), win); assert.equal(find('', { platform: 'linux' }), null);
    // 全选：Mac 用 ⌘，也不带 Windows 的键码；Windows 照旧
    const keys = async mac => { const l = [], d = new Driver({ once() {}, isDestroyed: () => false, debugger: { sendCommand: async (m, x) => { if (m === 'Input.dispatchKeyEvent') l.push(x); return {}; } } }, { onState() {}, mac }); let text = '旧的'; d.find = async () => 'o'; d.on = async (_o, f) => /isConnected/.test(f) ? text : null; const c = d.cmd.bind(d); d.cmd = (m, x) => { if (m === 'Input.insertText') text = x.text; return c(m, x); }; await d.type(['x'], '新的', 1); return l; };
    const m = await keys(true), w = await keys(false); assert.equal(m[0].modifiers, 4); assert(!m.some(x => 'nativeVirtualKeyCode' in x)); assert.equal(w[0].modifiers, 2); assert(w.every(x => x.nativeVirtualKeyCode === x.windowsVirtualKeyCode)); assert.deepEqual(m[0].commands, ['selectAll']);
    console.log('1 Edge 的位置和按键都对');

    let version = '', hits = []; // 空的就是最新公开版里没有 Mac 的文件
    srv = http.createServer((q, s) => { hits.push(q.url.split('?')[0]); if (version && /^\/latest(-linux|-mac)?\.yml/.test(q.url)) return s.end(`version: ${version}\nfiles:\n  - url: Yigao-${version}-Mac.dmg\n    sha512: AAAA\n    size: 9\npath: Yigao-${version}-Mac.dmg\nsha512: AAAA\nreleaseNotes: "<p>Mac 能用了</p>"\nreleaseDate: '2026-12-24T10:00:00.000Z'\n`); s.statusCode = 404; s.end(); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r)); const u = 'http://127.0.0.1:' + srv.address().port, data = path.join(t, 'data'), cfg = path.join(t, 'up.yml'); fs.writeFileSync(cfg, `provider: generic\nurl: ${u}\nupdaterCacheDirName: yigao-test-${process.pid}\n`);
    a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', path.join(__dirname, '..')], env: { ...process.env, YIGAO_MAC: '1', YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: u, YIGAO_DATA: data, YIGAO_UPDATE: cfg } });
    p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', x => { console.log('界面报错', x.message); process.exitCode = 1; });
    await a.evaluate(({ shell }) => { global.__o = []; shell.openExternal = async u => { global.__o.push(u); }; });
    const menu = await a.evaluate(({ Menu }) => Menu.getApplicationMenu().items.map(i => [i.label, i.submenu.items.map(x => x.role).filter(Boolean)])); assert.deepEqual(menu.map(x => x[0]), ['一稿', '编辑', '窗口']); for (const r of ['copy', 'paste', 'cut', 'selectall', 'undo']) assert(menu[1][1].map(x => x.toLowerCase()).includes(r), r);
    console.log('2 有菜单，复制粘贴能用');
    await sleep(1200); await p.click('nav [data-a=upcheck]'); await p.waitForSelector('nav >> text=已经是最新版'); assert.equal(await p.locator('text=没连上更新服务器').count(), 0);
    version = '9.0.0'; await p.click('nav [data-a=upcheck]'); await p.click('nav .up'); await p.waitForSelector('#up >> text=拖进「应用程序」'); await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-mac-up.png` });
    hits = []; await p.click('#up >> text=去下载'); await sleep(500); assert.deepEqual(await a.evaluate(() => global.__o), ['https://github.com/EthanFang8/yigao/releases/latest']); assert.deepEqual(hits, [], '不能自己下载'); assert(!fs.existsSync(cfg + '.ran')); assert.equal(await p.locator('text=正在下载').count(), 0);
    console.log('3 有新版只打开下载页\nMac 的几处全部通过');
  } catch (e) { console.log('失败', e.message); process.exitCode = 1; }
  await a?.close().catch(() => {}); srv?.close(); process.exit();
})();
