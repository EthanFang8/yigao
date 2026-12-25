// 只在 GitHub 的 Mac 机器上跑，会真的装软件、改系统语言，别在自己电脑上跑。
// 一：从 dmg 装上、打开、写字、复制粘贴、关掉再开、换成新版再开，资料都在
// 二：用本机的模拟网页，把图文和视频各填一遍，视频号用机器上真的 Edge
// 三：带着「网上下载」的标记打开一次，看系统怎么拦
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert'; import { createRequire } from 'node:module'; import { spawn, execFileSync, spawnSync } from 'node:child_process';
if (!process.env.GITHUB_ACTIONS || process.platform !== 'darwin') { console.error('只在 GitHub 的 Mac 机器上跑'); process.exit(1); }
const require = createRequire(import.meta.url), [out, shots, media] = process.argv.slice(2).map(p => path.resolve(p)), v = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
const sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (f, what, ms = 60000) => { const e = Date.now() + ms; let last; for (;;) { const r = await Promise.resolve().then(f).catch(x => { last = x; return null; }); if (r) return r; if (Date.now() > e) throw new Error('等不到：' + what + (last ? '（' + last.message + '）' : '')); await sleep(400); } };
const sh = (c, ...a) => execFileSync(c, a, { encoding: 'utf8', timeout: 120000 }).trim(), all = (c, ...a) => { const r = spawnSync(c, a, { encoding: 'utf8', timeout: 20000 }); return `${r.stdout || ''}${r.stderr || ''}${r.error ? '（' + r.error.code + '）' : ''}`.trim(); };
const box = `${sh('sw_vers', '-productVersion')} ${process.arch}`, say = (t, m) => console.log(`::notice title=Mac ${box} ${t}::${String(m).replace(/\n/g, '；')}`), look = n => { console.log('看一眼', n, Math.round(performance.now() / 1000) + 's'); const r = spawnSync('screencapture', ['-x', path.join(shots, n + '.png')], { timeout: 15000 }); if (r.error) console.log('截图没成', r.error.code); };
const app = '/Applications/一稿.app', data = path.join(os.homedir(), 'Library', 'Application Support', 'Yigao'), J = n => JSON.parse(fs.readFileSync(path.join(data, n + '.json'), 'utf8'));
const pid = () => all('pgrep', '-f', app + '/Contents/MacOS/').split('\n')[0], front = () => (/"LSDisplayName"="(.*)"/.exec(all('lsappinfo', 'info', '-only', 'name', all('lsappinfo', 'front'))) || [])[1] || '不知道';
const keys = (k, mod = 'command down') => all('osascript', '-e', `tell application "System Events" to keystroke "${k}" using {${mod}}`);
fs.mkdirSync(shots, { recursive: true });

async function cdp(port, pick, what) {
  const t = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(pick), what), ws = new WebSocket(t.webSocketDebuggerUrl), wait = new Map(); let n = 0; await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = m => { const d = JSON.parse(m.data); wait.get(d.id)?.(d); wait.delete(d.id); };
  const send = (method, params = {}) => new Promise((r, j) => { const id = ++n; setTimeout(() => j(new Error(method + ' 没有回应')), 150000).unref(); wait.set(id, d => d.error ? j(new Error(d.error.message)) : r(d.result)); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (e, more) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, ...more }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return { js, send, shot: async x => fs.writeFileSync(path.join(shots, x + '.png'), Buffer.from((await send('Page.captureScreenshot')).data, 'base64')) };
}
const isUi = t => t.type === 'page' && /ui\/index\.html/.test(t.url);
async function open() { sh('open', '-a', app, '--args', '--remote-debugging-port=9333'); const ui = await cdp(9333, isUi, '软件界面'); await until(() => ui.js(`!!document.querySelector('h1')`), '第一页'); await sleep(1200); return ui; }
// 第二个头条账号是不是还认得（ok 是软件自己看登录记录得出的）
const ok = ui => ui.js(`api.load().then(d=>d.accounts.filter(a=>a.k==='tt').at(-1).ok)`);
// 系统有没有因为一稿去问某个权限
const heard = (what, ms) => all('log', 'show', '--last', Math.ceil(ms / 1000 + 5) + 's', '--style', 'compact', '--predicate', `process == "tccd" AND eventMessage MATCHES ".*(${what}).*"`).split('\n').filter(l => /PROMPT/i.test(l) && new RegExp(what).test(l));
const gone = () => until(() => !pid(), '软件退出', 20000);
const put = (sel, t) => `(e=>{e.value=${JSON.stringify(t)};e.dispatchEvent(new Event('input',{bubbles:true}))})(document.querySelector('${sel}'))`;

