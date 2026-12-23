'use strict';
// 视频号专用 Edge 窗口：扫一次就填、重开不用再扫、退回一次就改手动、没有 Edge 就手动、窗口被关掉说清楚
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const ports = () => new Set(['tcp', 'tcp6'].filter(f => fs.existsSync('/proc/net/' + f)).flatMap(f => fs.readFileSync('/proc/net/' + f, 'utf8').split('\n').slice(1).map(l => l.trim().split(/\s+/)).filter(l => l[3] === '0A').map(l => l[1])));
(async () => {
  let kick = false, scans = 0; const posted = [];
  const srv = http.createServer((q, s) => {
    const p = new URL(q.url, 'http://x').pathname, inn = /sessionid=1/.test(q.headers.cookie || ''); s.setHeader('content-type', 'text/html; charset=utf-8');
    if (p === '/posted') { let b = ''; q.on('data', c => b += c); q.on('end', () => { posted.push(JSON.parse(b)); s.end('ok'); }); return; }
    if (/auth$/.test(p)) { s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify({ errCode: inn ? 0 : 300330 })); }
    if (/scan$/.test(p)) { scans++; s.setHeader('set-cookie', 'sessionid=1; path=/; HttpOnly; Max-Age=900000'); return s.end('ok'); }
    if (/login$/.test(p)) return s.end(`<button id=ok>扫码</button><script>ok.onclick=()=>fetch('/sph/scan').then(()=>location='/sph/platform')</script>`);
    if (!inn || kick) return s.end(`<script>setTimeout(()=>location='/sph/login',250)</script>`);
    if (!/create/.test(p)) return s.end('后台');
    s.end(`<body><script>class W extends HTMLElement{};customElements.define('wujie-app',W);const a=document.createElement('wujie-app');document.body.append(a);const r=a.attachShadow({mode:'open'});r.innerHTML='<input type=file multiple accept="image/*" style="display:none"><div class="post-desc-box"><div class="input-editor" contenteditable style="border:1px solid;min-height:90px"></div></div><input placeholder="填写标题, 22个字符内" style="width:400px"><button>发表</button>';r.querySelector('input').onchange=e=>self.files=[...e.target.files].map(f=>f.name);r.querySelector('button').onclick=()=>fetch('/posted',{method:'POST',body:JSON.stringify({t:r.querySelectorAll('input')[1].value,b:r.querySelector('.input-editor').innerText,files:self.files})}).then(()=>location='/sph/platform/post/list')</script>`);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-'));
  const env = { ...process.env, YIGAO_EDGE: path.join(__dirname, 'edge.sh'), YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:' + srv.address().port, YIGAO_DATA: data };
  const starts = () => fs.existsSync(data + '.args') ? fs.readFileSync(data + '.args', 'utf8').trim().split('\n') : [];
  const open = async (e = env) => { const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', path.join(__dirname, '..')], env: e }), p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', x => { console.log('界面报错', x.message); process.exitCode = 1; }); await a.evaluate(({ dialog, shell }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); global.__o = []; shell.openExternal = async u => { global.__o.push(u); }; }, [1, 2].map(i => `${process.env.IMGS}/${i}.png`)); return [a, p]; };
  let [a, p] = await open(); const shot = x => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-e-${x}.png` });
  const st = () => a.evaluate(() => { const j = global.__t.jobs[0]; return j ? `${j.s}|${j.manual ? '手动' : j.tab ? '窗口' : ''}|${j.msg}` : ''; });
  const is = async (r, ms = 20000) => { const e = Date.now() + ms; while (!r.test(await st())) { if (Date.now() > e) throw new Error('等不到 ' + r + ' 现在 ' + await st() + ' ' + await a.evaluate(() => JSON.stringify(global.__t.jobs[0]?.trail))); await sleep(120); } };
  const tab = c => a.evaluate((_e, c) => global.__t.jobs[0].tab.cmd('Runtime.evaluate', { expression: c, returnByValue: true }).then(r => r.result.value), c);
  const press = async sel => { const [x, y] = await tab(`(()=>{const r=document.querySelector('wujie-app')?.shadowRoot||document,b=r.querySelector('${sel}').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); for (const type of ['mousePressed', 'mouseReleased']) await a.evaluate((_e, m) => global.__t.jobs[0].tab.cmd('Input.dispatchMouseEvent', m), { type, x, y, button: 'left', clickCount: 1 }); };
  const go = async () => { await p.click('nav [data-go=write]'); if (!await p.locator('.media>div').count()) { await p.click('[data-a=pick]'); await p.fill('#title', '标题六个字啊'); await p.fill('#body', '第一行\n第二行'); } if (await p.getAttribute('.sw[data-k=sph]', 'aria-checked') !== 'true') { await p.click('.sw[data-k=sph]'); await sleep(400); } await p.click('.go[data-go=tune]'); await p.click('[data-a=start]'); };
  const off = async () => { await p.click('[data-s=skip]'); await p.click('[data-a=finish]'); };
  try {
    const before = ports(); await go(); await is(/^login\|窗口/); await sleep(200); await shot('login'); assert.deepEqual([...ports()].filter(x => !before.has(x)), [], '不能开本机端口'); await press('#ok'); await is(/^ready\|窗口\|$/); await shot('ready'); assert.equal(scans, 1); assert.equal(posted.length, 0, '不能替用户点发表');
    const arg = starts()[0]; console.log(arg); assert(arg.includes('--remote-debugging-pipe') && arg.includes('edge-window') && !/port|user-agent|Automation/i.test(arg)); console.log('1 扫一次就填好，停在发表前，没开端口');
    await press('button'); await is(/^done/); assert.deepEqual(posted[0], { t: '标题六个字啊', b: '第一行\n第二行', files: ['1.png', '2.png'] }); await p.click('[data-a=finish]'); await sleep(300); console.log('2 自己点了发表才算提交');
    await a.close(); [a, p] = await open(); await go(); await is(/^ready\|窗口/); assert.equal(scans, 1); console.log('3 关掉重开，不用再扫');
    await a.evaluate(() => global.__t.jobs[0].tab.edge.proc.kill()); await is(/^fail\|.*窗口关掉了/); await shot('closed'); await p.click('[data-a=retry]'); await is(/^ready\|窗口/); console.log('4 窗口被关掉，说清楚，能再打开'); await off(); await sleep(800);
    kick = true; const n = starts().length; await go(); await is(/^ready\|手动\|.*不用再扫码/); await shot('hand'); assert.equal(scans, 1, '不能让他再扫'); await p.click('[data-a=diag]'); await sleep(200); const c = await a.evaluate(({ clipboard }) => clipboard.readText()); console.log(c); assert(/平台说登录有效/.test(c) && /专用 Edge/.test(c)); await p.click('.guide [data-a=outside]'); await sleep(200); assert.equal(await a.evaluate(() => global.__o.length), 1); await off();
    kick = false; await go(); await is(/^ready\|手动\|$/); assert.equal(starts().length, n + 1, '退回过一次就不再开窗口'); await off(); await p.click('nav [data-go=accounts]'); await sleep(300); await shot('acc'); assert(/在你电脑的浏览器里登录/.test(await p.textContent('.pl li:nth-child(3)'))); console.log('5 平台不认：停下，改手动，以后也不再让扫');
    await p.click('[data-a=edgeforget]'); await sleep(500); assert(!fs.existsSync(data + '/edge-window')); await a.close();
    fs.unlinkSync(data + '/edge.json'); [a, p] = await open({ ...env, YIGAO_EDGE: '/没有这个文件' }); await go(); await is(/^ready\|手动/); console.log('6 没有 Edge 就手动'); await off(); await a.close();
    fs.writeFileSync(data + '.bad', '#!/bin/sh\nexit 1\n', { mode: 0o755 }); [a, p] = await open({ ...env, YIGAO_EDGE: data + '.bad' }); await go(); await is(/^ready\|手动\|.*没打开/, 35000); console.log('7 Edge 打不开就手动\n专用窗口全部通过');
  } catch (e) { console.log('失败', e.message); await shot('fail').catch(() => {}); process.exitCode = 1; }
  await a.close().catch(() => {}); process.exit();
})();
