'use strict';
// 视频号短标题：自动填的、复制出来的、提醒里写的要一样，只留平台支持的标点，太长或太短先说
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const root = process.env.APP || path.join(__dirname, '..');
  const srv = http.createServer((q, s) => { const p = new URL(q.url, 'http://x').pathname; s.setHeader('set-cookie', 'sessionid_sph=1; path=/'); if (/auth$/.test(p)) { s.setHeader('content-type', 'application/json'); return s.end('{"errCode":0}'); } s.setHeader('content-type', 'text/html; charset=utf-8');
    s.end(!/create/.test(p) ? '后台' : '<input type=file accept="video/mp4"><div class="post-desc-box"><div class="input-editor" contenteditable style="min-height:60px;border:1px solid"></div></div><input id=s placeholder="概括视频主要内容，字数建议6-16个字符" style="width:300px"><button>发表</button>'); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const env = { ...process.env, YIGAO_SPH_IN: '1', YIGAO_EDGE: '', YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:' + srv.address().port, YIGAO_DATA: fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')) };
  const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', root], env }), p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; });
  const is = async s => { const e = Date.now() + 15000; while (await a.evaluate(() => global.__t.jobs[0]?.s) !== s) { if (Date.now() > e) throw new Error('等不到 ' + s); await sleep(80); } };
  try {
    await p.click('nav [data-go=accounts]'); await p.click('[data-a=login][data-k=sph]'); await p.waitForSelector('#login', { state: 'hidden', timeout: 15000 }); await a.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); }, [process.env.VID]);
    await p.click('nav [data-go=write]'); await p.click('[data-a=kind][data-v=video]'); await p.click('[data-a=pick]'); await p.fill('#body', '正文');
    for (const [t, want, warn] of [['《三体》第3季：到底好不好看？', '《三体》第3季：到底好不好看？', ''], ['今天去看海！真的（很美）', '今天去看海 真的 很美', '会填成「今天去看海 真的 很美」'], ['上山等日落，云压得很低、风也很大，但是值得', '上山等日落 云压得很低 风也很大', '最多 16 个字'], ['看海去！', '', '至少 6 个字']]) {
      await p.click('nav [data-go=write]'); await p.fill('#title', t); await p.click('.go[data-go=tune]'); const tip = await p.textContent('#iss'); warn ? assert(tip.includes(warn), t + ' 提醒：' + tip) : assert(!tip.includes('短标题'), tip);
      await p.click('[data-a=start]'); await is('ready'); assert.equal(await a.evaluate(() => global.__t.jobs[0].view.webContents.executeJavaScript('s.value')), want, '自动填的');
      if (want) { await p.click('.jobs button'); await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'copy'; b.dataset.w = 't'; document.querySelector('#main').append(b); b.click(); }); await sleep(150); assert.equal(await a.evaluate(({ clipboard }) => clipboard.readText()), want, '复制出来的'); }
      await p.click('.strip [data-s=skip]'); await p.click('[data-a=finish]'); console.log('✓', t, '→', want || '空着');
    }
    console.log('短标题全部通过');
  } catch (e) { console.log('失败', e.message); process.exitCode = 1; await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-title.png` }).catch(() => {}); }
  await a.close().catch(() => {}); process.exit();
})();