async function installed() {
  const mnt = fs.mkdtempSync(path.join(os.tmpdir(), 'dmg-')); sh('hdiutil', 'attach', path.join(out, `Yigao-${v}-Mac.dmg`), '-mountpoint', mnt); sh('open', mnt); await sleep(6000); look('0-dmg'); console.log(fs.readdirSync(mnt)); assert(fs.existsSync(path.join(mnt, '第一次打开看这里.txt')));
  sh('ditto', path.join(mnt, '一稿.app'), app); sh('hdiutil', 'detach', mnt, '-force');
  const c = path.join(app, 'Contents'), info = JSON.parse(sh('plutil', '-convert', 'json', '-o', '-', path.join(c, 'Info.plist')));
  sh('codesign', '--verify', '--deep', '--strict', app); assert.match(all('codesign', '-dvv', app), /Signature=adhoc/); sh('lipo', path.join(c, 'MacOS', '一稿'), '-verify_arch', 'arm64', 'x86_64');
  assert.equal(info.CFBundleShortVersionString, v); assert.equal(info.CFBundleIdentifier, 'app.yigao.desktop'); for (const f of ['LICENSE', 'NOTICE.md']) assert(fs.existsSync(path.join(c, 'Resources', f)), f); assert.match(fs.readFileSync(path.join(c, 'Resources', 'app-update.yml'), 'utf8'), /provider: github/);
  say('装好', `两种芯片都有，签名完整，最低系统 ${info.LSMinimumSystemVersion}，装好后 ${sh('du', '-sh', app).split('\t')[0]}`);

  const draft = { id: 'ci-1', name: '', at: Date.now(), kind: 'image', title: '以前写的标题', body: '以前写的正文', tags: ['日落'], media: [], cover: null, ai: false, over: {}, exs: {}, pm: {}, r0: '' };
  fs.mkdirSync(data, { recursive: true }); for (const [n, x] of Object.entries({ accounts: [{ id: 'ci-tt', k: 'tt', name: '小号', trust: true }], drafts: { list: [draft] }, prefs: { cur: 'ci-1', on: { xhs: true } }, history: [] })) fs.writeFileSync(path.join(data, n + '.json'), JSON.stringify(x));
  let ui = await open(); look('1-打开'); await ui.shot('1-界面'); assert.equal(await ui.js(`document.querySelector('#title').value`), draft.title); assert.match(await ui.js(`document.querySelector('nav .foot').textContent`), new RegExp(v.replace(/\./g, '\\.')));
  // 用真的键盘快捷键复制粘贴
  execFileSync('pbcopy', { input: '粘贴进来的字', env: { ...process.env, LANG: 'zh_CN.UTF-8' } }); await ui.js(`document.querySelector('#title').focus()`); const k = keys('a') + keys('v'); await sleep(1000); const pasted = await ui.js(`document.querySelector('#title').value`); look('2-粘贴'); assert.equal(pasted, '粘贴进来的字', k);
  await until(() => J('drafts').list[0].title === '粘贴进来的字', '存草稿', 10000); say('快捷键', '⌘A 全选、⌘V 粘贴能用，草稿存上了');
  await ui.js(`document.querySelector('nav [data-a=upcheck]').click()`); await sleep(6000); say('检查更新', await ui.js(`document.querySelector('nav .foot').textContent`));
  await ui.js(`document.querySelector('nav [data-go=accounts]').click()`); await sleep(800); await ui.shot('3-账号'); assert.match(await ui.js(`document.querySelector('.pl li:nth-child(3)').textContent`), /专用 Edge 窗口/, '机器上有 Edge，应该找得到');
  // 视频号以外的平台要在软件里登录：打开真的登录页，只看能不能显示，不登录。最后一个留着，放一条假的登录记录，好看换版本后还在不在
  const t0 = Date.now(); for (const k of ['dy', 'tt']) {
    await ui.js(`document.querySelector('[data-a=login][data-k=${k}]').click()`); const pg = await cdp(9333, t => t.type === 'page' && !isUi(t) && /^https/.test(t.url), k + ' 登录页'), seen = () => pg.js(`document.readyState+' '+location.host+location.pathname+' 字数'+(document.body?.innerText.trim().length||0)+' 图'+document.images.length`);
    await until(async () => +/字数(\d+)/.exec(await seen())[1] > 20, k + ' 登录页有内容', 30000).catch(e => say('留意', e.message)); await sleep(5000); say('登录页', `${k}：${await seen().catch(e => e.message)}`); look('4-登录页-' + k);
    if (k === 'tt') { await pg.send('Network.setCookie', { name: 'sessionid', value: 'ci', domain: '.toutiao.com', path: '/', secure: true, httpOnly: true, expires: Date.now() / 1000 + 9e6 }); await sleep(1500); if (await ui.js(`!document.querySelector('#login').hidden`)) await ui.js(`document.querySelector('[data-a=logindone]').click()`); await until(() => J('accounts').length === 2, '加上第二个头条账号', 15000); }
    else { await ui.js(`document.querySelector('[data-a=logincancel]').click()`); await sleep(1500); }
  }
  const mic = heard('kTCCServiceMicrophone|kTCCServiceCamera', Date.now() - t0); say('麦克风', mic.length ? `被问了，来问的是 ${all('ps', '-o', 'comm=', '-p', /msgID=(\d+)/.exec(mic[0])?.[1] || '1')}` : '登录页没有惊动系统的麦克风和摄像头提示'); console.log(all('system_profiler', 'SPAudioDataType')); all('pkill', '-9', 'UserNotificationCenter');
  assert.equal(await ok(ui), true, '刚放的登录记录要认得');
  // 最小化再从程序坞点回来；按 ⌘W 关掉，再打开
  keys('m'); await sleep(2500); sh('open', '-a', app); await sleep(2500); look('5-点回来'); keys('w'); await gone(); ui = await open(); assert.equal(await ui.js(`document.querySelector('#title').value`), '粘贴进来的字'); say('关掉再开', '⌘W 后正常退出，再打开草稿还在');
  const chain = all('security', 'find-generic-password', '-s', 'Yigao Safe Storage'); look('6-第二次打开'); keys('q'); await gone(); say('钥匙串', /Yigao Safe Storage/.test(chain) ? '登录信息的钥匙存在钥匙串里，第二次打开没有再问' : '没找到：' + chain.slice(0, 200));
}

