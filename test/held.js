'use strict';
// 打开软件时存档正被别的软件占着（没坏）：不许拿旧备份顶掉最新那份，松开以后自动换回来，中间改的也留着
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, name, ms = 15000) => { const e = Date.now() + ms; while (!await f()) { if (Date.now() > e) throw new Error('等不到：' + name); await sleep(100); } };
function unit() { // 三份合一份、断电、同步软件正在换文件，不开软件
  const merge = require('../src/merge'), same = assert.deepEqual, tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), make = (dir, o) => require('../src/store')({ dir: () => dir, waits: [40, 60], tries: [1e6], ...o }), J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
  // 随便改、随便删，跑几千轮：谁改的都不许丢，再合一次结果不变，没有重复的编号
  let seed = 7; const rnd = n => (seed = seed * 48271 % 2147483647) % n, D = (id, body) => ({ id, name: '', at: rnd(99), title: '', body });
  for (let i = 0; i < 4000; i++) {
    const base = [...Array(rnd(4))].map((_, j) => D('b' + j, '原' + j)); let n = 0; const edit = who => { const gone = new Set(), l = base.flatMap(d => { const r = rnd(4); if (!r) { gone.add(d.id); return []; } return [r === 1 ? D(d.id, who + n++) : { ...d, at: rnd(99) }]; }); for (let j = rnd(3); j--;) l.unshift(D(who + 'n' + j, who + '新' + n++)); return { l, gone }; };
    const m = edit('我'), t = edit('新存'), b = { list: base }, go = x => merge('drafts', b, { list: m.l }, { list: x }).v.list, out = go(t.l), has = new Set(out.map(d => d.body));
    for (const [x, o] of [[m, t], [t, m]]) for (const d of x.l) if (!d.body.startsWith('原')) assert(has.has(d.body), '改过的丢了'); else if (!o.gone.has(d.id) && !o.l.some(y => y.id === d.id && y.body !== d.body)) assert(has.has(d.body), '没人动的丢了');
    assert.equal(new Set(out.map(d => d.id)).size, out.length); same(go(out).map(d => d.id + d.body).sort(), out.map(d => d.id + d.body).sort(), '再合一次不能变');
  }
  same(merge('accounts', null, [{ id: 'x', k: 'dy', name: '主号' }], [{ id: 'a', k: 'dy', name: '主号' }]).v.map(x => x.name), ['主号', '账号 2'], '重名的换个名字'); same(merge('accounts', [{ id: 'a', k: 'dy' }], [], [{ id: 'a', k: 'dy', name: '新名' }]).v, [], '移除了的号不回来');
  same(merge('prefs', {}, { on: { dy: true, tt: true }, sets: [{ id: 2 }] }, { on: { dy: true }, sets: [{ id: 1 }], safe: { a: true } }).v, { on: { dy: true }, safe: { a: true }, sets: [{ id: 1 }, { id: 2 }] }, '软件自己填的不能盖掉他选的');
  // 合好存上了、旁边那份还没删就断电：下次再合一遍，不多不少
  const R = fs.readFileSync, X = fs.rmSync; let d = tmp(), f = d + '/drafts.json', lock = true; fs.writeFileSync(f, JSON.stringify({ list: [D('a', '新')] })); fs.writeFileSync(f + '.bak', JSON.stringify({ list: [D('a', '旧')] }));
  fs.readFileSync = (p, ...a) => { if (lock && String(p) === f) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); return R(p, ...a); };
  let s = make(d); same(s.read('drafts', null).list[0].body, '旧'); s.write('drafts', { list: [D('c', '加的'), D('a', '改的')] }); lock = false; fs.rmSync = () => { throw new Error('EBUSY'); }; assert.equal(s.settle()[0].twice, 1); fs.rmSync = X; assert(fs.existsSync(d + '/drafts-wait.json')); const once = J(f).list.map(x => x.id + x.body); assert.equal(once.length, 3);
  s = make(d); s.read('drafts', null); same(J(f).list.map(x => x.id + x.body), once); assert(!fs.existsSync(d + '/drafts-wait.json')); s = make(d); assert.equal(s.read('drafts', null).list.length, 3); assert.equal(s.broken.length, 0);
  // 旁边那份坏了：正本不受影响，坏的留着
  fs.writeFileSync(d + '/drafts-wait.json', '{"base"'); s = make(d); assert.equal(s.read('drafts', null).list.length, 3); assert.equal(s.broken.length, 1); assert(fs.existsSync(s.broken[0].file));
  // 上次关软件时另存的那份，这次打开也被占着：不许盖掉、不许删，读得到了一起合
  for (const mode of ['没再改', '又改了', '另存的一直占着', '又改了没松开就关']) {
    d = tmp(); f = d + '/drafts.json'; const w = d + '/drafts-wait.json', L = new Set([f]), at = () => J(f).list.map(x => x.body).sort(), list = (...l) => ({ list: l }); fs.writeFileSync(f, JSON.stringify(list(D('a', '最新的')))); fs.writeFileSync(f + '.bak', JSON.stringify(list(D('a', '旧'))));
    fs.readFileSync = (p, ...a) => { if (L.has(String(p))) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); return R(p, ...a); };
    s = make(d); s.read('drafts', null); s.write('drafts', list(D('b', '上次写的'), D('a', '旧'))); L.add(w); s = make(d); same(s.read('drafts', null).list.map(x => x.body), ['旧']);
    if (mode === '没再改') { L.clear(); s.settle(); same(at(), ['上次写的', '最新的'].sort(), mode); assert(!fs.existsSync(w)); }
    if (mode === '又改了') { assert(!s.write('drafts', list(D('c', '这次写的'), D('a', '旧')))); L.delete(w); assert(s.flush()); L.clear(); s.settle(); same(at(), ['上次写的', '这次写的', '最新的'].sort(), mode); assert(!fs.existsSync(w)); }
    if (mode === '另存的一直占着') { L.delete(f); s.settle(); same(at(), ['最新的'], mode); assert(fs.existsSync(w), '还没合进来，不能删'); L.clear(); s = make(d); s.read('drafts', null); same(at(), ['上次写的', '最新的'].sort(), mode); assert(!fs.existsSync(w)); }
    if (mode === '又改了没松开就关') { L.delete(w); assert(s.write('drafts', list(D('c', '这次写的'), D('a', '旧')))); s = make(d); same(s.read('drafts', null).list.map(x => x.body), ['这次写的', '旧']); assert(s.write('drafts', list(D('e', '第三次写的'), D('c', '这次写的'), D('a', '旧')))); L.clear(); s = make(d); s.read('drafts', null); same(at(), ['上次写的', '这次写的', '第三次写的', '最新的'].sort(), mode); assert(!fs.existsSync(w)); }
    assert.equal(s.broken.length, 0, mode);
  }
  lock = false; fs.readFileSync = (p, ...a) => { if (lock && String(p) === f) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); return R(p, ...a); };
  // 很久以前那份草稿只读不存，松开了也不许往里写
  d = tmp(); f = d + '/draft.json'; fs.writeFileSync(f, '{"title":"老的"}'); lock = true; s = make(d, { now: () => undefined }); assert.equal(s.read('draft', null), null); lock = false; same(s.settle(), []); assert.equal(R(f, 'utf8'), '{"title":"老的"}'); same(s.busy(), []);
  fs.readFileSync = R; console.log('✓ 三份合一份，断电、再合一次都不丢');
}
// 同步软件换文件时，会有一瞬间看不到文件：不许当成没有
async function blink() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')), f = d + '/accounts.json', R = fs.readFileSync, l = [{ id: 'a', k: 'dy', name: '主号' }, { id: 'b', k: 'tt', name: '主号' }]; let how = 'EBUSY'; fs.writeFileSync(f, JSON.stringify(l)); fs.writeFileSync(f + '.bak', JSON.stringify(l.slice(0, 1)));
  fs.readFileSync = (p, ...a) => { if (how && String(p) === f) throw Object.assign(new Error(how), { code: how }); return R(p, ...a); }; const s = require('../src/store')({ dir: () => d, tries: [100] }); s.read('accounts', []); how = 'ENOENT'; await sleep(160); how = ''; assert.deepEqual(JSON.parse(R(f, 'utf8')), l); await sleep(250); fs.readFileSync = R; assert.deepEqual(s.busy(), []); assert.deepEqual(JSON.parse(R(f, 'utf8')), l); console.log('✓ 同步软件正在换文件，不会当成没有');
}
(async () => {
  try { unit(); await blink(); } catch (e) { console.log('失败', e.message.split('\n').slice(0, 6).join(' '), e.stack.split('\n').find(l => /held\.js/.test(l))); process.exitCode = 1; }
  let data, a, p; const F = n => `${data}/${n}.json`, put = (n, v, old) => { fs.writeFileSync(F(n), JSON.stringify(v)); if (old !== undefined) fs.writeFileSync(F(n) + '.bak', JSON.stringify(old)); }, J = n => JSON.parse(fs.readFileSync(F(n), 'utf8')), ls = s => fs.readdirSync(data).filter(x => x.includes(s));
  const draft = (id, title, body = '正文') => ({ id, name: '', at: 1, kind: 'image', title, body, tags: [], media: [], cover: null, over: {}, exs: {}, pm: {}, r0: '' }), acc = (id, k, name) => ({ id, k, name, trust: true }), sentOne = (rid, t, d) => ({ rid, t, d, thumb: '', r: [{ k: 'dy', acc: 'a1', s: 'done' }], w: { ...draft('w', t) } });
  const hold = (...l) => l.length ? fs.writeFileSync(data + '/hold', l.join()) : fs.rmSync(data + '/hold', { force: true });
  const open = async () => { a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', path.join(__dirname, '..')], env: { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:9', YIGAO_DATA: data, YIGAO_EDGE: '', YIGAO_HOLD: data + '/hold' } }); p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; }); await p.waitForSelector('h1'); await sleep(300); };
  const quit = async () => { const g = a.waitForEvent('close'); await a.evaluate(() => { global.__t.win.close(); }).catch(() => {}); await g; a = null; };
  const al = async () => await p.locator('#main>.alarm').count() ? p.textContent('#main>.alarm') : '', shot = n => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-held-${n}.png` }), titles = () => J('drafts').list.map(d => d.title), back = n => until(async () => !/占着/.test(await al()) && !ls('-wait.json').length, n || '换回最新的');
  const one = async (name, f) => { data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')); try { await f(); console.log('✓', name); } catch (e) { console.log('失败', name, '：', e.message.split('\n').slice(0, 6).join(' ')); if (a) await shot('fail').catch(() => {}); process.exitCode = 1; } if (a) await quit().catch(() => {}); };
  const D1 = [draft('d1', '旧的标题')], D2 = [draft('d2', '昨晚新写的'), draft('d1', '改好的标题')];

  await one('草稿被占着：最新那份一直没动，松开自动换回来，界面也跟着变', async () => {
    put('drafts', { list: D2 }, { list: D1 }); put('prefs', { cur: 'd1' }); hold('drafts'); await open(); assert.equal(await p.inputValue('#title'), '旧的标题'); await sleep(1500);
    assert.deepEqual(titles(), ['昨晚新写的', '改好的标题'], '占着的时候最新那份不能动'); assert.match(await al(), /草稿.*占着.*最新那份还在/); assert(!/坏/.test(await al())); await shot('busy');
    await a.evaluate(({ shell }) => { shell.showItemInFolder = f => { global.__shown = f; }; }); await p.click('[data-a=showlatest]'); assert.equal(await a.evaluate(() => global.__shown), F('drafts'), '点一下要找到最新那份');
    hold(); await back(); assert.equal(await p.inputValue('#title'), '改好的标题'); assert.match(await p.textContent('#toast'), /草稿.*最新/); await shot('back'); await p.click('nav [data-go=drafts]'); assert.equal(await p.locator('.hist').count(), 2);
    assert.deepEqual(titles(), ['昨晚新写的', '改好的标题']); assert.equal(ls('broken').length, 0); await quit(); await open(); assert.equal(await al(), ''); assert.deepEqual(titles(), ['昨晚新写的', '改好的标题']);
  });
  await one('占着的时候接着写：新写的、改过的都留着，两边都改过的各留一份', async () => {
    put('drafts', { list: [draft('d3', '没人动过，改好的'), ...D2] }, { list: [draft('d3', '没人动过'), ...D1] }); put('prefs', { cur: 'd1' }); hold('drafts'); await open(); await p.fill('#title', '这会儿改的'); await sleep(500); await p.click('.top [data-a=fresh]'); await p.fill('#title', '这会儿新写的'); await sleep(500); assert.equal(await p.inputValue('#title'), '这会儿新写的');
    hold(); await back(); assert.deepEqual(titles().sort(), ['昨晚新写的', '没人动过，改好的', '这会儿改的', '这会儿新写的', '改好的标题'].sort()); assert.equal(await p.inputValue('#title'), '这会儿新写的', '正在写的不能被换掉'); assert.equal(J('drafts').list.filter(d => d.id === 'd1').length, 1); assert.match(J('drafts').list.find(d => d.title === '改好的标题').name, /原来存的/); assert.match(await p.textContent('#toast'), /两边都改过/);
    await p.click('nav [data-go=drafts]'); await shot('both'); assert.equal(await p.locator('.hist').count(), 5);
  });
  await one('换回来的那一下正在打拼音：打的字留着，原来那份也留着', async () => {
    put('drafts', { list: D2 }, { list: D1 }); put('prefs', { cur: 'd1' }); hold('drafts'); await open(); await p.evaluate(() => { document.querySelector('#title').focus(); document.dispatchEvent(new CompositionEvent('compositionstart')); }); hold(); await until(() => !ls('-wait.json').length && J('drafts').list.length > 1, '合好');
    await p.fill('#title', '正在打的'); await sleep(500); assert.equal(await p.inputValue('#title'), '正在打的'); await p.evaluate(() => document.dispatchEvent(new CompositionEvent('compositionend'))); await sleep(500); assert.equal(await p.inputValue('#title'), '正在打的'); assert.deepEqual(titles().sort(), ['昨晚新写的', '改好的标题', '正在打的'].sort()); assert.equal(await al(), '');
  });
  await one('一直没松开就关软件：不拦着，改的不丢，下次打开自动合到一起', async () => {
    put('drafts', { list: D2 }, { list: D1 }); put('prefs', { cur: 'd1' }); hold('drafts'); await open(); await p.click('.top [data-a=fresh]'); await p.fill('#title', '关之前写的'); await sleep(400); await quit(); assert.deepEqual(titles(), ['昨晚新写的', '改好的标题']);
    await open(); assert.equal(await p.inputValue('#title'), '关之前写的', '还占着，再打开也看得到'); await quit(); hold(); await open(); assert.equal(await al(), ''); assert.deepEqual(titles().sort(), ['关之前写的', '改好的标题', '昨晚新写的'].sort()); assert.equal(ls('-wait').length, 0); assert.equal(ls('broken').length, 0);
  });
  await one('账号被占着：新加的号、改过的名字都在；没有备份时先空着，不会当成没有', async () => {
    put('accounts', [acc('a1', 'dy', '改过的名字'), acc('a2', 'tt', '新加的号')], [acc('a1', 'dy', '主号')]); hold('accounts'); await open(); await sleep(800); assert.equal(J('accounts').length, 2); assert.match(await al(), /账号列表.*占着/); hold(); await back(); await p.click('nav [data-go=accounts]'); assert.deepEqual(J('accounts').map(x => x.name), ['改过的名字', '新加的号']); assert.equal(await p.inputValue('input.name[data-id=a1]'), '改过的名字'); assert.equal(await p.inputValue('input.name[data-id=a2]'), '新加的号'); await quit();
    fs.rmSync(F('accounts') + '.bak', { force: true }); hold('accounts'); await open(); assert.match(await al(), /先别重新登录/); await shot('none'); await sleep(800); assert.equal(J('accounts').length, 2); hold(); await back(); assert.deepEqual(J('accounts').map(x => x.id), ['a1', 'a2']); assert.equal(await p.locator('.sw[data-k=tt]').count(), 1);
  });
  await one('发过的记录被占着：最新的和这会儿刚发的都在', async () => {
    put('accounts', [acc('a1', 'dy', '主号')]); put('history', [sentOne('r2', '昨晚发的', 2), sentOne('r1', '更早发的', 1)], [sentOne('r1', '更早发的', 1)]); hold('history'); await open(); await p.evaluate(x => window.api.log(x), sentOne('r3', '刚发的', 3)); await sleep(500); assert.deepEqual(J('history').map(x => x.t), ['昨晚发的', '更早发的']);
    hold(); await back(); assert.deepEqual(J('history').map(x => x.t), ['刚发的', '昨晚发的', '更早发的']); await p.click('nav [data-go=history]'); assert.equal(await p.locator('.hist').count(), 3);
  });
  await one('设置、专用窗口的记录被占着：稳妥模式、常用话题都在，不误删还在用的登录', async () => {
    const win = 'bili-b1', dir = data + '/edge-window-' + win; fs.mkdirSync(dir); fs.writeFileSync(dir + '/login', '1');
    put('accounts', [acc('b1', 'bili', '主号')]); put('prefs', { safe: { b1: true }, sets: [{ id: 's1', name: '日常', tags: ['日常'] }, { id: 's2', name: '新存的', tags: ['新'] }] }, { sets: [{ id: 's1', name: '日常', tags: ['日常'] }] }); put('edge', { use: { bili: true }, own: { bili: true }, del: [], off: {}, who: { [win]: '9' } }, { use: { bili: true }, own: { bili: true }, del: [win], off: {}, who: {} });
    hold('prefs', 'edge'); await open(); await sleep(800); assert(fs.existsSync(dir + '/login'), '旧备份里说要删的，其实还在用'); hold(); await back(); assert.equal(J('prefs').safe.b1, true); assert.deepEqual(J('prefs').sets.map(x => x.name), ['日常', '新存的']); assert.equal(J('edge').who[win], '9'); assert.deepEqual(J('edge').del, []); assert(fs.existsSync(dir + '/login'));
  });
  await one('松开以后发现真的坏了：照旧挪到一边留着，用手上的接着存，也告诉用户', async () => {
    put('drafts', { list: D2 }, { list: D1 }); put('prefs', { cur: 'd1' }); fs.writeFileSync(F('drafts'), '{"list":[{"id"'); hold('drafts'); await open(); await p.fill('#title', '接着改'); await sleep(500); hold(); await back(); assert.deepEqual(titles(), ['接着改']); assert.equal(ls('drafts-broken-').length, 1); assert.equal(fs.readFileSync(`${data}/${ls('drafts-broken-')[0]}`, 'utf8'), '{"list":[{"id"'); assert.match(await al(), /草稿的文件坏了/);
    await a.evaluate(({ shell }) => { shell.showItemInFolder = f => { global.__shown = f; }; }); await p.click('[data-a=showbroken]'); assert(/drafts-broken-/.test(await a.evaluate(() => global.__shown)));
  });
  console.log(process.exitCode ? '存档被占着没通过' : '存档被占着全部通过'); process.exit();
})();
