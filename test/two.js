'use strict';
// B站两个号都换到专用 Edge 窗口时，每一份只能进它自己那个号：各用各的窗口和登录，填第二份时第一份不能被顶掉
// 跑法：node test/two.js [send|old]，不写就都跑。old：从旧版本更新过来，已经有一个共用的专用窗口
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const PAGE = `document.body.innerHTML='<div class="bcc-upload"><input type=file accept=".mp4"></div><div id=f></div>';document.querySelector('input').onchange=e=>{const files=[...e.target.files].map(x=>x.name);f.innerHTML='<input placeholder="请输入稿件标题" style="width:400px"><div class="video-human-type"><div class="select-controller"><span class="select-item-cont-inserted">生活经验</span></div><div id=l></div></div><div class="statement-content"><div class="bcc-select-input-wrap"><input readonly placeholder="请选择创作声明" value="内容无需标注"></div></div><button id=go style="width:120px;height:36px">立即投稿</button><div id=t></div>';
  document.querySelector('.select-controller').onclick=()=>{l.innerHTML='<div class="human-type-list"><div class="drop-list-v2-item" title="科技数码">科技数码</div></div>';l.querySelector('[title]').onclick=()=>{document.querySelector('.select-item-cont-inserted').textContent='科技数码';l.innerHTML=''}};
  go.onclick=()=>fetch('/posted',{method:'POST',body:JSON.stringify({title:f.querySelector('input').value,files})}).then(()=>setTimeout(()=>t.textContent='稿件投递成功',700))}`;
