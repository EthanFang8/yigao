'use strict';
// 平台改版、找不到位置时：要停下说清楚，不能乱点，能重试，能自己收尾
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const http = require('http'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let broken = true, pressed = 0;
  const srv = http.createServer((q, s) => { if (q.url === '/hit') { pressed++; return s.end(); } s.setHeader('content-type', 'text/html; charset=utf-8'); s.setHeader('set-cookie', ['sessionid_tt=1; path=/']);
    s.end(/home/.test(q.url) ? 'home' : `<div contenteditable class="ProseMirror" style="min-height:50px"></div>${broken ? '' : '<button id=pic>图片</button><script>pic.onclick=()=>{d.innerHTML="<input type=file multiple accept=image/*><button data-e2e=imageUploadConfirm-btn>确定</button>"}</script>'}<div id=d></div><button onclick="fetch('/hit')">发布</button>`); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const env = { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:' + srv.address().port, YIGAO_DATA: fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')) };
  const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', path.join(__dirname, '..')], env }), p = await a.firstWindow(); p.setDefaultTimeout(9000);
  const st = () => a.evaluate(() => global.__t.jobs[0]?.s + '|' + global.__t.jobs[0]?.msg), wait = async (r, ms) => { const e = Date.now() + ms; while (!r.test(await st())) { if (Date.now() > e) throw new Error('等不到 ' + r + ' 现在 ' + await st()); await sleep(200); } };
  try {
    await p.click('[data-a=login][data-k=tt]'); await p.waitForSelector('.sw[data-k=tt]');
    await a.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); }, [process.env.IMGS + '/1.png']);
    await p.click('[data-a=pick]'); await p.fill('#title', '标题'); await p.fill('#body', '正文'); await p.click('.go[data-go=tune]'); await p.click('[data-a=start]');
    await wait(/^fail\|「打开图片框」/, 25000); await sleep(300); await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-fail.png` });
    await p.click('[data-a=diag]'); await sleep(200); const c = await a.evaluate(({ clipboard }) => clipboard.readText()); assert(c.includes('ProseMirror') && !c.includes('正文"') && !/sessionid/.test(c)); console.log(c);
    broken = false; await p.click('[data-a=retry]'); await wait(/^ready/, 25000); assert.equal(pressed, 0, '不能替用户点发布');
    await p.click('[data-s=skip]'); await p.click('[data-a=finish]'); await sleep(500); assert.equal(await p.inputValue('#title'), '标题', '没发的作品要留着'); console.log('改版测试通过');
  } catch (e) { console.log('失败', e.message); process.exitCode = 1; }
  await a.close(); process.exit();
})();
