'use strict';
// 同一个号不能加两次、不能发两遍：各平台软件里的窗口，和 B站的专用 Edge 窗口。认不准的照样能加，不误挡
// 跑法：node test/same.js [soft|edge]，不写就都跑
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const NAME = { dy: '抖音', ks: '快手', tt: '今日头条', xhs: '小红书', x: 'X', bili: 'B站' }, NUM = { jia: 1001, yi: 1002, bing: 1003 };
const hex = (s, n) => require('crypto').createHash('sha256').update(s).digest('hex').slice(0, n);
// 各平台真的用来记「是哪个号」的那一项
const mark = (k, who, salt = '') => ({ dy: 'uid_tt=' + hex('dy' + who + salt, 32), tt: 'uid_tt=' + hex('tt' + who + salt, 32), ks: 'userId=77' + NUM[who], xhs: 'x-user-id-creator.xiaohongshu.com=' + hex('xhs' + who, 24), x: 'twid=u%3D88' + NUM[who], bili: 'DedeUserID=99' + NUM[who] })[k];
const IN = k => ({ xhs: 'galaxy_creator_session_id', x: 'auth_token', ks: 'userId' }[k] || 'sessionid') + '_' + k;
const PAGE = `document.body.innerHTML='<div class="bcc-upload"><input type=file accept=".mp4"></div><div id=f></div>';document.querySelector('input').onchange=()=>{f.innerHTML='<input placeholder="请输入稿件标题" style="width:400px"><div class="statement-content"></div><button id=go style="width:120px;height:36px">立即投稿</button><div id=t></div>';go.onclick=()=>fetch('/posted',{method:'POST',body:'x'}).then(()=>setTimeout(()=>t.textContent='稿件投递成功',500))}`;
(async () => {
  let who = 'jia', give = true, kick = false, salt = '', wrap = v => v; const posted = [];
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x'), k = u.pathname.split('/')[1], ck = q.headers.cookie || '', me = new RegExp(`(?:^|; )uid_${k}=(\\w+)`).exec(ck)?.[1] || '', soft = !/fake-edge/.test(q.headers['user-agent'] || ''), out = kick && soft; s.setHeader('content-type', 'text/html; charset=utf-8');
    const life = '; path=/; Max-Age=900000', ids = w => give ? [wrap(mark(k, w, salt)) + life + (k === 'dy' || k === 'tt' ? '; HttpOnly' : '')] : [];
    if (u.pathname === '/posted') { posted.push(/uid_bili=(\w+)/.exec(ck)?.[1]); return s.end('ok'); }
    if (/scan$/.test(u.pathname)) { s.setHeader('set-cookie', [IN(k) + '=1' + life, `uid_${k}=${who}` + life, ...ids(who)]); return s.end(); }
    if (/login$/.test(u.pathname)) return s.end(`<button id=ok style="width:200px;height:60px">扫码</button><script>ok.onclick=()=>fetch('/${k}/scan').then(()=>location='/${k}/home')</script>`);
    if (!me || out) return s.end(`后台<script>setTimeout(()=>location='/${k}/login',200)</script>`);
    if (k === 'bili') s.setHeader('set-cookie', ids(me)); s.end(/home/.test(u.pathname) ? '后台' : `<body><script>${k === 'bili' ? PAGE : ''}</script>`);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const root = process.env.APP || path.join(__dirname, '..'); let data, a, p;
  const J = (n, x) => fs.writeFileSync(`${data}/${n}.json`, JSON.stringify(x)), R = n => JSON.parse(fs.readFileSync(`${data}/${n}.json`)), fresh = () => { data = fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')); };
  const open = async () => { a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', root], env: { ...process.env, YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:' + srv.address().port, YIGAO_DATA: data, YIGAO_EDGE: path.join(__dirname, 'edge.sh') } }); p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; }); await a.evaluate(({ dialog, shell }, [i, v]) => { dialog.showOpenDialog = async (_w, o) => ({ filePaths: [o.filters[0].extensions.includes('mp4') ? v : i] }); shell.openExternal = async () => {}; }, [process.env.IMGS + '/1.png', process.env.VIDH]); };
  const until = async (f, why, ms = 20000) => { const e = Date.now() + ms; for (;;) { const v = await Promise.resolve().then(f).catch(() => 0); if (v) return v; if (Date.now() > e) throw new Error('等不到：' + why); await sleep(100); } };
  const shot = x => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-same-${x}.png` }), panel = () => p.textContent('#login'), acc = async () => { await p.click('nav [data-go=accounts]'); await sleep(150); };
  const rows = k => p.evaluate(k => [...document.querySelectorAll('.pl li')].find(l => l.textContent.includes(k)).querySelectorAll('input.name').length, NAME[k]), names = k => p.evaluate(k => [...[...document.querySelectorAll('.pl li')].find(l => l.querySelector('b').textContent === k).querySelectorAll('input.name')].map(e => e.value).join(), NAME[k]), small = id => p.evaluate(id => document.querySelector(`input.name[data-id="${id}"]`).parentElement.querySelector('small').textContent, id);
  const js = (i, c) => a.evaluate((_e, [i, c]) => { const t = global.__t, j = i === 'login' ? t.login : t.jobs[i]; return j.tab ? j.tab.cmd('Runtime.evaluate', { expression: c, returnByValue: true, awaitPromise: true }).then(r => r.result.value) : j.view.webContents.executeJavaScript(c); }, [i, c]);
  const scan = async (i, name) => { await until(() => js(i, `!!document.getElementById('ok')`), '登录页 ' + i); who = name; await js(i, 'ok.click()').catch(() => {}); };
  const add = async (k, name, id) => { await p.click(id ? `[data-a=login][data-id="${id}"]` : `.pl [data-a=login][data-k=${k}]:not([data-id])`); await scan('login', name); await until(() => a.evaluate(() => !global.__t.login), '登录有结果'); await until(async () => await p.isHidden('#login') || /加过了|刚才扫的是|没留住/.test(await panel()), '界面有结果'); return await p.isHidden('#login') ? '加上' : panel(); };
  const close = () => p.click('#login [data-a=logincancel]'), jar = id => a.evaluate(({ session }, id) => session.fromPartition('persist:acc-' + id).cookies.get({}).then(l => l.map(c => `${c.name}=${c.value}`).join('; ')), id);
  const seed = (id, k, w) => a.evaluate(async ({ session }, [id, u, l]) => { for (const x of l) { const i = x.indexOf('='); await session.fromPartition('persist:acc-' + id).cookies.set({ url: u, name: x.slice(0, i), value: x.slice(i + 1), expirationDate: Date.now() / 1000 + 9e5 }); } }, [id, 'http://127.0.0.1:' + srv.address().port, [IN(k) + '=1', `uid_${k}=${w}`, mark(k, w)]]);
  const st = () => a.evaluate(() => global.__t.jobs.map(j => `${j.a.name}|${j.s}|${j.msg}`)), is = async (i, r) => { try { await until(async () => r.test((await st())[i]), '', 30000); } catch { throw new Error(`第 ${i + 1} 份等不到 ${r}，现在 ` + JSON.stringify(await st())); } };
  const dirs = () => fs.readdirSync(data).filter(f => /^edge-window/.test(f) && fs.statSync(path.join(data, f)).isDirectory()).sort();
  const press = async i => { const [x, y] = await js(i, `(()=>{const b=document.getElementById('go').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); for (const type of ['mousePressed', 'mouseReleased']) await a.evaluate((_e, [i, m]) => global.__t.jobs[i].d.cmd('Input.dispatchMouseEvent', m), [i, { type, x, y, button: 'left', clickCount: 1 }]); };
  const write = async (k, all = true) => { await p.click('nav [data-go=write]'); if (!await p.locator('.media>div').count()) { if (k === 'bili') await p.click('[data-a=kind][data-v=video]'); await p.click('[data-a=pick]'); await p.fill('#title', '一条测试的标题'); await p.fill('#body', '正文'); await p.waitForSelector('.media>div'); }
    for (let b; (b = await p.$(`.sw[aria-checked=true][data-k]:not([data-k=${k}]):not([disabled])`));) { await b.click(); await sleep(350); }
    if (await p.getAttribute(`.sw[data-k=${k}]`, 'aria-checked') !== 'true') { await p.click(`.sw[data-k=${k}]`); await sleep(400); } if (all) for (let b; (b = await p.$(`[data-a=acc][data-k=${k}][aria-pressed=false]`));) { await b.click(); await sleep(100); }
    await p.click('.go[data-go=tune]'); if (k === 'bili') { await p.selectOption('#x-zone', '我到页面里自己选'); await p.click('[data-a=from][data-v=自制]'); } };
  const start = async () => { await p.click('[data-a=start]'); await p.waitForSelector('.jobs'); }, off = async () => { for (let i = 0; i < 4 && await p.locator('.strip [data-s=skip]').count(); i++) { await p.click('.strip [data-s=skip]'); await sleep(150); } if (await p.locator('.jobs').count()) await p.click('[data-a=finish]'); await sleep(250); };
  const only = process.argv[2], USE = { off: {}, use: { bili: true }, own: { bili: true }, del: [] };
  try {
    if (only !== 'edge') {
      fresh(); await open(); await acc(); const got = [];
      for (const k of Object.keys(NAME)) {
        assert.equal(await add(k, 'jia'), '加上'); const one = R('accounts').find(x => x.k === k), was = await jar(one.id), t = await add(k, 'jia'), n = R('accounts').filter(x => x.k === k).length;
        if (n !== 1) { got.push(NAME[k]); continue; }
        assert.match(t, /这个号已经加过了，就是「主号」/); if (k === 'dy') await shot('add'); await close(); assert.equal(await jar(one.id), was, '原来那个号的登录不能动'); assert.equal(await names(k), '主号');
        assert.equal(await add(k, 'yi'), '加上', NAME[k] + '真正不同的号要能加'); assert.equal(await names(k), '主号,账号 2');
      }
      assert.deepEqual(got, [], '这些平台同一个号加成了两行：' + got.join('、')); console.log('1 六个平台：同一个号再加一次不会多一行，不同的号照样能加');
      // 重新登录时扫错了号
      const [z, e] = R('accounts').filter(x => x.k === 'xhs'), zj = await jar(z.id); await a.evaluate((_e, id) => { const x = global.__t.accounts.find(x => x.id === id); x.expired = true; delete x.trust; }, e.id); await p.evaluate(id => api.rename(id, '小号'), e.id); await until(() => p.locator(`[data-a=login][data-id="${e.id}"]`).count(), '重新登录按钮');
      assert.match(await add('xhs', 'jia', e.id), /刚才扫的是「主号」那个号，不是「小号」/); await shot('relogin'); await close(); assert.equal(await names('xhs'), '主号,小号'); assert.match(await small(e.id), /要重新登录/); assert.equal(await jar(z.id), zj); assert.doesNotMatch(await jar(e.id), /uid_xhs/);
      assert.equal(await add('xhs', 'yi', e.id), '加上'); assert.match(await small(e.id), /^已登录$/); console.log('2 重新登录扫错号：说清楚是哪个号，换对的再扫就好');
      // 发布时才扫码，又扫错了
      await a.evaluate(({ session }, id) => session.fromPartition('persist:acc-' + id).clearStorageData(), e.id); await write('xhs'); await start(); await is(0, /^主号\|ready/); await is(1, /^小号\|login/); await scan(1, 'jia'); await is(1, /^小号\|fail\|刚才扫的是「主号」/); await p.click('.jobs button:nth-child(2)'); await sleep(200); await shot('wrong'); assert.match((await st())[0], /\|ready/); await p.click('[data-a=retry]'); await is(1, /\|login/); await scan(1, 'yi'); await is(1, /^小号\|ready/); await off(); console.log('3 发布时扫错号：不会拿主号再发一遍');
      await a.close();
      // 认不出来的：平台没给、给得不像、一次给了两个不一样的，都照样能加
      fresh(); await open(); await acc(); give = false; assert.equal(await add('ks', 'jia'), '加上'); assert.equal(await add('ks', 'jia'), '加上'); give = true; wrap = () => 'DedeUserID=0'; assert.equal(await add('bili', 'jia'), '加上'); assert.equal(await add('bili', 'yi'), '加上'); wrap = v => v;
      salt = '1'; assert.equal(await add('tt', 'jia'), '加上'); salt = '2'; assert.equal(await add('tt', 'jia'), '加上'); salt = ''; assert.equal(await add('xhs', 'jia'), '加上'); await seed(R('accounts').at(-1).id, 'xhs', 'yi'); await a.evaluate(({ session }, [id, u]) => session.fromPartition('persist:acc-' + id).cookies.set({ url: u, name: 'x-user-id-creator.rednote.com', value: 'ffffffffffffffffffffffff' }), [R('accounts').at(-1).id, 'http://127.0.0.1:' + srv.address().port]); assert.equal(await add('xhs', 'yi'), '加上'); console.log('4 认不准的不拦');
      await a.close();
      // 以前已经加重的两行
      fresh(); J('accounts', [['a', '主号'], ['b', '账号 2'], ['c', '账号 3']].map(([id, name]) => ({ id, k: 'xhs', name, trust: true }))); await open(); const put = async () => { for (const [id, w] of [['a', 'jia'], ['b', 'jia'], ['c', 'yi']]) await seed(id, 'xhs', w); }; await put(); await a.close(); const before = R('accounts'); await open(); await acc();
      assert.deepEqual(R('accounts'), before, '不能自己删'); assert.equal(await small('a'), '已登录'); assert.match(await small('b'), /和「主号」是同一个号/); assert.equal(await small('c'), '已登录'); await shot('rows');
      await write('xhs'); assert.match(await p.textContent('#iss'), /「账号 2」和「主号」是同一个号/); assert(await p.isDisabled('#next')); await shot('tune'); await p.click('#iss [data-a=onesame]'); assert(await p.isEnabled('#next')); await start(); assert.deepEqual((await st()).map(x => x.split('|')[0]), ['主号', '账号 3']); await off();
      // 界面没拦住也不行：填之前再看一次。前一份不发了，后一份才能发
      const mid = await p.evaluate(async f => (await api.addPaths2([f]))[0].id, process.env.IMGS + '/1.png');
      await p.evaluate(m => api.start({}, ['a', 'b'].map(acc => ({ id: 'j' + acc, k: 'xhs', acc, w: { kind: 'image', title: 't', body: 'b', text: 't', tags: [], media: [m], cover: '', ex: {} } }))), mid); await is(0, /\|ready/); await is(1, /^账号 2\|skip\|和「主号」是同一个号/); await p.evaluate(() => api.retry('jb')); await sleep(800); await is(1, /\|skip\|和「主号」/); await p.evaluate(() => api.mark('ja', 'skip')); await p.evaluate(() => api.retry('jb')); await is(1, /\|ready/); await p.evaluate(() => api.finish()); console.log('5 以前加重的两行：不删，标出来，发布时只发一遍');
      // 记录：主号发过了，同一个号的另一行不算「没发」；移除主号，记录跟着留下的那一行
      await a.close(); const w = { kind: 'image', title: '发过的', body: '正文', tags: [], over: {}, exs: {}, pm: {}, r0: '', media: [{ path: process.env.IMGS + '/1.png', name: '1.png', kind: 'image' }], cover: null }; J('history', [{ rid: 'r1', from: 'd1', t: '发过的', d: 1, thumb: '', r: [{ k: 'xhs', acc: 'a', s: 'done' }, { k: 'xhs', acc: 'b', s: 'skip' }], w }]); await open();
      await p.click('nav [data-go=history]'); assert.equal(await p.textContent('[data-a=again]'), '再用一次'); await acc(); await p.click('[data-a=delacc][data-id=a]'); await until(async () => await names('xhs') === '账号 2,账号 3', '移除'); assert.equal(await small('b'), '已登录'); assert.deepEqual(R('history')[0].r.map(r => r.acc + r.s), ['bdone', 'bskip']); await p.click('nav [data-go=history]'); assert.equal(await p.textContent('[data-a=again]'), '再用一次'); assert.match(await jar('b'), /uid_xhs=jia/); await a.close(); console.log('6 补发不会补到同一个号上');
    }
    if (only !== 'soft') {
      // 软件里的窗口被退回、换到专用窗口的当口，扫的是加过的号
      fresh(); await open(); await acc(); assert.equal(await add('bili', 'jia'), '加上'); kick = true; await p.click('.pl [data-a=login][data-k=bili]:not([data-id])'); await scan('login', 'jia'); await until(async () => R('edge').use.bili && !await a.evaluate(() => !!global.__t.login), '换到专用窗口'); await sleep(300); assert.equal(R('accounts').length, 1, '换窗口时把同一个号加成了两行'); assert.match(await panel(), /已经加过了/); await close(); await a.close(); console.log('7 换到专用窗口的当口：也不会多一行');
      fresh(); J('accounts', []); J('edge', USE); await open(); await acc();
      // 现成的那个窗口里登录过主号
      await write('bili'); await start(); await is(0, /\|login/); await scan(0, 'jia'); await is(0, /\|ready/); await off(); await acc(); assert.match(await add('bili', 'jia'), /已经加过了/); await shot('edge'); await close(); assert.deepEqual(R('accounts'), []); assert.deepEqual(dirs(), ['edge-window-bili']); assert.deepEqual(R('edge').del, []);
      assert.equal(await add('bili', 'yi'), '加上'); assert.equal(await names('bili'), '主号,账号 2'); const two = dirs(); assert.match(await add('bili', 'yi'), /就是「账号 2」/); await close(); assert.deepEqual(dirs(), two, '没加成的窗口要清掉'); await a.close(); await open(); await acc(); assert.match(await add('bili', 'jia'), /就是「主号」/); await close(); assert.equal(await add('bili', 'bing'), '加上'); assert.equal(await names('bili'), '主号,账号 2,账号 3'); console.log('8 专用窗口：重开软件后也认得出来，不同的号照样能加');
      // 发布时在专用窗口里扫错号
      const [m, b] = R('accounts'); await p.click(`[data-a=edgeforget][data-id="${b.id}"]`); await until(() => dirs().length === 2, '清除登录'); assert.equal(Object.keys(R('edge').who).length, 2); await write('bili'); await start(); await is(0, /\|ready/); await is(1, /\|login/); await scan(1, 'jia'); await is(1, /^账号 2\|fail\|刚才扫的是「主号」/); assert(!dirs().includes('edge-window-bili-' + b.id), '扫错的登录要清掉'); await p.click('.jobs button:nth-child(2)'); await p.click('[data-a=retry]'); await is(1, /\|login/); await scan(1, 'yi'); await is(1, /\|ready/); await press(1); await is(1, /\|done/); await press(0); await is(0, /\|done/); await is(2, /\|ready/); assert.deepEqual(posted, ['yi', 'jia']); await off(); await a.close(); console.log('9 专用窗口里扫错号：退出来重扫，各发各的');
      // 旧版加重的两行，软件还不知道是谁：发布时打开窗口就认出来，第二份不填
      fresh(); J('accounts', [{ id: 'a', k: 'bili', name: '主号', trust: true }]); J('edge', USE); posted.length = 0; give = false; await open(); await acc(); assert.equal(await add('bili', 'jia'), '加上'); await write('bili'); await start(); await is(0, /\|login/); await scan(0, 'jia'); await is(0, /\|ready/); await is(1, /\|ready/); await off(); give = true;
      await write('bili'); await start(); await is(0, /\|ready/); await is(1, /^账号 2\|skip\|和「主号」是同一个号/); await p.click('.jobs button:nth-child(2)'); await sleep(200); await shot('skip'); await press(0); await is(0, /\|done/); await off(); assert.deepEqual(posted, ['jia'], '同一个号发了两遍'); assert.equal(R('accounts').length, 2); assert.equal(dirs().length, 2); await acc(); assert.match(await small(R('accounts')[1].id), /和「主号」是同一个号/); await a.close(); console.log('10 旧版加重的两个专用窗口：打开时认出来，只发一遍');
    }
    console.log('认重复的号全部通过');
  } catch (e) { console.log('失败', e.message); await shot('fail').catch(() => {}); process.exitCode = 1; }
  await a.close().catch(() => {}); process.exit();
})();