async function filling(kind) {
  const { srv, posted } = require('../test/mock'); posted.length = 0; if (!srv.listening) await new Promise(r => srv.listen(0, '127.0.0.1', r)); const origin = 'http://127.0.0.1:' + srv.address().port, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-'));
  const src = path.join(dir, '我的 素材'); fs.cpSync(media, src, { recursive: true }); // 路径里有中文和空格也要能放进去
  const files = kind === 'video' ? [src + '/v.mp4'] : [1, 2, 3].map(i => `${src}/${i}.png`), names = files.map(f => path.basename(f));
  const p = spawn(require('electron'), ['--inspect=9240', '--remote-debugging-port=9334', '--no-proxy-server', process.cwd()], { stdio: 'ignore', env: { ...process.env, YIGAO_TEST: path.resolve('test/patch.js'), YIGAO_ORIGIN: origin, YIGAO_DATA: dir } });
  let M; try {
    const ui = await cdp(9334, isUi, '软件界面'), main = await cdp(9240, () => true, '主程序'); M = e => main.js(`(async()=>{const T=global.__t,{dialog,shell}=process.mainModule.require('electron');${e}})()`); await until(() => ui.js(`!!document.querySelector('h1')`), '第一页'); await sleep(800);
    await M(`dialog.showOpenDialog=async()=>({filePaths:${JSON.stringify(files)}});global.__o=[];shell.openExternal=async u=>{global.__o.push(u)}`);
    const click = s => ui.js(`(b=>{if(!b)throw new Error('没有 '+${JSON.stringify(s)});b.click()})(document.querySelector(${JSON.stringify(s)}))`), st = () => M(`return Object.fromEntries(T.jobs.map(j=>[j.k,j.s+(j.msg?':'+j.msg:'')+(j.manual?'|手动':'')]))`);
    const inPage = (who, code) => M(`const j=T.jobs.find(j=>j.k==='${who}');const code=${JSON.stringify(`(()=>{const f=(r,s)=>{for(const e of r.querySelectorAll('*')){if(e.matches(s))return e;if(e.shadowRoot){const x=f(e.shadowRoot,s);if(x)return x}}};${code}})()`)};return j.tab?(await j.tab.cmd('Runtime.evaluate',{expression:code,returnByValue:true})).result.value:j.view.webContents.executeJavaScript(code)`);
    const ks = ['dy', 'ks', 'tt', 'xhs', 'x'];
    for (const [i, k] of ks.entries()) { await click('nav [data-go=accounts]'); await sleep(300); await click(`[data-a=login][data-k=${k}]`); await until(() => M(`const w=T.login?.view.webContents;return w&&w.getURL().endsWith('/login')&&!w.isLoading()`), '登录页 ' + k); await sleep(300); await M(`T.login.view.webContents.executeJavaScript("document.querySelector('#ok').click()")`); await until(() => M(`return T.accounts.length===${i + 1}`), '加账号 ' + k); await sleep(300); }
    await click('nav [data-go=write]'); await sleep(300); if (kind === 'video') { await click('[data-a=kind][data-v=video]'); await sleep(300); } await click('[data-a=pick]'); await sleep(1500);
    await ui.js(put('#title', '傍晚六点，上山等一场日落')); await ui.js(put('#body', '第一行：云压得很低。\n第二行 <b>不是标签</b>')); await sleep(400);
    if (await ui.js(`document.querySelector('.sw[data-k=sph]').getAttribute('aria-checked')`) !== 'true') await click('.sw[data-k=sph]'); await sleep(400); await click('.go[data-go=tune]'); await sleep(600); await ui.shot(`m-${kind}-1-微调`); await click('[data-a=start]');
    await until(async () => (await st()).ks === 'verify', '快手停在验证'); await M(`T.jobs.find(j=>j.k==='ks').view.webContents.executeJavaScript("document.querySelector('#cap').click()")`);
    await until(async () => /^login/.test((await st()).sph || ''), 'Edge 窗口等扫码').catch(async e => { look(`m-${kind}-卡住`); throw new Error(e.message + JSON.stringify(await st()) + await M(`const o=[];for(const j of T.jobs){const w=j.view?.webContents;if(w)o.push([j.k,j.now,w.getURL(),w.isLoading(),w.isCrashed(),await Promise.race([w.executeJavaScript("document.readyState+' '+document.visibilityState+' '+!!document.querySelector('#captcha_container')"),new Promise(r=>setTimeout(r,3000,'网页没有回应'))])].join())}return ' '+o.join('；')`)); }); await sleep(1500); look(`m-${kind}-2-Edge扫码`); const f1 = front(); await click('.jobs button:nth-child(3)'); await sleep(400); await click('[data-a=front]'); await sleep(1500); look(`m-${kind}-3-点了显示窗口`); say('Edge 窗口', `弹出时最前面是 ${f1}，点「显示窗口」后是 ${front()}`);
    // 这一步要写登录记录，Edge 会去开钥匙串。刚装好、没用过的 Edge 在慢的机器上会卡一阵
    const t1 = Date.now(); await inPage('sph', `f(document,'#ok').click()`); console.log(`Edge 里点登录用了 ${((Date.now() - t1) / 1000).toFixed(1)} 秒；钥匙串提示：${all('pgrep', '-l', 'SecurityAgent') || '没有'}`);
    await until(async () => Object.values(await st()).every(s => s.startsWith('ready')), '全部填好', 90000).catch(async e => { throw new Error(e.message + JSON.stringify(await st())); }); const s = await st(); console.log(kind, s); assert(!/手动/.test(s.sph), '视频号应该在 Edge 窗口里填好'); assert.equal(posted.length, 0, '没点发布就发出去了'); look(`m-${kind}-4-都填好`);
    if (kind === 'image') await dragging(ui, M, click, names);
    // 像人一样自己点发布，看交上去的是不是写的那些
    // 软件只认真的点击，所以要用鼠标事件，不能用脚本去点
    for (const k of ['dy', 'ks', 'sph', 'tt']) {
      const [x, y] = await inPage(k, `const b=[...document.querySelectorAll('button')].concat([f(document,'button')]).find(b=>b&&/^(发布|发表)$/.test(b.textContent.trim())),r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]`);
      await M(`const j=T.jobs.find(j=>j.k==='${k}');if(j.tab){for(const type of ['mousePressed','mouseReleased'])await j.tab.cmd('Input.dispatchMouseEvent',{type,x:${x},y:${y},button:'left',clickCount:1});return}const w=j.view.webContents,z=w.getZoomFactor();for(const type of ['mouseDown','mouseUp'])w.sendInputEvent({type,x:Math.round(${x}*z),y:Math.round(${y}*z),button:'left',clickCount:1})`);
      await until(() => posted.some(p => p.k === k), k + ' 交上去', 15000);
    }
    assert.equal(posted.length, 4); console.log(JSON.stringify(posted)); for (const x of posted) assert.deepEqual(x.files, names, x.k);
    const dy = posted.find(x => x.k === 'dy'), sph = posted.find(x => x.k === 'sph'); assert.equal(dy.t, '傍晚六点，上山等一场日落'); assert(!dy.b.includes('旧草稿'), '旧内容没清掉：' + dy.b); for (const x of [dy, sph]) assert(x.b.includes('第二行 <b>不是标签</b>'), x.k + x.b);
    await until(async () => { const s = await st(); return ['dy', 'ks', 'sph', 'tt'].every(k => s[k] === 'done'); }, '认出已提交', 30000); say(kind === 'video' ? '视频' : '图文', '抖音、快手、头条在软件里填好，视频号在真的 Edge 窗口里填好；都停在发布前，点了才算交');
    // Mac 上关掉最后一个窗口，Edge 自己还开着，再发一次要能打开
    await click('[data-a=finish]').catch(() => {}); await sleep(300); await click('[data-a=finish]').catch(() => {});
  } finally { const edge = () => all('pgrep', '-f', dir + '/edge-window').split('\n').filter(Boolean).length, n = edge(); await M(`setTimeout(()=>process.mainModule.require('electron').app.quit(),200)`).catch(() => {}); await Promise.race([new Promise(r => p.once('exit', r)), sleep(9000)]); if (p.exitCode === null) console.log('9 秒还没退出'); p.kill('SIGKILL'); await sleep(1500); console.log(`专用 Edge 进程：退出前 ${n}，退出后 ${edge()}`); if (n && edge()) say('留意', '一稿退出后专用 Edge 还在'); all('pkill', '-9', '-f', dir); }
}
// 从软件里把图拖进小红书的页面。只用来测，真的小红书页面里不跑任何脚本
async function dragging(ui, M, click, names) {
  sh('swiftc', '-O', 'scripts/ci-mac.swift', '-o', path.join(os.tmpdir(), 'drag')); await click('.jobs button:nth-child(4)'); await sleep(1200);
  await M(`const w=T.jobs.find(j=>j.k==='xhs').view.webContents;await w.executeJavaScript("document.addEventListener('dragover',e=>e.preventDefault());document.addEventListener('drop',e=>{e.preventDefault();self.got=[...e.dataTransfer.files].map(f=>f.name)});1");T.win.show();T.win.focus()`); all('osascript', '-e', `tell application "System Events" to set frontmost of (first process whose unix id is ${await M('return process.pid')}) to true`); await sleep(800);
  const w = await M(`return T.win.getContentBounds()`), g = JSON.parse(await ui.js(`JSON.stringify(document.querySelector('.grab').getBoundingClientRect())`)), h = JSON.parse(await ui.js(`JSON.stringify(document.querySelector('#hole').getBoundingClientRect())`));
  look('m-image-5-拖之前'); all(path.join(os.tmpdir(), 'drag'), ...[w.x + g.x + 40, w.y + g.y + g.height / 2, w.x + h.x + h.width / 2, w.y + h.y + h.height / 2].map(String)); await sleep(1500); look('m-image-6-拖之后');
  const got = await M(`return T.jobs.find(j=>j.k==='xhs').view.webContents.executeJavaScript('self.got||null')`); say('拖图', got ? `拖进页面 ${got.length} 张：${got.join('、')}` : '没拖进去'); assert.deepEqual(got && [...got].sort(), names);
}

