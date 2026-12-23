'use strict';
const { app, BrowserWindow, WebContentsView, ipcMain, dialog, protocol, session, clipboard, nativeImage, shell, Menu } = require('electron');
const path = require('path'), fs = require('fs'), crypto = require('crypto'), { pathToFileURL } = require('url'), { Readable } = require('stream');
const P = require('./platforms');
const { Driver, Stop, Relogin, sleep } = require('./driver');
const { Edge, find: findEdge } = require('./edge');
const TEST = !app.isPackaged && process.env.YIGAO_TEST ? require(process.env.YIGAO_TEST) : null;
if (TEST) TEST.patch(P);

// 自己的名字和数据目录，不和任何别的软件共用
app.setName('Yigao');
app.setPath('userData', process.env.YIGAO_DATA && !app.isPackaged ? process.env.YIGAO_DATA : path.join(app.getPath('appData'), 'Yigao'));
if (process.platform === 'win32') app.setAppUserModelId('app.yigao.desktop');
if (!app.requestSingleInstanceLock()) app.quit();
protocol.registerSchemesAsPrivileged([{ scheme: 'yigao-media', privileges: { standard: true, secure: true, stream: true, corsEnabled: true, supportFetchAPI: true } }]);

/* ---------- 本机存档 ---------- */
const file = n => path.join(app.getPath('userData'), n + '.json');
const read = (n, d) => { try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch { return d; } };
const write = (n, v) => { const t = file(n) + '.tmp'; fs.writeFileSync(t, JSON.stringify(v)); fs.renameSync(t, file(n)); };
let accounts = [], history = [], fails = {}, win, up;
const media = new Map();
const EXT = { image: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'], video: ['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi', 'flv'] };
function addMedia(p) {
  const e = path.extname(p).slice(1).toLowerCase(), kind = EXT.image.includes(e) ? 'image' : EXT.video.includes(e) ? 'video' : null;
  if (!kind) return null;
  try { const s = fs.statSync(p); if (!s.isFile()) return null; const id = crypto.randomUUID(); media.set(id, p); return { id, path: p, name: path.basename(p), kind, size: s.size }; } catch { return null; }
}
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm' };
function serve(p, range) { // 只给界面看用户自己选过的文件
  let size; try { size = fs.statSync(p).size; } catch { return new Response('', { status: 404 }); }
  const m = /bytes=(\d+)-(\d*)/.exec(range || ''), a = m ? +m[1] : 0, b = m && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  const h = { 'content-type': MIME[path.extname(p).slice(1).toLowerCase()] || 'application/octet-stream', 'content-length': String(Math.max(0, b - a + 1)), 'accept-ranges': 'bytes', 'access-control-allow-origin': '*' };
  if (m) h['content-range'] = `bytes ${a}-${b}/${size}`;
  return new Response(size ? Readable.toWeb(fs.createReadStream(p, { start: a, end: b })) : null, { status: m ? 206 : 200, headers: h });
}
const send = (n, d) => { if (win && !win.isDestroyed()) win.webContents.send(n, d); };

/* ---------- 账号 ---------- */
const part = a => 'persist:acc-' + a.id;
const cookiesOf = async a => a.ext ? [] : (await session.fromPartition(part(a)).cookies.get({})).filter(c => TEST || [P[a.k].host, P[a.k].host2].some(h => h && (c.domain || '').replace(/^\./, '').endsWith(h)));
const logged = async a => !!a.trust || P[a.k].loggedIn(await cookiesOf(a));
// 在电脑浏览器里发的平台不用在软件里登录，给界面一个现成的「账号」
const extAcc = k => ({ id: 'ext-' + k, k, name: '电脑浏览器', ext: true, ok: true, edge: edgeOk(), has: fs.existsSync(edgeDir()) });
// 专用 Edge 窗口。这个版本里平台退回过一次，就一直用手动做法，不再让用户扫码；装了新版再给一次机会
let edge = null, edgeOff = false;
const edgeDir = () => path.join(app.getPath('userData'), 'edge-window');
const edgeExe = () => findEdge(app.isPackaged ? '' : process.env.YIGAO_EDGE);
const edgeOk = () => !edgeOff && !!edgeExe();
const accOf = id => accounts.find(a => a.id === id) || Object.keys(P).filter(k => P[k].ext).map(extAcc).find(a => a.id === id);
async function accountList() { const out = Object.keys(P).filter(k => P[k].ext).map(extAcc); for (const a of accounts) if (!P[a.k].ext) out.push({ ...a, err: !!fails[a.id], ok: a.expired ? false : await logged(a) }); return out; }
// 最近一次没登录上的信息留在本机，关掉登录窗口也能再复制。新账号还没存下来，就记在平台名下
const failKey = (a, old = true) => old ? a.id : 'new-' + a.k;
const saveFail = (key, d) => { if (d) fails[key] = d; else if (!(key in fails)) return; else delete fails[key]; write('login-fails', fails); send('fails', Object.keys(fails)); };
const pushAccounts = async () => { write('accounts', accounts); send('accounts', await accountList()); };

/* ---------- 平台网页 ---------- */
let bounds = { x: 0, y: 0, width: 0, height: 0 }, active = null, login = null, jobs = [], work = null, runId = 0, zoomBy = 1;
const sameSite = (u, k) => { try { const h = new URL(u); return h.protocol === 'https:' || (h.protocol === 'http:' && [P[k].host, P[k].host2].some(d => d && (h.hostname === d || h.hostname.endsWith('.' + d)))) || (TEST && h.protocol === 'http:'); } catch { return false; } };
function makeView(a) {
  const v = new WebContentsView({ webPreferences: { partition: part(a), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  v.setBackgroundColor('#ffffff'); v.setBorderRadius?.(16);
  const wc = v.webContents;
  wc.session.setPermissionRequestHandler((_w, p, cb) => cb(['fullscreen', 'clipboard-sanitized-write'].includes(p)));
  wc.on('will-navigate', (e, u) => { if (!sameSite(u, a.k)) e.preventDefault(); });
  wc.setWindowOpenHandler(({ url }) => sameSite(url, a.k) || url === 'about:blank' ? { action: 'allow', overrideBrowserWindowOptions: { parent: win, autoHideMenuBar: true, webPreferences: { partition: part(a), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } } } : { action: 'deny' });
  wc.on('will-prevent-unload', e => e.preventDefault());
  win.contentView.addChildView(v); park(v);
  return v;
}
// 没在看的页面移到窗口外面，继续加载和上传
const alive = v => !!v && !!v.webContents && !v.webContents.isDestroyed();
function park(v) { v.setBounds({ x: -5000, y: 0, width: 1240, height: 900 }); v.webContents.setZoomFactor(1); }
function place() {
  for (const v of [...jobs.map(j => j.view), login?.view]) {
    if (!alive(v)) continue;
    if (v === active && bounds.width > 50 && bounds.height > 50) { win.contentView.addChildView(v); v.setBounds(bounds); v.webContents.setZoomFactor(Math.max(.5, Math.min(1.2, bounds.width / 1240 * zoomBy))); }
    else park(v);
  }
}
function drop(v) { if (!v) return; try { win.contentView.removeChildView(v); } catch {} if (alive(v)) v.webContents.close({ waitForBeforeUnload: false }); if (active === v) active = null; }

/* ---------- 发布 ---------- */
const pub = j => ({ id: j.id, k: j.k, a: j.a.name, acc: j.a.id, s: j.s, msg: j.msg || '', out: !!j.out, man: !!j.manual, edge: !!j.tab, diag: !!j.diag, hand: !!P[j.k].hand });
const pushJobs = () => send('jobs', jobs.map(pub));
const set = (j, s, msg = '') => { if (['done', 'skip'].includes(j.s) && s !== 'fill') return; j.s = s; j.msg = msg; pushJobs(); };
function closeJobs() { runId++; for (const j of jobs) { if (j.s === 'login' && j.trail) loginDiag(j.a, j.trail, '收工时还没登录上').then(d => saveFail(failKey(j.a), d)); j.d?.close(); drop(j.view); if (j.tab && j.s !== 'done') edge?.close(); } jobs = []; }
// 记下走过哪些页面，出错时给用户复制。去掉参数，长编号打码，不含账号、内容和登录信息
const clean = u => { try { const x = new URL(u); return x.origin + x.pathname.split('/').map(s => /\d{5,}|.{28,}/.test(s) ? '*' : s).join('/'); } catch { return ''; } };
function trail(wc) {
  const t0 = Date.now(), l = [], add = (n, u) => { const c = `${((Date.now() - t0) / 1000).toFixed(1)}s ${n} ${clean(u)}`; if (l.length < 60) l.push(c); };
  wc.on('did-navigate', (_e, u, code) => add('打开' + (code > 0 ? code : ''), u)); wc.on('did-navigate-in-page', (_e, u, main) => main && add('页内', u));
  wc.on('did-redirect-navigation', d => d.isMainFrame && add('跳转', d.url)); wc.on('did-fail-load', (_e, code, _d, u, main) => main && add('没打开' + code, u));
  return l;
}
async function loginDiag(a, l, why) {
  const cs = await cookiesOf(a).catch(() => []);
  return JSON.stringify({ 平台: P[a.k].name, 问题: why, 时间: new Date().toLocaleString('zh-CN', { hour12: false }), 版本: app.getVersion(), 走过的页面: l, ...(a.ext ? { 窗口: '专用 Edge' } : { sessionid个数: cs.filter(c => c.name === 'sessionid').length, 登录记录: cs.map(c => `${c.name} | ${c.domain} ${c.hostOnly ? '只限本站' : '整个域'} | ${c.value ? '有' : '空'} | ${c.session ? '关软件就失效' : c.expirationDate * 1000 < Date.now() ? '已过期' : '长期'}`) }) }, null, 1);
}
const T = TEST ? 150 : 1000;
/* 视频号：直接问平台登录还有没有效。在它自己的页面里问，带的就是这个窗口真实的登录。
   ok 有效；bad 平台明确说无效；unknown 没问到（断网、没见过的错误码），不能当成过期。 */
async function probe(a, wc, log = []) {
  const p = P[a.k], u = wc.getURL(); if (!p.auth || !(p.inside.test(u) || p.loginUrl.test(u))) return 'unknown';
  let r; try {
    r = await Promise.race([sleep(9000), wc.executeJavaScriptInIsolatedWorld(998, [{ code: `fetch(${JSON.stringify(p.auth)},{method:'POST',headers:{'content-type':'application/json'},body:'{}'}).then(async r=>{const t=await r.text();let c=null;try{const j=JSON.parse(t);c=j.errCode??j.errcode??null}catch{}return{h:r.status,c,page:/html/i.test(r.headers.get('content-type')||'')}}).catch(()=>null)` }])]);
  } catch {}
  const out = !r ? 'unknown' : r.c !== null && Number(r.c) === 0 ? 'ok' : p.authBad.includes(Number(r.c)) || (r.page && r.h < 400) ? 'bad' : 'unknown';
  log.push(`问平台登录：${{ ok: '有效', bad: '无效', unknown: '没问到' }[out]}${r ? ` 状态${r.h} 错误码${r.c}${r.page ? ' 返回网页' : ''}` : ''}`); return out;
}
const setBack = (ck, c, exp) => ck.set({ url: `http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path}`, name: c.name, value: c.value, ...(c.hostOnly ? {} : { domain: c.domain }), path: c.path, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite, ...(exp ? { expirationDate: exp } : {}) });
// 新旧两个 sessionid 会一起发给平台，旧的会把新登录顶掉。逐个试，只留平台认的那个；都不认就原样放回
async function check(a, wc, log) {
  const first = await probe(a, wc, log); if (first !== 'bad') return first;
  const ck = session.fromPartition(part(a)).cookies, all = (await cookiesOf(a)).filter(c => c.name === 'sessionid'); if (all.length < 2) return first;
  all.sort((x, y) => (y.hostOnly && y.value ? 1 : 0) - (x.hostOnly && x.value ? 1 : 0));
  for (const c of all.filter(c => c.value)) {
    for (const o of all) await setBack(ck, o, o === c ? o.expirationDate : 1).catch(() => {});
    const r = await probe(a, wc, log); if (r === 'ok') { log.push(`有 ${all.length} 个 sessionid，只留下有效的`); await ck.flushStore(); return 'ok'; }
  }
  for (const o of all) await setBack(ck, o, o.expirationDate).catch(() => {});
  return first;
}
const sid = async a => (await cookiesOf(a)).filter(c => c.name === 'sessionid').map(c => c.value).sort().join();
/* 等登录有结果。in：真的登录好了；back：登录好了又被平台退回登录页；gone：不用等了。
   视频号、小红书看有没有稳稳停在后台页面里，视频号还要问过平台；别的平台看登录记录。 */
async function waitLogin(a, wc, stop, forced = () => false, log = []) {
  const p = P[a.k]; let ok = 0, phase = 0, out = 0, idle = 0, again = 0, asked = p.auth ? await sid(a) : ''; // 1 到过登录页，2 之后进过后台，3 又被退回登录页
  const see = () => { const u = wc.getURL(); if (p.loginUrl.test(u)) phase = phase >= 2 ? 3 : 1; else if (phase && p.inside?.test(u)) phase = 2; };
  const home = async () => { again++; ok = out = idle = 0; phase = 1; await wc.loadURL(P[a.k].home).catch(() => {}); };
  see(); wc.on('did-navigate', see); wc.on('did-navigate-in-page', see);
  try {
    for (;;) {
      await sleep(T); if (stop()) return 'gone'; if (forced()) return 'in';
      const u = wc.getURL(), atLogin = p.loginUrl.test(u);
      if (p.inside && phase === 3 && atLogin) { // 可能只是路过，停住了才算；停住了也先问平台，再下结论
        if (++out < 4) continue; if (!p.auth) return 'back';
        const r = await check(a, wc, log); if (stop()) return 'gone';
        if (r === 'ok' && again < 2) { await home(); continue; }
        if (r === 'unknown' && out < 7) continue;
        return 'back';
      }
      out = 0;
      // 扫完码页面没动，但平台已经给了新的登录：问一下，有效就带进后台
      if (p.auth && atLogin && ++idle >= 8 && again < 2) { idle = 0; const now = await sid(a); if (now && now !== asked) { asked = now; if (await check(a, wc, log) === 'ok' && !stop() && p.loginUrl.test(wc.getURL())) await home(); } continue; }
      const good = !atLogin && (p.inside ? p.inside.test(u) && !wc.isLoadingMainFrame() : await logged(a));
      ok = good ? ok + 1 : 0; if (ok < (p.inside ? 4 : 3)) continue;
      if (!p.auth || await check(a, wc, log) !== 'bad') return 'in';
      if (ok >= 8 && phase === 2) return 'back'; // 没到过登录页的，多半是页面还没来得及跳，接着等
    }
  } finally { if (!wc.isDestroyed()) { wc.off('did-navigate', see); wc.off('did-navigate-in-page', see); } }
}
// 发布页打开后是不是要登录。有的平台过几秒才退回登录页，多看一会儿
async function needLogin(a, wc, stop) {
  const p = P[a.k]; if (!p.inside) { await sleep(TEST ? 300 : 2500); return p.loginUrl.test(wc.getURL()) || !await logged(a); }
  for (let i = 0, ok = 0, out = 0; i < 20; i++) { await sleep(T); if (stop()) return false; const u = wc.getURL(); out = p.loginUrl.test(u) ? out + 1 : 0; ok = p.inside.test(u) && !wc.isLoadingMainFrame() ? ok + 1 : 0; if (out >= 2) return true; if (ok >= 4) return false; }
  return p.loginUrl.test(wc.getURL());
}
const pageOf = (a, w) => { const p = P[a.k]; if (p.open) return p.open(w); const u = new URL(p.url[w.kind]); if (a.host && p.twin?.test(a.host)) u.host = a.host; return u.toString(); };
function signedIn(a, wc) { delete a.expired; if (P[a.k].inside) a.trust = true; try { const h = new URL(wc.getURL()).host; if (P[a.k].twin?.test(h)) a.host = h; } catch {} }
const wipe = a => session.fromPartition(part(a)).clearStorageData({ storages: ['cookies'] }).catch(() => {});

// 用用户平时的浏览器，自己放文字和图
function byHand(j, why = '') { j.d?.close(); j.d = null; j.tab = null; j.manual = true; j.out = false; if (j.s === 'skip') return; set(j, 'ready', why); }
async function runJob(j, again) {
  const p = P[j.k], my = runId, mine = ++j.run, gone = () => my !== runId || mine !== j.run || (j.tab ? j.tab.isDestroyed() : !alive(j.view)), stop = () => gone() || j.s === 'skip' || j.out;
  j.d?.close(); drop(j.view); j.d = null; j.out = false; j.force = false; if (!again) j.scanned = false; j.tab = null; j.manual = false; j.diag = '';
  if (p.ext && !edgeOk()) return byHand(j);
  set(j, 'fill'); let wc;
  if (p.ext) {
    j.view = null; edge ||= new Edge(edgeExe(), edgeDir());
    try { wc = await edge.open(); } catch { edge.close(); if (my === runId && mine === j.run) byHand(j, '专用的 Edge 窗口没打开。'); return; }
    if (my !== runId || mine !== j.run || j.s === 'skip') return; j.tab = wc; pushJobs();
    wc.once('destroyed', () => { if (my === runId && mine === j.run && j.tab === wc && !['done', 'skip', 'loop'].includes(j.s)) { j.d?.close(); set(j, 'fail', `${p.name}的窗口关掉了，已经发好就点「我发好了」`); } });
  } else { const v = j.view = makeView(j.a); wc = v.webContents; if (j.show) active = v; place(); }
  j.trail = trail(wc);
  const url = () => pageOf(j.a, j.w), load = async () => { try { await wc.loadURL(url()); return true; } catch (e) { return e.code === 'ERR_ABORTED' || !/^ERR_/.test(e.code || ''); } };
  // 登录留不住就停下，不反复让用户扫码
  const loop = async why => { const d = await loginDiag(j.a, j.trail, why); if (gone()) return; j.diag = d; saveFail(failKey(j.a), d); if (p.ext) { edgeOff = true; write('edge', { off: app.getVersion() }); await pushAccounts(); edge.close(); return byHand(j, `${p.name}把专用窗口也退回了登录页，不用再扫码了。`); }
    j.a.expired = true; delete j.a.trust; await pushAccounts(); set(j, 'loop'); };
  const nav = () => { checkDone(j); if (j.s === 'ready' && !j.clicked && !j.out && !gone() && p.loginUrl.test(wc.getURL())) runJob(j, true); };
  let must = false, fixed = false; // 填到一半被退回登录页，页面就停在那里等扫码
  try {
    for (;;) {
      if (!must && !await load()) { if (!gone()) set(j, 'fail', `${p.name}的页面没打开，检查一下网络`); return; }
      const need = must || await needLogin(j.a, wc, stop); must = false; if (stop()) return;
      if (need) {
        // 先问平台：登录其实有效，就再开一次，不让用户白扫
        const real = p.auth ? await check(j.a, wc, j.trail) : 'bad'; if (stop()) return;
        if (real === 'ok' && !fixed) { fixed = true; continue; }
        if (real === 'ok') return await loop('平台说登录有效，发布页还是退回登录页');
        if (j.scanned) return await loop('刚登录好，打开发布页又要登录');
        // 没登录：停下等用户扫码，登录好了接着填。旧的登录记录先清掉，免得和新的打架
        const stale = p.inside && real === 'bad' && await logged({ ...j.a, trust: false }); delete j.a.trust; j.a.expired = true; await pushAccounts();
        if (stale) { await wipe(j.a); await load(); if (stop()) return; }
        set(j, 'login'); const r = await waitLogin(j.a, wc, stop, () => j.force, j.trail); if (r === 'gone' || stop()) return;
        if (r === 'back') return await loop('扫码登录后，平台又退回登录页');
        if (j.force) j.a.trust = true; j.force = false;
        signedIn(j.a, wc); saveFail(failKey(j.a)); j.scanned = true; fixed = false; await pushAccounts(); set(j, 'fill'); continue;
      }
      signedIn(j.a, wc); pushAccounts();
      if (p.hand) { set(j, 'ready'); wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav); return; }
      const d = j.d = new Driver(wc, { buttons: p.button, isLogin: () => p.loginUrl.test(wc.getURL()), onState: s => s === 'clicked' ? submitted(j) : set(j, s) });
      await d.open();
      let note; try { note = await p.fill(d, j.w); } catch (e) { if (!(e instanceof Relogin) || gone()) throw e; d.close(); j.d = null; must = true; continue; }
      if (gone()) return;
      await d.watch(); wc.on('dom-ready', () => d.watch());
      set(j, 'ready', note || p.after?.[j.w.kind] || '');
      wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav); return;
    }
  } catch (e) {
    if (gone() || e instanceof Stop) return;
    j.diag = JSON.stringify({ 平台: p.name, 类型: j.w.kind, 步骤: e.message, 原因: e.cause?.message, 版本: app.getVersion(), 走过的页面: j.trail.slice(-12), ...(await j.d?.look()) }, null, 1);
    if (gone()) return; set(j, 'fail', e.message);
    j.d?.watch(); wc.on('did-navigate', () => checkDone(j)); wc.on('did-navigate-in-page', () => checkDone(j));
  }
}
function checkDone(j) { if (j.clicked && Date.now() - j.clicked < 180000 && P[j.k].doneUrl?.test(j.tab ? j.tab.getURL() : alive(j.view) ? j.view.webContents.getURL() : '')) { set(j, 'done'); setTimeout(() => { if (j.s === 'done') { j.d?.close(); drop(j.view); } }, 8000); } }
async function submitted(j) {
  if (['done', 'skip'].includes(j.s)) return;
  j.clicked = Date.now(); const my = runId;
  for (let i = 0; i < 60 && my === runId && j.s !== 'done'; i++) { checkDone(j); if (await j.d?.toast()) set(j, 'done'); await sleep(1000); }
}
async function startWork(w, targets) {
  closeJobs(); work = w; const my = runId;
  jobs = targets.map(t => ({ id: crypto.randomUUID(), k: t.k, a: accOf(t.acc), w: t.w, s: 'wait', run: 0 })).filter(j => j.a);
  for (const j of jobs) j.w.files = j.w.media.map(id => media.get(id)).filter(p => p && fs.existsSync(p));
  pushJobs();
  if (jobs[0]) jobs[0].show = true;
  // 软件里的先填，会弹出窗口的放最后。一个一个来，不同时开一堆页面抢网速；等用户登录或验证的不挡后面的
  (async () => { for (const j of [...jobs].sort((x, y) => !!P[x.k].ext - !!P[y.k].ext)) { if (my !== runId) return; if (j.s !== 'wait') continue; if (!j.w.files.length) { set(j, 'fail', '原来的图片或视频找不到了'); continue; } const r = runJob(j); await Promise.race([r, (async () => { while (my === runId && ['wait', 'fill'].includes(j.s)) await sleep(300); })()]); } })();
  return jobs.map(pub);
}

/* ---------- 给界面用的接口 ---------- */
const H = {
  async load() {
    const d = read('draft', null);
    if (d?.media) d.media = d.media.map(m => addMedia(m.path)).filter(Boolean);
    return { accounts: await accountList(), history, fails: Object.keys(fails), draft: d, version: app.getVersion(), update: up.state() };
  },
  upCheck: () => up.check(), upRun: () => up.run(),
  saveDraft: (_e, d) => write('draft', d),
  async pick(_e, kind) {
    const r = await dialog.showOpenDialog(win, { properties: kind === 'image' ? ['openFile', 'multiSelections'] : ['openFile'], filters: [{ name: kind === 'image' ? '图片' : '视频', extensions: EXT[kind] }] });
    return r.filePaths.map(addMedia).filter(Boolean);
  },
  addPaths: (_e, ps) => ps.map(String).map(addMedia).filter(Boolean),
  async login(_e, k, id) {
    if (!P[k] || P[k].ext) return; H.loginCancel();
    const old = accounts.find(a => a.id === id), a = old || { id: crypto.randomUUID(), k, name: '' };
    delete a.trust; delete a.host; if (old) await wipe(a);
    const me = login = { a, old: !!old, view: makeView(a) }; active = me.view; place(); me.trail = trail(me.view.webContents);
    me.view.webContents.loadURL(P[k].home).catch(() => {});
    (async () => {
      const wc = me.view.webContents, r = await waitLogin(a, wc, () => login !== me || !alive(me.view), undefined, me.trail); if (login !== me) return;
      if (r === 'in') { signedIn(a, wc); H.loginDone(); }
      if (r === 'back') { me.diag = await loginDiag(a, me.trail, '扫码登录后，平台又退回登录页'); saveFail(failKey(a, me.old), me.diag); if (login === me) send('login', { ok: false, k: a.k }); }
    })();
  },
  async loginDone(e) {
    if (!login) return; if (e && !await logged(login.a)) login.a.trust = true; const { a, old, view } = login; login = null;
    if (!old) { const n = accounts.filter(x => x.k === a.k).length; a.name = n ? `账号 ${n + 1}` : '主号'; accounts.push(a); saveFail(failKey(a, false)); } saveFail(failKey(a));
    delete a.expired; await session.fromPartition(part(a)).cookies.flushStore(); drop(view); send('login', { ok: true, k: a.k, id: a.id }); await pushAccounts();
  },
  async loginCancel() {
    if (!login) return; const { a, old, view, trail: l, diag } = login; login = null; drop(view);
    if (!diag && P[a.k].inside) saveFail(failKey(a, old), await loginDiag(a, l, '关掉登录窗口时还没登录上')); if (!old) session.fromPartition(part(a)).clearStorageData();
  },
  rename: (_e, id, n) => { const a = accounts.find(a => a.id === id); if (a && String(n).trim()) { a.name = String(n).trim().slice(0, 20); return pushAccounts(); } },
  async removeAccount(_e, id) {
    const a = accounts.find(a => a.id === id); if (!a) return false;
    const r = TEST ? { response: 1 } : await dialog.showMessageBox(win, { type: 'question', message: `移除${P[a.k].name}「${a.name}」？`, detail: '会清掉这个账号在本机的登录，平台上的账号不受影响。', buttons: ['取消', '移除'], defaultId: 0, cancelId: 0, noLink: true });
    if (r.response !== 1) return false;
    for (const j of jobs.filter(j => j.a === a)) { set(j, 'skip'); j.d?.close(); drop(j.view); }
    accounts = accounts.filter(x => x !== a); saveFail(failKey(a)); await session.fromPartition(part(a)).clearStorageData(); await pushAccounts(); return true;
  },
  start: (_e, w, targets) => startWork(w, targets),
  show(_e, id) { active = id === 'login' ? login?.view : jobs.find(j => j.id === id)?.view || null; for (const j of jobs) j.show = j.id === id; place(); },
  pane(_e, b) { bounds = { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) }; place(); },
  zoom(_e, z) { zoomBy = z; place(); },
  mark(_e, id, s) { const j = jobs.find(j => j.id === id); if (!j || !['done', 'skip'].includes(s)) return; j.s = s; j.msg = ''; j.d?.close(); drop(j.view); if (j.tab && s === 'skip') edge?.close(); pushJobs(); },
  retry(_e, id) { const j = jobs.find(j => j.id === id); if (!j) return; j.s = 'wait'; j.clicked = 0; j.out = false; for (const x of jobs) x.show = x === j; runJob(j); },
  finish(_e, entry) { if (entry) { history.unshift(entry); history = history.slice(0, 200); write('history', history); } closeJobs(); work = null; return history; },
  force(_e, id) { const j = jobs.find(j => j.id === id); if (j) j.force = true; },
  // 用电脑自己的浏览器打开同一个发布页，剩下的由用户在那边做
  outside(_e, id) { const j = jobs.find(j => j.id === id); if (!j) return; const u = pageOf(j.a, j.w); j.run++; if (P[j.k].ext) { if (j.tab) edge?.close(); j.tab = null; j.manual = true; } j.out = true; j.d?.close(); drop(j.view); j.s = 'ready'; j.msg = ''; pushJobs(); return shell.openExternal(u); },
  async front(_e, id) { const t = jobs.find(j => j.id === id)?.tab; try { await t.front(); return true; } catch { return false; } },
  async edgeForget() {
    const r = TEST ? { response: 1 } : await dialog.showMessageBox(win, { type: 'question', message: '清除视频号专用窗口的登录？', detail: '只清一稿自己的专用窗口，不影响你平时的 Edge 和平台上的账号。下次发视频号要重新扫码。', buttons: ['取消', '清除'], defaultId: 0, cancelId: 0, noLink: true });
    if (r.response !== 1) return; for (const j of jobs.filter(j => j.tab)) set(j, 'skip'); await edge?.close();
    for (let i = 0; i < 5; i++) { try { fs.rmSync(edgeDir(), { recursive: true, force: true }); break; } catch { await sleep(600); } } saveFail('ext-sph'); await pushAccounts();
  },
  async music(_e, id) { const j = jobs.find(j => j.id === id); if (j?.k !== 'dy' || !j.d) return false; return j.d.step('选择音乐', () => j.d.clickText(['选择音乐'], 5000), true); },
  failDiag(_e, key) { if (fails[key]) clipboard.writeText(fails[key]); return !!fails[key]; },
  diag(_e, id) { const j = id === 'login' ? login : jobs.find(j => j.id === id); if (j?.diag) clipboard.writeText(j.diag); return !!j?.diag; },
  copy: (_e, t) => clipboard.writeText(String(t)),
  about: () => shell.openPath(path.join(app.isPackaged ? process.resourcesPath : path.join(__dirname, '..'), 'NOTICE.md'))
};

app.on('session-created', s => s.setSpellCheckerEnabled(false)); // 不为拼写检查去下载词典
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  accounts = read('accounts', []); history = read('history', []); fails = read('login-fails', {}); edgeOff = read('edge', {}).off === app.getVersion();
  protocol.handle('yigao-media', r => serve(media.get(new URL(r.url).pathname.slice(1)), r.headers.get('range')));
  up = require('./update')({ send, test: TEST, busy: () => jobs.some(j => !['done', 'skip'].includes(j.s)),
    async beforeInstall() { closeJobs(); send('flush'); await sleep(400); await Promise.all([keepLogins(), edge?.close()]); kept = true; } });
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 1020, minHeight: 680, show: false, backgroundColor: '#e9f3ff', title: '一稿',
    ...(process.platform === 'win32' ? { titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#14243d', height: 40 } } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false }
  });
  const ui = pathToFileURL(path.join(__dirname, 'ui', 'index.html')).toString();
  const mine = e => e.senderFrame && e.senderFrame.url.split('#')[0] === ui && e.sender === win.webContents;
  for (const [n, f] of Object.entries(H)) ipcMain.handle(n, (e, ...a) => { if (!mine(e)) throw new Error('拒绝'); return f(e, ...a); });
  ipcMain.on('drag', async (e, ids) => {
    if (!mine(e)) return; const files = ids.map(i => media.get(i)).filter(Boolean); if (!files.length) return;
    let icon = nativeImage.createFromPath(files[0]); if (icon.isEmpty()) icon = nativeImage.createFromPath(path.join(__dirname, 'ui', 'drag.png')); e.sender.startDrag({ file: files[0], files, icon: icon.resize({ width: 72 }) });
  });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.once('ready-to-show', () => win.show());
  win.loadURL(ui);
});
app.on('window-all-closed', () => app.quit());
// 有的平台给的登录记录关掉软件就没了，退出前存 30 天，免得每次打开都要重新扫码
async function keepLogins() {
  for (const a of accounts) {
    if (P[a.k].ext) continue;
    const ck = session.fromPartition(part(a)).cookies;
    for (const c of await cookiesOf(a)) if (c.session && c.value) await setBack(ck, c, Date.now() / 1000 + 2592000).catch(() => {});
    await ck.flushStore().catch(() => {});
  }
}
let kept = false;
app.on('before-quit', e => { if (kept || !(accounts.length || edge?.alive())) return; e.preventDefault(); kept = true; Promise.race([Promise.all([keepLogins(), edge?.close()]), sleep(4000)]).finally(() => app.quit()); });
if (TEST) global.__t = { get jobs() { return jobs; }, get login() { return login; }, get accounts() { return accounts; }, get win() { return win; } };
