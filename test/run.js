'use strict';
// 跑法：node test/run.js image|video
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const { srv, posted } = require('./mock');
const kind = process.argv[2] || 'image', out = process.env.SHOTS || os.tmpdir(), root = path.join(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const origin = 'http://127.0.0.1:' + srv.address().port, data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-'));
  const env = { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: origin, YIGAO_DATA: data, NO_PROXY: '127.0.0.1' };
  const open = async () => { const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', root], env }); const p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; }); p.on('console', m => m.type() === 'error' && console.log('控制台', m.text())); return [a, p]; };
  let [a, p] = await open(); const grab = n => require('child_process').execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '1440x900', '-i', process.env.DISPLAY, '-frames:v', '1', `${out}/g-${kind}-${n}.png`]);
  const shot = n => p.screenshot({ path: `${out}/r-${kind}-${n}.png` });
  // 在平台网页里像真人一样点
  const press = (who, sel) => a.evaluate(async (_e, [who, sel]) => { const t = global.__t, v = who === 'login' ? t.login.view : t.jobs.find(j => j.k === who).view, wc = v.webContents; const b = await wc.executeJavaScript(`(()=>{const f=(r)=>{for(const e of r.querySelectorAll('*')){if(e.matches(${JSON.stringify(sel)}))return e;if(e.shadowRoot){const x=f(e.shadowRoot);if(x)return x}}};const e=f(document),b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); const z = wc.getZoomFactor(), [x, y] = b.map(n => Math.round(n * z)); for (const type of ['mouseDown', 'mouseUp']) wc.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 }); }, [who, sel]);
  const st = () => a.evaluate(() => Object.fromEntries(global.__t.jobs.map(j => [j.k, j.s + (j.msg ? ':' + j.msg : '')])));
  const wait = async (f, ms, name) => { const e = Date.now() + ms; for (;;) { if (await f()) return; if (Date.now() > e) throw new Error('等不到：' + name + ' ' + JSON.stringify(await st())); await sleep(200); } };
  try {
    await p.waitForSelector('h1'); await shot('0');
    for (const k of ['dy', 'ks', 'tt', 'xhs', 'x']) { await p.click('nav [data-go=accounts]'); await p.click(`[data-a=login][data-k=${k}]`); await wait(() => a.evaluate(() => global.__t.login?.view.webContents.getURL().endsWith('/login') && !global.__t.login.view.webContents.isLoading()), 8000, '登录页 ' + k); await sleep(250); if (k === 'dy') { await sleep(400); grab('login'); } await press('login', '#ok'); await wait(async () => (await a.evaluate(() => global.__t.accounts.length)) === ['dy', 'ks', 'tt', 'xhs', 'x'].indexOf(k) + 1, 9000, '加账号 ' + k); }
    await shot('acc');
    // 视频号不在软件里登录
    assert.equal(await p.locator('[data-a=login][data-k=sph]').count(), 0); assert((await p.textContent('.pl li:nth-child(3)')).includes('在你电脑的浏览器里登录'));
    await a.evaluate(({ shell }) => { global.__o = []; shell.openExternal = async u => { global.__o.push(u); }; });
    await p.click('nav [data-go=write]'); if (kind === 'video') await p.click('[data-a=kind][data-v=video]');
    const files = kind === 'video' ? [process.env.VID] : [1, 2, 3].map(i => `${process.env.IMGS}/${i}.png`);
    await a.evaluate(({ dialog }, files) => { dialog.showOpenDialog = async () => ({ filePaths: files }); }, files);
    await p.click('[data-a=pick]'); await p.fill('#title', '傍晚六点，上山等一场日落'); await p.fill('#body', '第一行：云压得很低。\n第二行 <b>不是标签</b>\n第三行，没有修图。');
    await p.fill('#tag', '日落 手机摄影'); await p.press('#tag', 'Enter'); await sleep(500); await shot('1');
    assert.equal(await p.getAttribute('.sw[data-k=sph]', 'aria-checked'), 'false'); await p.click('.sw[data-k=sph]'); await sleep(400); await p.click('.go[data-go=tune]'); await p.click('[data-a=cur][data-k=tt]'); await p.fill('#otitle', '头条单独的标题'); await shot('2'); await p.click('[data-a=start]');
    await wait(async () => (await st()).ks === 'verify', 25000, '快手验证'); await p.click('.jobs button:nth-child(2)'); await sleep(400); grab('verify'); await press('ks', '#cap');
    await wait(async () => (await st()).sph === 'ready', 25000, '视频号等打开'); await p.click('.jobs button:nth-child(3)'); await sleep(300); await shot('sph1'); assert.equal(await a.evaluate(() => global.__o.length), 0, '没点就不能打开浏览器'); await p.click('.guide [data-a=outside]'); await sleep(300); await shot('sph2');
    assert.equal(await a.evaluate(() => global.__o.length), 1); await p.click('[data-a=copy][data-w=t]'); const ct = await a.evaluate(({ clipboard }) => clipboard.readText()); assert.equal(ct, kind === 'video' ? '傍晚六点 上山等一场日落' : '傍晚六点，上山等一场日落'); await p.click('[data-a=copy][data-w=b]'); assert((await a.evaluate(({ clipboard }) => clipboard.readText())).includes('#日落 #手机摄影'));
    await wait(async () => Object.values(await st()).every(s => s.startsWith('ready')), 40000, '全部填好'); console.log(await st());
    assert.equal(posted.length, 0, '没点发布就发出去了');
    const dbg = await a.evaluate(() => global.__t.jobs.filter(j => j.view).map(j => [j.k, j.view.webContents.debugger.isAttached()])); assert.deepEqual(dbg.filter(x => !x[1]).map(x => x[0]).sort(), ['x', 'xhs']);
    await p.click('.jobs button:nth-child(4)'); await sleep(400); grab('xhs'); assert.equal(await p.locator('.guide [data-drag]').count(), 1); await a.evaluate(({ ipcMain }) => { global.__d = null; ipcMain.removeAllListeners('drag'); ipcMain.on('drag', (_e, l) => { global.__d = l.length; }); }); { await p.evaluate(() => { global = window; document.addEventListener('dragstart', e => { window.__ds = e.target.className; }, true); }); const b = await p.locator('.grab').boundingBox(); await p.mouse.move(b.x + 40, b.y + 30); await p.mouse.down(); for (let i = 1; i < 12; i++) { await p.mouse.move(b.x + 40 + i * 4, b.y + 30 + i * 4); await sleep(30); } await sleep(300); await p.mouse.up(); console.log('拖', await p.evaluate(() => window.__ds), await a.evaluate(() => global.__d)); assert.equal(await a.evaluate(() => global.__d), files.length, '拖的时候要带上全部文件'); } await p.click('.jobs button:nth-child(6)'); await sleep(400); grab('x'); await p.click('.jobs button:nth-child(3)'); await sleep(500);
    for (const k of ['dy', 'ks', 'tt']) { await p.click(`.jobs button:nth-child(${['dy', 'ks', 'sph', 'xhs', 'tt'].indexOf(k) + 1})`); await sleep(400); await press(k, k === 'sph' ? 'button' : '#go'); await wait(async () => (await st())[k] === 'done', 9000, k + ' 已提交'); }
    for (const x of posted) console.log(JSON.stringify(x));
    const f = files.map(f => path.basename(f)), get = k => posted.find(x => x.k === k), nz = s => s.replace(/\s+/g, '');
    for (const k of ['dy', 'ks', 'tt']) assert.deepEqual(get(k).files, f, k + ' 文件');
    assert.equal(get('dy').t, '傍晚六点，上山等一场日落'); for (const k of kind === 'image' ? ['dy', 'ks', 'tt'] : ['dy', 'ks']) { const b = nz(get(k).b); assert(b.includes('第一行：云压得很低。第二行<b>不是标签</b>第三行，没有修图。') && b.includes('#日落') && b.includes('#手机摄影') && !b.includes('旧草稿'), k + ' 正文 ' + b); assert.equal(b.split('第一行').length, 2, k + ' 重复'); }
    assert((kind === 'image' ? get('tt').b : get('tt').t).includes('头条单独的标题'));
    const xt = await a.evaluate(() => global.__t.jobs.find(j => j.k === 'x').view.webContents.executeJavaScript('document.querySelector("textarea").value')); assert(xt.includes('#日落') && xt.includes('第三行'));
    for (const n of [3, 4, 6]) { await p.click(`.jobs button:nth-child(${n})`); await p.click('.strip [data-s=done]'); } await sleep(300); await shot('done');
    await p.click('[data-a=finish]'); await p.waitForSelector('.hist'); await sleep(500); await shot('hist'); assert.equal(await p.locator('.hist .st.done').count(), 6); assert((await p.getAttribute('.hist img', 'src'))?.startsWith('data:image/jpeg'), '缩略图');
    await p.click('[data-a=again]'); assert.equal(await p.locator('.media>div').count(), files.length); await sleep(600);
    await a.close(); [a, p] = await open(); await p.waitForSelector('.media>div'); assert.equal(await p.inputValue('#title'), '傍晚六点，上山等一场日落'); assert.equal(await p.locator('.pl .sw').count(), 6, '重开后账号还在'); console.log(kind, '全部通过');
  } catch (e) { console.log('失败', e.message); await shot('fail').catch(() => {}); process.exitCode = 1; }
  await a.close().catch(() => {}); srv.close(); process.exit();
})();