async function blocked() {
  all('pkill', '-9', 'UserNotificationCenter');
  sh('xattr', '-w', 'com.apple.quarantine', `0083;${Math.floor(Date.now() / 1000).toString(16)};Safari;`, app); say('系统怎么判', all('spctl', '-a', '-vv', app)); spawn('open', [app], { stdio: 'ignore', detached: true }).unref(); for (const n of [1, 2, 3]) { await sleep(20000); look('9-第一次打开被拦-' + n); }
  all('open', 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Security'); await sleep(8000); look('9-隐私与安全性');
}

async function renewed() {
  all('xattr', '-dr', 'com.apple.quarantine', app); all('pkill', '-9', 'CoreServicesUIAgent');
  // 换成「新版」：内容变了，签名也跟着变，看系统会不会要用户重新允许读钥匙串
  sh('plutil', '-replace', 'NSHumanReadableCopyright', '-string', 'next', path.join(app, 'Contents', 'Info.plist')); sh('codesign', '--force', '--sign', '-', '--preserve-metadata=entitlements', app); sh('open', '-a', app, '--args', '--remote-debugging-port=9333'); await sleep(12000); look('7-换了新版再打开');
  const ui = await cdp(9333, isUi, '新版界面'); const r = await Promise.race([ok(ui).catch(e => e.message), sleep(8000).then(() => '系统在等用户允许读钥匙串')]); say('换新版后的登录', r === true ? '不用问，登录还在' : r); look('7-换了新版在等什么');
  const asks = all('pgrep', '-l', 'SecurityAgent'); say('换新版后', `钥匙串提示进程：${asks || '没有'}`); all('pkill', '-9', '-f', app + '/Contents/'); all('pkill', '-9', 'SecurityAgent'); await sleep(2000);
  sh('codesign', '--force', '--deep', '--sign', '-', app);
}

all('defaults', 'write', '-g', 'AppleLanguages', '-array', 'zh-Hans-CN', 'en-US'); let bad = 0;
for (const [n, f] of [['装和打开', installed], ['填图文', () => filling('image')], ['填视频', () => filling('video')], ['系统拦截', blocked], ['换新版', renewed]]) { console.log(`::group::${n}`); try { await f(); } catch (e) { bad = 1; look('x-' + n); console.log(e.stack); console.log('::endgroup::'); console.log(`::error title=Mac ${box} ${n}::${e.message.replace(/\n/g, '；')}`); all('pkill', '-9', '-f', app + '/Contents/'); await sleep(1500); continue; } console.log('::endgroup::'); }
// 截图缩小后写进日志，看日志就能看到界面
console.log('::group::截图'); for (const f of fs.readdirSync(shots).sort()) { const j = path.join(os.tmpdir(), 's.jpg'); if (spawnSync('sips', ['-Z', '1200', '-s', 'format', 'jpeg', '-s', 'formatOptions', '55', path.join(shots, f), '--out', j], { timeout: 20000 }).status) continue; for (const l of fs.readFileSync(j).toString('base64').match(/.{1,4000}/g)) console.log(`IMG:${f.replace(/\.png$/, '')}:${l}`); } console.log('::endgroup::');
await new Promise(r => process.stdout.write('', r)); process.exit(bad);
