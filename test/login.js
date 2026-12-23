'use strict';
// 登录：扫码后别急着收、旧登录打架、留不住就停、关掉重开还在；抖音附加项：选了才填、填不进去不算失败
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), assert = require('assert');
const { _electron } = require(process.env.PW || 'playwright'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let good = '', n = 0, kick = false, dyOut = 0; const got = {};
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x'), k = u.pathname.split('/')[1], ck = q.headers.cookie || ''; s.setHeader('content-type', 'text/html; charset=utf-8');
    const val = (new RegExp(`(?:sessionid|galaxy_creator_session_id)_${k}=(\\w+)`).exec(ck) || [])[1];
    if (/\/scan$/.test(u.pathname)) { good = 'g' + ++n; s.setHeader('set-cookie', `${k === 'xhs' ? 'galaxy_creator_session_id' : 'sessionid'}_${k}=${good}; path=/; HttpOnly`); return s.end('ok'); } // 只在当次有效的登录记录
    if (/auth$/.test(u.pathname)) { s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify({ errCode: val === good && !kick ? 0 : 300330 })); }
    if (/\/login$/.test(u.pathname)) return s.end(`<h2>扫码</h2><script>document.cookie='${k === 'xhs' ? 'galaxy_creator_session_id' : 'sessionid'}_${k}=half;path=/'</script><button id=ok style="width:200px;height:60px">扫码</button><div id=pick></div><script>ok.onclick=()=>{pick.innerHTML='<button id=me style="width:200px;height:60px">选这个视频号</button>';me.onclick=()=>fetch('/${k}/scan').then(()=>location='/${k}/home')}</script>`);
    if (k === 'dy') {
      if (/home|manage/.test(u.pathname)) return s.end(val && val !== 'half' ? 'home' : `<script>location='/dy/login'</script>`);
      if (dyOut-- > 0) return s.end(`<input class="semi-input" placeholder="没用"><script>setTimeout(()=>location='/dy/login',1500)</script>`);
      return s.end(`<body><div id=im>发布图文</div><input type=file multiple accept="image/png"><div id=f></div><script>
        self.ex={};document.querySelector('input').onchange=()=>{f.innerHTML='<input class="semi-input" placeholder="添加作品标题"><div class="zone-container editor-kit-container" contenteditable style="min-height:60px;border:1px solid"></div><div class="selectText-x1" id=st>请选择自主声明</div><div id=mb></div><button>选择音乐</button><input id=pl placeholder="输入相关位置，让更多人看到你的作品" style="width:300px"><div id=po></div><div id=hw style="width:200px;height:30px">点击输入热点词</div><div id=ho></div>'+['公开','好友可见','仅自己可见','立即发布','定时发布'].map((t,i)=>'<label><input type=radio name='+(i<3?'a':'b')+'>'+t+'</label>').join('')+'<div id=dt></div><button id=go onclick="fetch(\\'/hit\\')">发布</button>';
        st.onclick=()=>{mb.innerHTML='<div class="semi-modal"><div class="semi-modal-body">'+['内容由AI生成','内容为个人观点或见解'].map(t=>'<label class="semi-radio"><input type=radio name=s><span class="semi-radio-addon">'+t+'</span></label>').join('')+'</div><button>取消</button><button id=y>确定</button></div>';y.onclick=()=>{st.textContent=[...mb.querySelectorAll('label')].find(l=>l.firstChild.checked).textContent;mb.innerHTML=''}};
        pl.oninput=()=>{po.innerHTML=['别的地方','大稻埕码头 台北市'].filter(t=>pl.value==='大稻埕码头'||t==='别的地方').map(t=>'<div class="semi-select-option">'+t+'</div>').join('');for(const o of po.children)o.onclick=()=>{self.ex.place=o.textContent;po.innerHTML=''}};
        hw.onclick=()=>{hw.innerHTML='<input id=hi>';hi.focus();hw.onclick=null;hi.oninput=()=>{ho.innerHTML='<div role=option>#'+hi.value+' 热度 99</div>';ho.firstChild.onclick=()=>{self.ex.hot=hi.value;ho.innerHTML=''}}};
        document.querySelectorAll('[name=b]')[1].onclick=()=>dt.innerHTML='<input placeholder="日期和时间">'}</script>`);
    }
    if (u.pathname === '/hit') { got.hit = 1; return s.end(); }
    if (/home/.test(u.pathname)) return s.end((kick && k === 'sph') || val !== good ? `home<script>setTimeout(()=>location='/${k}/login',${kick ? 400 : 100})</script>` : 'home');
    // 发布页先打开，过一会儿才发现没登录
    if (val !== good || (kick && k === 'xhs')) return s.end(`<div>加载中</div><script>setTimeout(()=>location='/${k}/login',350)</script>`);
    s.end('<input type=file multiple accept="image/*"><div class="post-desc-box"><div class="input-editor" contenteditable style="min-height:60px"></div></div><input placeholder="填写标题"><button>发表</button>');
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const env = { ...process.env, YIGAO_SPH_IN: '1', YIGAO_TEST: path.join(__dirname, 'patch.js'), YIGAO_ORIGIN: 'http://127.0.0.1:' + srv.address().port, YIGAO_DATA: fs.mkdtempSync(path.join(os.tmpdir(), 'yg-')) };
  const open = async () => { const a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--no-proxy-server', path.join(__dirname, '..')], env }), p = await a.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', e => { console.log('界面报错', e.message); process.exitCode = 1; }); return [a, p]; };
  let [a, p] = await open(); const shot = x => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/r-l-${x}.png` });
  const st = () => a.evaluate(() => Object.fromEntries(global.__t.jobs.map(j => [j.k, j.s + '|' + j.msg]))), wait = async (f, ms, m) => { const e = Date.now() + ms; while (!await f().catch(() => false)) { if (Date.now() > e) throw new Error('等不到 ' + m + ' ' + JSON.stringify(await st())); await sleep(100); } }, is = (k, r, ms = 15000) => wait(async () => r.test((await st())[k]), ms, k + ' ' + r);
  const js = (who, c) => a.evaluate((_e, [w, c]) => { const t = global.__t; return (w === 'login' ? t.login.view : t.jobs.find(j => j.k === w).view).webContents.executeJavaScript(c); }, [who, c]);
  const scan = async who => { await wait(() => js(who, `!!document.getElementById('ok')`), 9000, '登录页'); await js(who, 'ok.click()'); await sleep(900); };
  const go = async on => { await p.click('nav [data-go=write]'); for (const k of ['dy', 'sph', 'xhs']) { const b = p.locator(`.sw[data-k=${k}]`); if (await b.count() && (await b.getAttribute('aria-checked') === 'true') !== on.includes(k)) { await b.click(); await sleep(350); } } await p.click('.go[data-go=tune]'); };
  const accN = () => a.evaluate(() => global.__t.accounts.length);
  try {
    for (const [i, k] of ['sph', 'xhs', 'dy'].entries()) {
      await p.click('nav [data-go=accounts]'); await p.click(`[data-a=login][data-k=${k}]`); await scan('login');
      if (k === 'sph') { await sleep(1500); assert.equal(await accN(), 0, '还没选好视频号，不能把登录页收掉'); }
      if (k === 'dy' && await accN() === 3) continue; await js('login', 'me.click()').catch(() => {}); await wait(async () => await accN() === i + 1, 9000, '加账号 ' + k);
    }
    const id = await a.evaluate(() => global.__t.accounts.map(x => x.k + (x.trust ? '1' : '0'))); console.log('账号', id.join());
    await a.evaluate(({ dialog, shell }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); global.__o = []; shell.openExternal = async u => { global.__o.push(u); }; }, [process.env.IMGS + '/1.png']);
    // 1 好好登录过的，发布时不能再要扫码。good 只认最后一次扫的，所以先单独试视频号
    good = 'g1'; await p.click('nav [data-go=write]'); await p.click('[data-a=pick]'); await p.fill('#title', '标题六个字啊'); await p.fill('#body', '正文'); await go(['sph']); await p.click('[data-a=start]'); await is('sph', /^ready/); console.log('1 登录过的直接填好');
    await p.click('[data-s=skip]'); await p.click('[data-a=finish]');
    // 2 关掉重开，登录还在
    await a.close(); [a, p] = await open(); await a.evaluate(({ shell }) => { global.__o = []; shell.openExternal = async u => { global.__o.push(u); }; }); await p.waitForSelector('.media>div'); await go(['sph']); await p.click('[data-a=start]'); await is('sph', /^ready/); console.log('2 重开后不用再扫'); await p.click('[data-s=skip]'); await p.click('[data-a=finish]');
    // 3 登录过期：扫一次就接着填
    good = 'zzz'; await go(['sph']); await p.click('[data-a=start]'); await is('sph', /^login/); await scan('sph'); assert(/^login/.test((await st()).sph), '还没选号不能往下走'); await js('sph', 'me.click()').catch(() => {}); await is('sph', /^ready/); console.log('3 过期后扫一次接着填'); await p.click('[data-s=skip]'); await p.click('[data-a=finish]');
    // 4 平台留不住登录：停下，不循环；能复制信息，能换浏览器
    good = 'zzz'; kick = true; await go(['sph', 'xhs']); await p.click('[data-a=start]'); for (const k of ['sph', 'xhs']) { await is(k, /^login/); await p.click(`.jobs button:nth-child(${k === 'sph' ? 1 : 2})`); await scan(k); await js(k, 'me.click()').catch(() => {}); await is(k, /^loop/); }
    await sleep(1500); assert(/^loop/.test((await st()).xhs)); await shot('loop'); await p.click('[data-a=diag]'); await sleep(200); const c = await a.evaluate(({ clipboard }) => clipboard.readText()); console.log(c); assert(c.includes('走过的页面') && !/=g\d|half|\?kind/.test(c) && !/\bg\d\b/.test(c));
    await p.click('[data-a=outside]'); await sleep(300); await shot('out'); assert.equal(await a.evaluate(() => global.__o.length), 1); assert(/^ready/.test((await st()).xhs)); await p.click('[data-s=done]'); await p.click('[data-a=finish]'); await p.click('[data-a=finish]'); console.log('4 留不住就停下'); kick = false;
    // 5 登录窗口里也一样
    kick = true; await p.click('nav [data-go=accounts]'); await p.click('[data-a=login][data-k=sph]'); await scan('login'); await js('login', 'me.click()').catch(() => {}); await p.waitForSelector('[data-a=diaglogin]'); await p.click('[data-a=diaglogin]'); await shot('loginloop'); await p.click('[data-a=logincancel]'); assert.equal(await accN(), 3); kick = false; console.log('5 登录窗口也会停');
    // 6 抖音附加项
    await p.click('nav [data-go=write]'); if (!await p.locator('.media>div').count()) { await a.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ filePaths: f }); }, [process.env.IMGS + '/1.png']); await p.click('[data-a=pick]'); await p.fill('#title', '标题'); await p.fill('#body', '正文'); }
    await go(['dy']); assert.equal(await p.locator('.more[open]').count(), 0); await p.click('.more summary'); assert.equal(await p.inputValue('#x-state'), '', '声明不能预选');
    const d = new Date(Date.now() + 864e5), z = x => String(x).padStart(2, '0'), when = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T18:30`;
    await p.selectOption('#x-state', '内容为个人观点或见解'); await p.fill('#x-place', '大稻埕码头'); await p.fill('#x-hot', '日落'); await p.selectOption('#x-who', '仅自己可见'); await p.fill('#x-when', '2020-01-01T10:00'); assert(await p.locator('#next').isDisabled()); await p.fill('#x-when', when); await shot('more');
    dyOut = 1; await p.click('[data-a=start]'); await is('dy', /^login/, 20000); await js('dy', `document.cookie='sessionid_dy=1;path=/';location='/dy/home'`); await is('dy', /^ready/, 40000); console.log('6 填到一半掉登录，登好接着填', await st());
    const r = await js('dy', `({ex:self.ex,st:st.textContent,who:document.querySelectorAll('[name=a]')[2].checked,dt:dt.firstChild.value})`); assert.deepEqual(r, { ex: { place: '大稻埕码头 台北市', hot: '日落' }, st: '内容为个人观点或见解', who: true, dt: when.replace('T', ' ') }); assert.equal((await st()).dy, 'ready|');
    await p.click('[data-a=music]'); await p.click('[data-s=skip]'); await p.click('[data-a=finish]'); await go(['dy']); await p.fill('#x-place', '找不到的地方'); await p.click('[data-a=start]'); await is('dy', /^ready\|.*位置没填上/, 40000); await shot('miss'); console.log('7 填不进去只提示', (await st()).dy); assert(!got.hit, '不能替用户点发布'); console.log('登录和附加项全部通过');
  } catch (e) { console.log('失败', e.message); await shot('fail').catch(() => {}); process.exitCode = 1; }
  await a.close().catch(() => {}); process.exit();
})();