(async () => {
  let kick = false, who = '', scans = []; const posted = [];
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x'), me = /(?:^|; )uid=(\w+)/.exec(q.headers.cookie || '')?.[1] || '', soft = !/fake-edge/.test(q.headers['user-agent'] || ''); s.setHeader('content-type', 'text/html; charset=utf-8');
    if (u.pathname === '/posted') { let b = ''; q.on('data', c => b += c); q.on('end', () => { posted.push({ me, ...JSON.parse(b) }); s.end('ok'); }); return; }
    if (/scan$/.test(u.pathname)) { scans.push(`${soft ? '软件' : '窗口'}:${who}`); s.setHeader('set-cookie', ['sessionid_bili=1; path=/; Max-Age=900000', `uid=${who}; path=/; Max-Age=900000`]); return s.end(); }
    if (/login$/.test(u.pathname)) return s.end(`<button id=ok style="width:200px;height:60px">扫码</button><script>ok.onclick=()=>fetch('/bili/scan').then(()=>location='/bili/home')</script>`);
    if (!me || (kick && soft)) return s.end(`后台<script>setTimeout(()=>location='/bili/login',300)</script>`);
    s.end(/home/.test(u.pathname) ? '后台' : `<body><script>${PAGE}</script>`);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), root = process.env.APP || path.join(__dirname, '..');
  const env = { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:' + srv.address().port, YIGAO_DATA: data, YIGAO_EDGE: path.join(__dirname, 'edge.sh') };
  const open = async () => { const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', root], env }), p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; }); await a.evaluate(({ dialog, shell }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); shell.openExternal = async () => {}; }, [process.env.VIDH]); return [a, p]; };
  let [a, p] = await open(); const shot = x => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-two-${x}.png` });
  const st = () => a.evaluate(() => global.__t.jobs.map(j => `${j.a.name}|${j.s}|${j.manual ? '手动' : j.tab ? '窗口' : ''}|${j.msg}`)), is = async (i, r, ms = 40000) => { const e = Date.now() + ms; while (!r.test((await st())[i] || '')) { if (Date.now() > e) throw new Error(`等不到第 ${i + 1} 份 ${r}，现在 ` + JSON.stringify(await st())); await sleep(120); } };
  const js = (i, c) => a.evaluate((_e, [i, c]) => { const t = global.__t, j = i === 'login' ? t.login : t.jobs[i]; return j.tab ? j.tab.cmd('Runtime.evaluate', { expression: c, returnByValue: true, awaitPromise: true }).then(r => r.result.value) : j.view.webContents.executeJavaScript(c); }, [i, c]);
  const scan = async (i, name) => { const e = Date.now() + 15000; while (!await js(i, `!!document.getElementById('ok')`).catch(() => 0)) { if (Date.now() > e) throw new Error('登录页没出来 ' + i); await sleep(150); } who = name; await js(i, 'ok.click()').catch(() => {}); };
  const press = async i => { const [x, y] = await js(i, `(()=>{const b=document.getElementById('go').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); for (const type of ['mousePressed', 'mouseReleased']) await a.evaluate((_e, [i, m]) => global.__t.jobs[i].d.cmd('Input.dispatchMouseEvent', m), [i, { type, x, y, button: 'left', clickCount: 1 }]); };
  const bili = '.pl li:last-child', acc = () => p.click('nav [data-go=accounts]'), names = () => p.$$eval(`${bili} input.name`, l => l.map(e => e.value));
  const tune = async (n = 2) => { await p.click('nav [data-go=write]'); if (!await p.locator('.media>div').count()) { await p.click('[data-a=kind][data-v=video]'); await p.click('[data-a=pick]'); await p.fill('#title', '一条测试视频的标题'); await p.waitForSelector('.media>div'); }
    if (await p.getAttribute('.sw[data-k=bili]', 'aria-checked') !== 'true') { await p.click('.sw[data-k=bili]'); await sleep(400); } for (const b of await p.$$('[data-a=acc][data-k=bili][aria-pressed=false]')) if (n > 1) { await b.click(); await sleep(100); }
    await p.click('.go[data-go=tune]'); await p.selectOption('#x-zone', '科技数码'); await p.click('[data-a=from][data-v=自制]'); };
  const go = async () => { await tune(); await p.click('[data-a=start]'); await p.waitForSelector('.jobs'); assert.equal((await st()).length, 2, '两个号要有两份'); };
  const off = async () => { for (let i = 0; i < 4 && await p.locator('.strip [data-s=skip]').count(); i++) { await p.click('.strip [data-s=skip]'); await sleep(150); } if (await p.locator('.jobs').count()) await p.click('[data-a=finish]'); await sleep(200); };
  const dirs = () => fs.readdirSync(data).filter(f => /^edge-window/.test(f) && fs.statSync(path.join(data, f)).isDirectory()).sort();
  const only = process.argv[2];
  try {
    if (only !== 'old') {
    await acc(); for (const n of ['jia', 'yi']) { await p.click('[data-a=login][data-k=bili]:not([data-id])'); await scan('login', n); await p.waitForSelector('#login', { state: 'hidden', timeout: 15000 }); await sleep(300); } assert.deepEqual(await names(), ['主号', '账号 2']);
    await go(); await is(0, /\|ready\|\|/); await is(1, /\|ready\|\|/); await press(0); await is(0, /\|done/); await press(1); await is(1, /\|done/); assert.deepEqual(posted.map(x => x.me), ['jia', 'yi']); await off(); console.log('1 软件里的窗口：两份各进各的号');
    // B站从现在起不认软件里的窗口：主号扫一次被退回，两个号都换到专用窗口
    posted.length = 0; scans = []; kick = true; await go(); await is(0, /\|login\|\|/); await scan(0, 'jia'); await is(0, /\|login\|窗口/); await sleep(300); await p.click('.jobs button:nth-child(1)'); await shot('login1');
    await scan(0, 'jia'); await is(0, /\|ready\|窗口/); if (process.env.APP) { await is(1, /\|login\|\|/); await scan(1, 'yi'); } await is(1, /\|(login|ready)\|窗口/); await sleep(1500); const s = await st(); console.log(JSON.stringify(s));
    assert.match(s[0], /^主号\|ready/, '填第二份时，第一份被顶掉了'); assert.match(s[1], /^账号 2\|login/, '账号 2 直接用了主号的登录');
    await p.click('.jobs button:nth-child(2)'); await sleep(200); assert.match(await p.textContent('.strip'), /账号 2/, '要说清楚用哪个号扫'); await shot('login2'); await scan(1, 'yi'); await is(1, /\|ready\|窗口/); await shot('ready2');
    await press(1); await is(1, /\|done/); await press(0); await is(0, /\|done/); assert.deepEqual(posted.map(x => x.me), ['yi', 'jia'], '发错号'); assert.deepEqual(posted.map(x => x.title), Array(2).fill('一条测试视频的标题')); assert.equal(scans.length, 3, scans.join()); console.log('2 换到专用窗口：各用各的窗口，各发各的号，每个号只在自己的窗口里扫一次'); await off();
    const h = JSON.parse(fs.readFileSync(data + '/history.json')); assert.equal(new Set(h[0].r.map(r => r.acc)).size, 2, '记录里要分得出是哪个号');
    await a.close(); [a, p] = await open(); posted.length = 0; scans = []; await acc(); await sleep(300); await shot('acc'); assert.deepEqual(await names(), ['主号', '账号 2']); assert.equal(dirs().length, 2);
    await go(); await is(0, /\|ready\|窗口/); await is(1, /\|ready\|窗口/); await press(0); await is(0, /\|done/); await press(1); await is(1, /\|done/); assert.deepEqual(posted.map(x => x.me), ['jia', 'yi']); assert.equal(scans.length, 0); await off(); console.log('3 关掉重开：不用再扫，还是各发各的');
    // 一个号的窗口出事，不连累另一个
    await go(); await is(0, /\|ready\|窗口/); await is(1, /\|ready\|窗口/); await a.evaluate(() => global.__t.jobs[1].tab.edge.proc.kill()); await is(1, /\|fail\|.*窗口关掉/); assert.match((await st())[0], /\|ready\|窗口/); await p.click('.jobs button:nth-child(2)'); await p.click('[data-a=retry]'); await is(1, /\|ready\|窗口/); assert.match(await js(1, 'document.cookie'), /uid=yi/); assert.match(await js(0, 'document.cookie'), /uid=jia/); await p.click('.strip [data-s=skip]'); await sleep(1500); assert.match((await st())[0], /\|ready\|窗口/); console.log('4 关掉、跳过一个号的窗口，另一个还好好的'); await off();
    // 稳妥模式跟着号走，换了窗口也不能变成自动填
    await acc(); await p.click(`${bili} .row:nth-child(3) [data-a=safe]`); await sleep(300); await go(); await is(0, /\|ready\|窗口/); await is(1, /\|ready\|手动/); await p.click('.jobs button:nth-child(2)'); await sleep(200); assert.match(await p.textContent('.strip'), /账号 2/, '在浏览器里发也要说是哪个号'); await shot('hand'); await off(); await acc(); await p.click(`${bili} .row:nth-child(3) [data-a=safe]`); await sleep(300); console.log('5 开了稳妥模式的号照样手动，另一个照样自动填');
    // 清除、移除只动自己的
    const [d1, d2] = JSON.parse(fs.readFileSync(data + '/accounts.json')).map(x => 'edge-window-bili-' + x.id); assert.deepEqual(dirs(), [d1, d2].sort()); await acc(); await p.click(`${bili} .row:nth-child(2) [data-a=edgeforget]`); await sleep(1500); assert.deepEqual(dirs(), [d2]); assert.deepEqual(await names(), ['主号', '账号 2']);
    await p.click(`${bili} .row:nth-child(3) [data-a=delacc]`); await sleep(1500); assert.deepEqual(dirs(), []); assert.deepEqual(await names(), ['主号']); await a.close(); console.log('6 清除登录、移除账号，只清那一个号的');
    } else await a.close();
    if (only === 'send') return process.exit();
    // 从旧版更新：两个号共用过一个窗口。只有一个号时接着用，不用再扫；有两个号就分不清是谁的，不能猜
    const old = 'edge-window-bili', J = (n, x) => fs.writeFileSync(`${data}/${n}.json`, JSON.stringify(x)), A = n => ({ id: 'old-' + n, k: 'bili', name: '号' + n, trust: true });
    J('accounts', [A(1)]); J('edge', { off: {}, use: { bili: true } }); const pr = fs.existsSync(data + '/prefs.json') ? JSON.parse(fs.readFileSync(data + '/prefs.json')) : {}; J('prefs', { ...pr, accOn: {}, safe: { 'ext-bili': true } }); fs.mkdirSync(`${data}/${old}`);
    J('history', [{ t: '旧的', d: Date.now(), thumb: '', r: [{ k: 'bili', acc: 'ext-bili', s: 'done' }], w: { kind: 'video', title: '旧的', body: '', tags: [], over: {}, exs: {}, media: [] } }]);
    [a, p] = await open(); await acc(); await sleep(300); assert.deepEqual(await names(), ['号1']); assert.equal(await p.locator(`${bili} [data-a=safe][aria-checked=true]`).count(), 1, '稳妥模式要留着'); assert.equal(JSON.parse(fs.readFileSync(data + '/history.json'))[0].r[0].acc, 'old-1'); await p.click(`${bili} [data-a=safe]`); await sleep(200);
    const one = async () => { await tune(1); await p.click('[data-a=start]'); await p.waitForSelector('.jobs'); }; await one(); scans = []; await is(0, /\|login\|窗口/); await scan(0, 'jia'); await is(0, /\|ready\|窗口/); assert.deepEqual(dirs(), [old]); await off(); await a.close();
    J('prefs', { ...pr, accOn: {}, safe: {} }); J('edge', { off: {}, use: { bili: true } }); J('accounts', [A(1)]); [a, p] = await open(); await one(); await is(0, /\|ready\|窗口/); assert.equal(scans.length, 1, '更新后不该再扫'); await off(); await a.close(); console.log('7 旧版只有一个号：接着用原来的窗口，不用再扫，稳妥模式和记录都在');
    J('edge', { off: {}, use: { bili: true } }); J('accounts', [A(1), A(2)]); [a, p] = await open(); await acc(); await sleep(300); await shot('acc-old'); assert.deepEqual(await names(), ['号1', '号2']); await tune(); await p.click('[data-a=start]'); await p.waitForSelector('.jobs'); const nm = (await st()).map(x => x.split('|')[0]), i1 = nm.indexOf('号1'), i2 = nm.indexOf('号2'); assert(i1 >= 0 && i2 >= 0, nm.join()); await is(i1, /\|login\|窗口/, 90000); await is(i2, /\|login\|窗口/, 90000); assert(fs.existsSync(`${data}/${old}`), '旧窗口的登录不能悄悄删掉'); await off(); await a.close(); console.log('8 旧版有两个号：不猜，各自在自己的窗口里扫一次');
    // 登录时就被退回的新号，也要有自己的一行和自己的窗口
    J('edge', { off: {}, use: {} }); J('accounts', [A(1)]); fs.rmSync(`${data}/${old}`, { recursive: true, force: true }); [a, p] = await open(); await acc(); await p.click('[data-a=login][data-k=bili]:not([data-id])'); await scan('login', 'yi'); await p.waitForSelector('#login', { state: 'hidden', timeout: 20000 }); await sleep(400); assert.deepEqual(await names(), ['号1', '账号 2']); console.log('9 登录新号时被退回：这个号留着，不会混进别的号\n两个号全部通过');
  } catch (e) { console.log('失败', e.message); await shot('fail').catch(() => {}); process.exitCode = 1; }
  await a.close().catch(() => {}); process.exit();
})();
