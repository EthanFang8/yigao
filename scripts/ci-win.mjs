// 只在 GitHub 的 Windows 机器上跑，会真的安装软件，别在自己电脑上跑。
// 装上一个公开版 → 放好账号、草稿和记录 → 在软件里点更新 → 装上这次的安装包 → 看版本和资料
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import assert from 'node:assert'; import { spawn, execFileSync } from 'node:child_process';
if (!process.env.GITHUB_ACTIONS || process.platform !== 'win32') { console.error('只在 GitHub 的 Windows 机器上跑'); process.exit(1); }
const [out, shots] = process.argv.slice(2).map(p => path.resolve(p)), v = JSON.parse(fs.readFileSync('package.json', 'utf8')).version, repo = process.env.GITHUB_REPOSITORY;
const sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (f, what, ms = 90000) => { const e = Date.now() + ms; for (;;) { const r = await Promise.resolve().then(f).catch(() => null); if (r) return r; if (Date.now() > e) throw new Error('等不到：' + what); await sleep(500); } };
const ps = c => execFileSync('powershell', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim(), say = (t, m) => console.log(`::notice title=${t}::${m}`);
const apps = path.join(process.env.LOCALAPPDATA, 'Programs'), data = path.join(process.env.APPDATA, 'Yigao'), J = n => JSON.parse(fs.readFileSync(path.join(data, n + '.json'), 'utf8'));
const find = () => fs.existsSync(apps) && fs.readdirSync(apps).map(d => path.join(apps, d, 'Yigao.exe')).find(f => fs.existsSync(f));
const ver = f => ps(`(Get-Item '${f}').VersionInfo.ProductVersion`).split('.').slice(0, 3).join('.'), running = () => ps(`@(Get-Process Yigao -ErrorAction SilentlyContinue).Count`) !== '0', stop = async () => { ps('Get-Process Yigao -ErrorAction SilentlyContinue | Stop-Process -Force'); await sleep(2000); };
const install = async f => { execFileSync(f, ['/S'], { stdio: 'inherit' }); return until(find, '装好 ' + path.basename(f)); };
fs.mkdirSync(shots, { recursive: true });

// 打开软件，像人一样在界面上点
async function open(exe) {
  spawn(exe, ['--remote-debugging-port=9333'], { detached: true, stdio: 'ignore' }).unref();
  const t = await until(async () => (await (await fetch('http://127.0.0.1:9333/json')).json()).find(t => t.type === 'page' && /ui\/index\.html/.test(t.url)), '软件界面');
  const ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(); let n = 0; await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = m => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); wait.delete(d.id); };
  const cdp = (method, params = {}) => new Promise((r, j) => { const id = ++n; wait.set(id, d => d.error ? j(new Error(d.error.message)) : r(d.result)); ws.send(JSON.stringify({ id, method, params })); });
  const js = async e => { const r = await cdp('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
  await until(() => js(`!!document.querySelector('h1')`), '第一页');
  return { js, shot: async x => fs.writeFileSync(path.join(shots, x + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64')) };
}

// 上一个公开版。这次的版本已经公开过时，就跟再上一个比
const rels = await (await fetch(`https://api.github.com/repos/${repo}/releases`, { headers: { authorization: 'Bearer ' + process.env.GH_TOKEN } })).json();
const rel = rels.find(r => !r.draft && !r.prerelease && r.tag_name !== 'v' + v && r.assets.some(a => a.name.endsWith('-Windows.exe')) && r.assets.some(a => a.name === 'latest.yml')); assert(rel, '找不到上一个公开版');
const as = rel.assets.find(a => a.name.endsWith('-Windows.exe')), oldExe = path.join(process.env.RUNNER_TEMP, as.name); fs.writeFileSync(oldExe, Buffer.from(await (await fetch(as.browser_download_url)).arrayBuffer()));

// 放好资料再打开
const draft = { id: 'ci-1', name: '', at: Date.now(), kind: 'image', title: '更新前写的标题', body: '更新前写的正文', tags: ['日落'], media: [], cover: null, ai: false, over: {}, exs: {}, pm: {}, r0: '' };
const seed = { accounts: [{ id: 'ci-xhs', k: 'xhs', name: '主号', trust: true }, { id: 'ci-tt', k: 'tt', name: '小号', trust: true }], drafts: { list: [draft] }, prefs: { cur: 'ci-1', on: { xhs: true }, safe: { 'ci-tt': true } }, history: [{ t: '以前发的', d: Date.now() - 864e5, thumb: '', r: [{ k: 'xhs', acc: 'ci-xhs', s: 'done' }], w: { kind: 'image', title: '以前发的', body: '', tags: [], over: {}, exs: {}, media: [] } }] };
fs.mkdirSync(data, { recursive: true }); for (const [n, x] of Object.entries(seed)) fs.writeFileSync(path.join(data, n + '.json'), JSON.stringify(x));
let exe = await install(oldExe); const from = ver(exe); assert.equal('v' + from, rel.tag_name); say('先装旧版', `${from}，在 ${path.dirname(exe)}`);

// 旧版只把更新地址换成本机，其余原样
const hits = [], srv = http.createServer((q, s) => { const f = path.join(out, path.basename(decodeURIComponent(q.url.split('?')[0]))); hits.push(path.basename(f)); if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-length', fs.statSync(f).size); fs.createReadStream(f).pipe(s); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
const yml = path.join(path.dirname(exe), 'resources', 'app-update.yml'); assert.match(fs.readFileSync(yml, 'utf8'), /provider: github/); fs.writeFileSync(yml, `provider: generic\nurl: http://127.0.0.1:${srv.address().port}\nupdaterCacheDirName: yigao-updater\n`);
let ui = await open(exe); assert.equal(await ui.js(`document.querySelector('#title').value`), draft.title);
await until(() => ui.js(`document.querySelector('nav .up')?.textContent.includes('更新到 ${v}')`), '左下角出现新版'); await ui.shot('1-旧版看到新版'); await ui.js(`document.querySelector('nav .up').click()`); await ui.js(`document.querySelector('[data-a=uprun]').click()`);
await until(() => { exe = find(); return exe && ver(exe) === v; }, '换成新版', 240000); await until(running, '自己重开', 60000); await sleep(5000); say('在软件里点更新', `${from} → ${v}，装好后自己重开了；下载了 ${hits.join('、')}`);

// 资料都在，更新地址换回正式的，桌面图标和许可证也在
await stop(); ui = await open(exe); await sleep(1500);
assert.equal(await ui.js(`document.querySelector('#title').value`), draft.title); assert.match(await ui.js(`document.querySelector('nav .foot').textContent`), new RegExp(v.replace(/\./g, '\\.'))); await ui.shot('2-新版打开');
await ui.js(`document.querySelector('nav [data-go=accounts]').click()`); await sleep(800); const names = await ui.js(`[...document.querySelectorAll('input.name')].map(e => e.value).join()`); assert(names.includes('主号') && names.includes('小号'), names); assert.equal(await ui.js(`document.querySelectorAll('[data-a=safe][aria-checked=true]').length`), 1); await ui.shot('3-账号');
await ui.js(`document.querySelector('nav [data-go=history]').click()`); await sleep(500); assert.equal(await ui.js(`document.querySelectorAll('.hist').length`), 1);
assert.deepEqual(J('accounts').map(a => a.id).sort(), ['ci-tt', 'ci-xhs']); assert.equal(J('drafts').list[0].body, draft.body); assert.equal(J('history')[0].t, '以前发的');
// 在真 Windows 上写字、存盘、留备份
await ui.js(`document.querySelector('nav [data-go=write]').click()`); await sleep(500); await ui.js(`(e => { e.value = '新版里写的'; e.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('#title'))`); await until(() => J('drafts').list[0].title === '新版里写的', '新版存草稿', 10000); assert.equal(await ui.js(`document.querySelectorAll('.alarm').length`), 0); assert(fs.existsSync(path.join(data, 'drafts.json.bak')));
const root = path.dirname(exe); assert.match(fs.readFileSync(path.join(root, 'resources', 'app-update.yml'), 'utf8'), /provider: github/); for (const f of ['LICENSE', 'NOTICE.md']) assert(fs.existsSync(path.join(root, 'resources', f)), f);
assert(ps(`Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) '一稿.lnk')`) === 'True' || ps(`@(Get-ChildItem ([Environment]::GetFolderPath('Desktop')) -Filter *.lnk).Count`) !== '0', '桌面图标'); await stop();

// 换一台没装过的：卸掉、清空，直接装这一版
const un = fs.readdirSync(root).find(f => /^Uninstall .*\.exe$/i.test(f)); execFileSync(path.join(root, un), ['/S', '_?=' + root]); await until(() => !fs.existsSync(exe), '卸载'); assert(fs.existsSync(path.join(data, 'drafts.json')), '卸载不能删资料'); fs.renameSync(data, data + '-old'); fs.rmSync(root, { recursive: true, force: true });
exe = await install(path.join(out, `Yigao-${v}-Windows.exe`)); assert.equal(ver(exe), v); ui = await open(exe); await sleep(1500); assert.equal(await ui.js(`document.querySelector('#title').value`), ''); await ui.shot('4-第一次装'); await stop();
say('检查通过', `从 ${from} 更新到 ${v}，账号、草稿、记录都在；没装过的电脑直接装也能打开`); srv.close(); process.exit(0);
