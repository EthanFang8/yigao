'use strict';
// 卡死、崩溃、少图、误报：网页一直不回答、填到一半卡死、专用窗口第一次卡住、刚关就再开，都要有结果，不能一直停在「正在填」
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let mode = '';
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x'), k = u.pathname.split('/')[1]; s.setHeader('content-type', 'text/html; charset=utf-8'); s.setHeader('set-cookie', [`sessionid_tt=1; path=/`, `sessionid=1; path=/; Max-Age=900000`]);
    if (/never/.test(q.url)) return; // 一直不回答
    if (/auth$/.test(u.pathname)) { s.setHeader('content-type', 'application/json'); return s.end(`{"errCode":${mode === 'login' ? 300330 : 0}}`); }
    if (/home|login|platform$/.test(u.pathname)) return s.end('后台'); if (mode === 'silent') return; if (mode === 'login') return s.end(`<script>setTimeout(()=>location='/sph/login',100)</script>`);
    s.end(`<body>${mode === 'tail' ? '<img src="/never.png">' : ''}${mode === 'old' ? '<div class="message-list" style="height:30px">你的作品「上一个」发布成功</div>' : ''}<div id=f></div><script>
      f.innerHTML='<div class="ProseMirror" contenteditable style="min-height:60px;border:1px solid"></div><button id=pic>图片</button><input type=file multiple accept="image/*"><button data-e2e="imageUploadConfirm-btn">确定</button><div class="post-desc-box"><div class="input-editor" contenteditable style="min-height:60px;border:1px solid"></div></div><input placeholder="填写标题" style="width:300px"><button id=go style="width:120px;height:40px">发布</button><div id=t></div>';
      self.files=[];document.querySelector('input[type=file]').onchange=e=>{files=[...e.target.files].map(x=>x.name);${mode === 'freeze' ? 'setTimeout(()=>{const e=Date.now()+60000;while(Date.now()<e);},100)' : ''}};
      go.onclick=()=>{if(self.pass)t.innerHTML='<div class="toast" style="height:30px">发布成功</div>'}</script>`);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), root = process.env.APP || path.join(__dirname, '..');
  const env = { ...process.env, YIGAO_LIMIT: '4000', YIGAO_EDGE: path.join(__dirname, 'edge.sh'), YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:' + srv.address().port, YIGAO_DATA: data };
  const imgs = [1, 2, 3].map(i => { const f = path.join(data, `图${i}.png`); fs.copyFileSync(`${process.env.IMGS}/${i}.png`, f); return f; });
  const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', root], env }), p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; });
  await a.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); }, imgs);
  const st = () => a.evaluate(() => { const j = global.__t.jobs[0]; return j ? `${j.s}|${j.tab ? '窗口' : ''}|${j.msg}` : ''; }), is = async (r, ms = 15000) => { const e = Date.now() + ms; while (!r.test(await st())) { if (Date.now() > e) throw new Error('等不到 ' + r + '，现在 ' + await st()); await sleep(80); } };
  const js = c => a.evaluate((_e, c) => { const j = global.__t.jobs[0]; return (j.tab || j.d).cmd('Runtime.evaluate', { expression: c, returnByValue: true }).then(r => r.result.value); }, c);
  const start = async (k, m = '') => { mode = m; await p.click('nav [data-go=write]'); if (!await p.locator('.media>div').count()) { await p.click('[data-a=pick]'); await p.fill('#title', '标题六个字啊'); await p.fill('#body', '正文'); await p.waitForFunction(() => document.querySelectorAll('.media img').length === 3); }
    for (const x of ['tt', 'sph']) { const b = p.locator(`.sw[data-k=${x}]`); if ((await b.getAttribute('aria-checked') === 'true') !== (x === k)) { await b.click(); await sleep(350); } } await p.click('.go[data-go=tune]'); await p.click('[data-a=start]'); await p.waitForSelector('.jobs'); };
  const off = async () => { if (await p.locator('.strip [data-s=skip]').count()) await p.click('.strip [data-s=skip]'); await p.click('[data-a=finish]'); if (await p.locator('.jobs').count()) await p.click('[data-a=finish]').catch(() => {}); };
  const again = async () => { mode = ''; await p.click('[data-a=retry]'); await is(/^ready/); }, files = () => js(`files.join()`), all = '图1.png,图2.png,图3.png';
  const only = process.argv[2], one = async (name, f) => { if (only && !name.includes(only)) return; try { await f(); console.log('✓', name); } catch (e) { console.log('失败', name, e.message.split('\n')[0]); process.exitCode = 1; await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-stuck-${name.slice(0, 4)}.png` }).catch(() => {}); } await off().catch(() => {}); await sleep(100); };
  await p.click('nav [data-go=accounts]'); await p.click('[data-a=login][data-k=tt]'); await p.waitForSelector('#login', { state: 'hidden', timeout: 15000 });
  await one('网页一直不回答：说清楚，再试能好', async () => { await start('tt', 'silent'); await is(/^fail\|.*等了很久还没打开/); await again(); assert.equal(await files(), all); });
  await one('网页出来了，只有一张小图一直没载完：照样填好', async () => { await start('tt', 'tail'); await is(/^ready/); assert.equal(await files(), all); });
  await one('填到一半页面卡死：说清楚，再试能好', async () => { await start('tt', 'freeze'); await is(/^fail\|.*太久没有反应/); assert.match(await a.evaluate(() => global.__t.jobs[0].diag), /太久没有反应/); await again(); assert.equal(await files(), all); });
  await one('平台页面自己崩掉：说清楚，再试能好', async () => { await start('tt'); await is(/^ready/); await a.evaluate(() => global.__t.jobs[0].view.webContents.forcefullyCrashRenderer()); await is(/^fail\|.*崩掉/); await again(); });
  await one('少了一张图：不悄悄少发，放回来再试就好', async () => { await start('tt'); await is(/^ready/); await off(); await p.click('nav [data-go=write]'); await p.click('.go[data-go=tune]'); await p.click('[data-a=ratio][data-v=orig]'); fs.renameSync(imgs[1], imgs[1] + 'x'); try { await p.click('[data-a=start]'); await is(/^fail\|.*有 1 张图片找不到了/); } finally { fs.renameSync(imgs[1] + 'x', imgs[1]); } await again(); assert.equal(await files(), all); });
  await one('页面上本来就有「发布成功」：没真发出去不算，真发出去才算', async () => {
    await start('tt', 'old'); await is(/^ready/); const go = async () => { const [x, y] = await js(`(()=>{const b=go.getBoundingClientRect();return [b.x+60,b.y+20]})()`); for (const type of ['mousePressed', 'mouseReleased']) await a.evaluate((_e, m) => global.__t.jobs[0].d.cmd('Input.dispatchMouseEvent', m), { type, x, y, button: 'left', clickCount: 1 }); };
    await go(); await sleep(2500); assert.match(await st(), /^ready/, '没发出去却算成已提交'); await js(`document.querySelector('.message-list').remove();self.pass=1`); await sleep(1200); await go(); await is(/^done/, 6000); });
  await one('专用窗口卡住不回答：说清楚，再试会开新窗口', async () => { await start('sph', 'silent'); await is(/^fail\|.*等了很久还没打开/, 20000); await again(); assert.equal(await files(), all); });
  await one('专用窗口刚关就再开：拿到的是新窗口', async () => { const { Edge } = require(path.join(root, 'src', 'edge.js')); process.env.YIGAO_DATA = data; const e = new Edge(env.YIGAO_EDGE, path.join(data, 'w')); try { await e.open(); e.close(); const t = await e.open(); await sleep(1500); assert.equal(t.dead, false); } finally { await e.close(); } });
  await one('专用窗口还没登录就点了「我发好了」：之后不会又跑去填', async () => { await start('sph', 'login'); await is(/^login\|窗口/, 20000); await p.click('.strip [data-s=done]'); mode = ''; await a.evaluate((_e, u) => global.__t.jobs[0].tab.loadURL(u), env.YIGAO_ORIGIN + '/sph/platform'); await sleep(3000); assert.match(await st(), /^done/); });
  await one('软件自己的界面崩掉：自动回来，草稿还在', async () => { await p.click('nav [data-go=write]'); await p.fill('#title', '标题六个字啊'); await sleep(800);
    await a.evaluate(() => { global.__t.win.webContents.forcefullyCrashRenderer(); }); await sleep(2500); assert.equal(await a.evaluate(() => Promise.race([global.__t.win.webContents.executeJavaScript(`document.querySelector('#title')?.value`), new Promise(r => setTimeout(r, 3000, '白窗口'))])), '标题六个字啊'); });
  console.log(process.exitCode ? '卡死和崩溃没通过' : '卡死和崩溃全部通过'); await Promise.race([a.close().catch(() => {}), sleep(6000)]); try { a.process().kill('SIGKILL'); } catch {} process.exit();
})();
