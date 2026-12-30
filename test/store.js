'use strict';
// 存档：文件坏了不拿空的盖掉、存不上会提醒并自动再存、关软件前会问
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), until = async (f, name, ms = 9000) => { const e = Date.now() + ms; while (!await f()) { if (Date.now() > e) throw new Error('等不到：' + name); await sleep(100); } };
const accs = [{ id: 'a-dy', k: 'dy', name: '主号', trust: true }, { id: 'a-tt', k: 'tt', name: '头条号', trust: true }];
const BAD = { 断电留下的空壳: b => Buffer.alloc(b.length), 空文件: () => Buffer.alloc(0), 只写了一半: b => b.subarray(0, b.length >> 1), 样子不对: () => Buffer.from('null') };

function unit() { // 只测存档这一块，不开软件
  const make = (dir, o) => require('../src/store')({ dir: () => dir, waits: [40, 60], ...o }), J = f => JSON.parse(fs.readFileSync(f, 'utf8')), ls = d => fs.readdirSync(d).sort(), brk = (d, n) => ls(d).filter(x => x.startsWith(n + '-broken-'));
  for (const [name, spoil] of Object.entries(BAD)) {
    // 有上一份：换回来，坏的也留着
    let d = tmp(), s = make(d), f = d + '/accounts.json'; s.write('accounts', accs.slice(0, 1)); s.write('accounts', accs); const bytes = spoil(fs.readFileSync(f)); fs.writeFileSync(f, bytes);
    s = make(d); assert.deepEqual(s.read('accounts', []), accs.slice(0, 1), name); assert.equal(s.broken[0].how, 'bak'); assert.deepEqual(J(f), accs.slice(0, 1)); assert.equal(brk(d, 'accounts').length, 1); assert(fs.readFileSync(d + '/' + brk(d, 'accounts')[0]).equals(bytes));
    // 没有上一份（刚从 0.2.0 升上来就坏了）：坏的留着，后面再存多少次都不动它
    d = tmp(); s = make(d); f = d + '/accounts.json'; const b2 = spoil(Buffer.from(JSON.stringify(accs))); fs.writeFileSync(f, b2); assert.deepEqual(s.read('accounts', []), []); assert.equal(s.broken[0].how, 'none'); for (let i = 0; i < 3; i++) s.write('accounts', [{ id: 'new' + i }]);
    assert.equal(J(f)[0].id, 'new2'); assert(fs.readFileSync(d + '/' + brk(d, 'accounts')[0]).equals(b2)); assert.deepEqual(make(d).read('accounts', []), [{ id: 'new2' }]);
  }
  // 换文件的当口断电：新的写全了用新的，没写全用上一份
  let d = tmp(), f = d + '/drafts.json', s = make(d); s.write('drafts', { list: [1] }); fs.renameSync(f, f + '.bak'); fs.writeFileSync(f + '.tmp', '{"list":[1,2]}'); assert.deepEqual(make(d).read('drafts', null), { list: [1, 2] }); assert.deepEqual(J(f), { list: [1, 2] });
  fs.renameSync(f, f + '.bak'); fs.writeFileSync(f + '.tmp', '{"list":[1,2'); s = make(d); assert.deepEqual(s.read('drafts', null), { list: [1, 2] }); assert.equal(s.broken.length, 0);
  // 0.2.0 升上来第一次打开就留一份，之后还没改过东西就坏了，也能换回来
  d = tmp(); f = d + '/accounts.json'; fs.writeFileSync(f, JSON.stringify(accs)); make(d).read('accounts', []); fs.writeFileSync(f, ''); assert.deepEqual(make(d).read('accounts', []), accs);
  // 第一次用，什么都没有
  s = make(tmp()); assert.deepEqual(s.read('accounts', []), []); assert.equal(s.broken.length, 0);
  // 文件一直被占着：问了用户还是打不开，最新那份就不许动，改的存到旁边；松开以后合到一起（更多的在 held.js）
  d = tmp(); f = d + '/accounts.json'; fs.writeFileSync(f, JSON.stringify(accs)); const R = fs.readFileSync, N = fs.renameSync, busy = p => { if (String(p) === f) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); }; let asked = 0;
  fs.readFileSync = (p, ...a) => { busy(p); return R(p, ...a); }; fs.renameSync = (a, b) => { busy(a); busy(b); return N(a, b); };
  s = make(d, { locked: () => ++asked < 3 }); assert.deepEqual(s.read('accounts', []), []); assert.equal(asked, 3); assert.equal(s.write('accounts', [{ id: 'x' }]), true); assert.deepEqual(s.settle(), []); fs.readFileSync = R; fs.renameSync = N; assert.deepEqual(J(f), accs, '占着的时候原来的不能动'); assert.deepEqual(J(d + '/accounts-wait.json').v, [{ id: 'x' }]);
  assert.equal(s.settle()[0].how, 'ok'); assert.deepEqual(J(f), [...accs, { id: 'x' }]); assert.deepEqual(J(f + '.bak'), accs); assert.equal(brk(d, 'accounts').length, 0); assert(!fs.existsSync(d + '/accounts-wait.json')); fs.writeFileSync(f, '[{"id":"x"}]');
  // 占了一会儿就松开：不用问，照常读到
  let n = 0; fs.readFileSync = (p, ...a) => { if (String(p) === f && n++ < 4) busy(p); return R(p, ...a); }; s = make(d, { locked: () => assert.fail('不该问') }); assert.deepEqual(s.read('accounts', []), [{ id: 'x' }]); fs.readFileSync = R;
  console.log('1 文件坏了、被占着、断电，旧的都还在');
}
(async () => {
  unit();
  const data = tmp(), F = n => `${data}/${n}.json`, J = n => JSON.parse(fs.readFileSync(F(n), 'utf8')), env = { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:9', YIGAO_DATA: data, YIGAO_EDGE: '' };
  const draft = (id, title) => ({ id, name: '', at: Date.now(), kind: 'image', title, body: '正文', tags: [], media: [], cover: null, over: {}, exs: {}, pm: {}, r0: '' });
  const open = async () => { const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', path.join(__dirname, '..')], env }), p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; }); await p.waitForSelector('h1'); await sleep(300); return [a, p]; };
  // 让写文件真的报错。code 空着就是恢复正常
  const jam = (a, code) => a.evaluate((_e, code) => { const fs = process.mainModule.require('fs'); fs.__o ||= fs.openSync; fs.openSync = code ? (p, ...x) => { if (/\.json\.tmp$/.test(p)) throw Object.assign(new Error(code), { code }); return fs.__o(p, ...x); } : fs.__o; }, code);
  const quit = async a => { const g = a.waitForEvent('close'); await a.evaluate(() => { global.__t.win.close(); }).catch(() => {}); await g; };
  let a, p; const shot = x => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-s-${x}.png` }), al = () => p.locator('#main>.alarm').count(), txt = () => p.textContent('#main>.alarm');
  try {
    // 0.2.0 留下的账号和草稿，账号文件坏了
    const junk = Buffer.alloc(200); fs.writeFileSync(F('accounts'), junk); fs.writeFileSync(F('drafts'), JSON.stringify({ list: [draft('d1', '第一份'), draft('d2', '第二份')] })); fs.writeFileSync(F('prefs'), '{"cur":"d1"}');
    [a, p] = await open(); assert.equal(await p.inputValue('#title'), '第一份'); assert(/账号列表的文件坏了，读不出来/.test(await txt()) && /重新登录/.test(await txt())); await shot('lost'); assert(fs.readFileSync(`${data}/${fs.readdirSync(data).find(x => x.startsWith('accounts-broken-'))}`).equals(junk)); await p.click('[data-a=alarmok]'); assert.equal(await al(), 0); await p.click('nav [data-go=drafts]'); assert.equal(await p.locator('.hist').count(), 2); await p.click('nav [data-go=write]'); console.log('2 坏的留着，别的照常，也告诉用户了');
    // 硬盘满了：打字不受影响，提醒一直在；腾出空间后自己存上
    await jam(a, 'ENOSPC'); await p.click('#body'); await p.keyboard.type('硬盘满的时候接着写', { delay: 60 }); await until(al, '提醒'); assert(/草稿没存上。硬盘满了/.test(await txt())); await p.keyboard.type('，不能断', { delay: 60 }); assert(await p.evaluate(() => document.activeElement.id === 'body')); assert((await p.inputValue('#body')).includes('硬盘满的时候接着写，不能断')); await sleep(600); await shot('full'); assert.equal(J('drafts').list[0].body, '正文', '旧的那份要好好的');
    for (const v of ['accounts', 'history', 'drafts']) { await p.click(`nav [data-go=${v}]`); assert.equal(await al(), 1); await shot('full-' + v); } await p.click('[data-a=saveagain]'); await until(async () => /还是没存上/.test(await p.textContent('#toast')), '再存一次的结果'); await p.click('nav [data-go=write]');
    await jam(a); await until(async () => !await al(), '自己存上', 15000); assert(/已经存上了/.test(await p.textContent('#toast'))); assert(J('drafts').list[0].body.includes('不能断')); console.log('3 硬盘满了会提醒，腾出空间自己存上');
    // 偶尔一次没存上，马上补上，不打扰
    await a.evaluate(() => { const fs = process.mainModule.require('fs'), o = fs.openSync; let n = 0; fs.openSync = (p, ...x) => { if (/drafts\.json\.tmp$/.test(p) && !n++) throw Object.assign(new Error('EPERM'), { code: 'EPERM' }); return o(p, ...x); }; }); await p.fill('#title', '偶尔一次'); for (let i = 0; i < 12; i++) { assert.equal(await al(), 0); await sleep(100); } assert.equal(J('drafts').list.find(d => d.id === 'd1').title, '偶尔一次'); console.log('4 偶尔一次没存上，自己补上，不打扰');
    // 没存上时关软件：先问。回到软件，东西还在；存好了再关，不丢
    await a.evaluate(() => { global.__ask = []; global.__ans = [1]; process.mainModule.require(process.env.YIGAO_TEST).quit = l => { global.__ask.push(l); return global.__ans.shift(); }; }); await jam(a, 'EPERM'); await p.fill('#title', '关之前刚改的'); await a.evaluate(() => { global.__t.win.close(); }); await until(async () => (await a.evaluate(() => global.__ask.length)) === 1, '问一声'); assert.deepEqual(await a.evaluate(() => global.__ask[0]), ['草稿']); await sleep(200); assert(await a.evaluate(() => global.__t.win.isVisible())); assert.equal(await p.inputValue('#title'), '关之前刚改的'); await jam(a); await quit(a);
    [a, p] = await open(); assert.equal(await p.inputValue('#title'), '关之前刚改的'); assert.equal(await al(), 0); console.log('5 没存上时关软件会先问');
    // 草稿文件坏了：换回上一次存好的
    await p.fill('#title', '最后一次改'); await quit(a); fs.writeFileSync(F('drafts'), Buffer.alloc(fs.statSync(F('drafts')).size)); [a, p] = await open(); assert(/草稿的文件坏了，已换回上一次存好的那份/.test(await txt())); await shot('bak'); await p.click('nav [data-go=drafts]'); assert.equal(await p.locator('.hist').count(), 2); assert.equal(J('drafts').list.length, 2); await quit(a); [a, p] = await open(); assert.equal(await al(), 0, '下次打开不再提'); console.log('6 草稿坏了换回上一份\n存档全部通过');
  } catch (e) { console.log('失败', e.message, e.stack.split('\n').find(l => /store\.js/.test(l))); await shot('fail').catch(() => {}); process.exitCode = 1; }
  await a?.close().catch(() => {}); process.exit();
})();
