'use strict';
// 发布时又回去改同一份草稿：发出去的照旧进「发过的」，改过的那份要留在草稿箱；没改过的照常删掉
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = http.createServer((q, s) => { s.setHeader('content-type', 'text/html'); s.setHeader('set-cookie', 'galaxy_creator_session_id_xhs=1; path=/'); s.end('page'); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), J = n => JSON.parse(fs.readFileSync(`${data}/${n}.json`, 'utf8')), root = process.env.APP || path.join(__dirname, '..');
  const env = { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:' + srv.address().port, YIGAO_DATA: data, YIGAO_EDGE: '' };
  const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', root], env }), p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; });
  const fresh = async t => { await p.click('nav [data-go=write]'); if (await p.locator('.top [data-a=fresh]').count()) await p.click('.top [data-a=fresh]'); await p.click('[data-a=pick]'); await p.fill('#title', t); await p.fill('#body', '原来的正文'); await sleep(500); };
  const start = async () => { await p.click('.go[data-go=tune]'); await p.click('[data-a=start]'); await p.waitForSelector('.st.ready', { timeout: 20000 }); };
  const done = async (s = 'done') => { if (!await p.locator('.jobs').count()) await p.click('.steps [data-go=publish]'); await p.click(`.strip [data-s=${s}]`); await p.click('[data-a=finish]'); await sleep(500); };
  const titles = () => J('drafts').list.map(d => d.title), one = async (name, f) => { try { await f(); console.log('✓', name); } catch (e) { console.log('失败', name, e.message.split('\n')[0]); process.exitCode = 1; await p.keyboard.press('Escape'); } };
  await p.click('[data-a=login][data-k=xhs]'); await p.waitForSelector('.sw[data-k=xhs]', { timeout: 15000 }); await a.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); }, [process.env.IMGS + '/1.png']);
  await one('没改过：发完照常删，进发过的', async () => { await fresh('甲'); await start(); await p.click('.steps [data-go=tune]'); await p.click('.steps [data-go=write]'); await done(); assert.deepEqual(titles(), []); assert.equal(J('history')[0].t, '甲'); await p.click('nav [data-go=write]'); assert.equal(await p.inputValue('#title'), ''); });
  await one('改了正文：改过的那份留着，发过的还是原来的', async () => {
    await fresh('乙'); await start(); await p.click('.steps [data-go=write]'); await p.fill('#body', '发布时又改的正文'); await done(); assert.deepEqual(titles(), ['乙']); assert.equal(J('drafts').list[0].body, '发布时又改的正文'); assert.equal(J('history')[0].w.body, '原来的正文'); assert.match(await p.textContent('#toast'), /草稿箱/);
    await p.click('nav [data-go=write]'); assert.equal(await p.inputValue('#body'), '发布时又改的正文'); });
  await one('刚改完马上收工也不丢', async () => { await fresh('丙'); await start(); await p.click('.steps [data-go=write]'); await p.click('#title'); await p.keyboard.press('End'); await p.keyboard.type('改'); await p.evaluate(() => document.querySelector('.steps [data-go=publish]').click()); await done(); assert(titles().includes('丙改')); });
  await one('只给一个平台改了标题也算', async () => { await fresh('丁'); await start(); await p.click('.steps [data-go=tune]'); await p.fill('#otitle', '丁在小红书'); await done(); assert(titles().includes('丁')); assert.equal(J('drafts').list.find(d => d.title === '丁').over.xhs.title, '丁在小红书'); });
  await one('改完又换去写别的，也留着', async () => { await fresh('戊'); await start(); await p.click('.steps [data-go=write]'); await p.fill('#body', '戊改过'); await sleep(400); await p.click('.top [data-a=fresh]'); await p.fill('#title', '己'); await sleep(400); await done(); assert.equal(J('drafts').list.find(d => d.title === '戊')?.body, '戊改过'); assert(titles().includes('己')); });
  await one('改了又改回去，等于没改，照常删', async () => { await fresh('庚'); await start(); await p.click('.steps [data-go=write]'); await p.fill('#body', '临时'); await sleep(400); await p.fill('#body', '原来的正文'); await done(); assert(!titles().includes('庚')); });
  await one('一个都没发：草稿本来就留着', async () => { await fresh('辛'); await start(); await p.click('.steps [data-go=write]'); await p.fill('#body', '辛改过'); await done('skip'); assert.equal(J('drafts').list.find(d => d.title === '辛').body, '辛改过'); });
  console.log(process.exitCode ? '发布时改草稿没通过' : '发布时改草稿全部通过'); await p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-edit.png` }); await a.close().catch(() => {}); process.exit();
})();
