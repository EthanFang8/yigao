'use strict';
// 视频号登录：新旧登录打架、路过登录页、扫完页面不动、平台作废、问不到，各走一遍
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let mode = 'dupe', good = 'none', n = 0, scans = 0, pubBounce = 0;
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x'), k = u.pathname.split('/')[1], ids = [...(q.headers.cookie || '').matchAll(/(?:^|; )sessionid=([^;]*)/g)].map(m => m[1]), ok = ids.length > 0 && ids.every(v => v === good) && mode !== 'dead'; s.setHeader('content-type', 'text/html; charset=utf-8');
    if (k === 'tt') { s.setHeader('set-cookie', 'sessionid_tt=1; path=/'); return s.end('home'); }
    if (/auth$/.test(u.pathname)) { if (mode === 'net') { s.statusCode = 502; return s.end('坏了'); } s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify({ errCode: ok ? 0 : 300334 })); }
    if (/scan$/.test(u.pathname)) { scans++; good = 'g' + ++n; s.setHeader('set-cookie', [...(mode === 'dupe' ? ['sessionid=old' + n + '; domain=.mock.test; path=/; HttpOnly'] : []), `sessionid=${good}; path=/; HttpOnly`]); return s.end('ok'); }
    if (/login$/.test(u.pathname)) return s.end(`<button id=ok style="width:200px;height:60px">扫码</button><script>ok.onclick=()=>fetch('/sph/scan').then(()=>{${mode === 'stay' ? '' : `location='/sph/platform'`}});${mode === 'pass' ? `if(sessionStorage.p==='1'){sessionStorage.p='2';setTimeout(()=>location='/sph/platform',250)}` : ''}</script>`);
    if (/platform$|home$/.test(u.pathname)) return s.end(`后台<script>${mode === 'pass' ? `if(!sessionStorage.p&&${ok}){sessionStorage.p='1';location='/sph/login'}` : ''};if(!${ok || mode === 'net'})setTimeout(()=>location='/sph/login',200)</script>`);
    if (!ok || pubBounce-- > 0) return s.end(`<script>setTimeout(()=>location='/sph/login',200)</script>`);
    s.end('<input type=file multiple accept="image/*"><div class="post-desc-box"><div class="input-editor" contenteditable style="min-height:60px"></div></div><input placeholder="填写标题"><button>发表</button>');
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const env = { ...process.env, YIGAO_SPH_IN: '1', YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://channels.mock.test:' + srv.address().port, YIGAO_DATA: fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')) };
  const open = async () => { const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP *.mock.test 127.0.0.1', path.join(__dirname, '..')], env }), p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; }); return [a, p]; };
  let [a, p] = await open(); const shot = x => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-s-${x}.png` });
  const wait = async (f, ms, m) => { const e = Date.now() + ms; while (!await f().catch(() => false)) { if (Date.now() > e) throw new Error('等不到 ' + m + ' ' + mode + ' ' + await a.evaluate(() => JSON.stringify([global.__t.login?.trail, global.__t.jobs.map(j => [j.s, j.msg, j.trail])]))); await sleep(80); } };
  const js = (w, c) => a.evaluate((_e, [w, c]) => (w === 'login' ? global.__t.login.view : global.__t.jobs[0].view).webContents.executeJavaScript(c), [w, c]);
  const scan = async w => { await wait(() => js(w, `!!document.getElementById('ok')`), 9000, '登录页'); await js(w, 'ok.click()'); };
  const cks = () => a.evaluate(async ({ session }) => (await session.fromPartition('persist:acc-' + global.__t.accounts.find(x => x.k === 'sph').id).cookies.get({ name: 'sessionid' })).map(c => c.value)), clip = () => a.evaluate(({ clipboard }) => clipboard.readText());
  const acc = () => p.click('nav [data-go=accounts]'), signed = async m => { await wait(async () => await p.locator('#login').isHidden(), 12000, m); await wait(async () => /已登录/.test(await p.textContent('.pl li:nth-child(3)')), 3000, m + ' 已登录'); };
  try {
    await acc(); await p.click('[data-a=login][data-k=sph]'); await scan('login'); await signed('新旧打架'); assert.deepEqual(await cks(), [good]); assert.equal(scans, 1); console.log('1 新旧两个登录，只留有效的，扫一次就好');
    for (const [i, m, t] of [[2, 'pass', '只是路过登录页，不误报'], [3, 'stay', '扫完页面没动，也能认出来'], [4, 'net', '问不到平台，不当成过期']]) {
      mode = 'x'; good = 'gone'; await a.evaluate(() => { const x = global.__t.accounts.find(x => x.k === 'sph'); x.expired = true; }); await p.click('nav [data-go=write]'); await a.close(); fs.writeFileSync(env.YIGAO_DATA + '/accounts.json', JSON.stringify(JSON.parse(fs.readFileSync(env.YIGAO_DATA + '/accounts.json')).map(x => ({ ...x, expired: true })))); [a, p] = await open(); await acc();
      mode = m === 'net' ? 'x' : m; const s0 = scans; await p.click('.pl li:nth-child(3) .sec[data-a=login]'); if (m === 'net') { mode = 'x'; await wait(() => js('login', `!!document.getElementById('ok')`), 9000, '登录页'); mode = 'net'; } await scan('login'); await signed(t); assert.equal(scans, s0 + 1); console.log(i, t);
    }
    mode = 'x'; pubBounce = 1; await a.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); }, [process.env.IMGS + '/1.png']); await p.click('nav [data-go=write]'); await p.click('[data-a=pick]'); await p.fill('#title', '标题六个字啊'); await p.fill('#body', '正文'); const s1 = scans; if (await p.getAttribute('.sw[data-k=sph]', 'aria-checked') !== 'true') { await p.click('.sw[data-k=sph]'); await sleep(400); } await p.click('.go[data-go=tune]'); await p.click('[data-a=start]');
    await wait(async () => (await a.evaluate(() => global.__t.jobs[0].s)) === 'ready', 20000, '重开就好'); assert.equal(scans, s1); console.log('5 发布页跳了一下登录页，登录其实有效，不让再扫'); await p.click('[data-s=skip]'); await p.click('[data-a=finish]');
    mode = 'dead'; await p.click('.go[data-go=tune]'); await p.click('[data-a=start]'); await wait(async () => (await a.evaluate(() => global.__t.jobs[0].s)) === 'login', 20000, '要登录'); await scan('job'); await wait(async () => (await a.evaluate(() => global.__t.jobs[0].s)) === 'loop', 20000, '停下'); await p.click('[data-a=finish]'); await p.click('[data-a=finish]');
    await acc(); await p.click('[data-a=login][data-k=tt]'); await p.waitForSelector('.pl li:nth-child(5) input.name'); await a.close(); [a, p] = await open(); await acc(); await sleep(400); await shot('acc'); await p.click('.pl li:nth-child(3) [data-a=faildiag]'); await sleep(200); const c = await clip(); console.log(c); assert(/错误码300334/.test(c) && /"sessionid个数": 1/.test(c) && /只限本站/.test(c) && !/\bg\d\b/.test(c)); console.log('6 平台作废就停，信息关掉重开也还能复制');
    await p.click('.pl li:nth-child(3) .txt[data-a=login]'); await scan('login'); await p.waitForSelector('[data-a=diaglogin]', { timeout: 15000 }); await p.click('[data-a=logincancel]'); await p.click('[data-id=new-sph][data-a=faildiag]'); assert(/退回登录页/.test(await clip())); console.log('7 新账号没登上，也留着信息\n视频号登录全部通过');
  } catch (e) { console.log('失败', e.message); await shot('fail').catch(() => {}); process.exitCode = 1; }
  await a.close().catch(() => {}); process.exit();
})();
