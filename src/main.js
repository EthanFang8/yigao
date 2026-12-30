'use strict';
const { app, BrowserWindow, WebContentsView, ipcMain, dialog, protocol, session, clipboard, nativeImage, shell, Menu } = require('electron');
const path = require('path'), fs = require('fs'), crypto = require('crypto'), { pathToFileURL } = require('url'), { Readable } = require('stream');
const P = require('./platforms');
const { Driver, Stop, Relogin, Hung, limit, LIMIT, sleep } = require('./driver');
const { Edge, find: findEdge } = require('./edge');
const TEST = !app.isPackaged && process.env.YIGAO_TEST ? require(process.env.YIGAO_TEST) : null;
if (TEST) TEST.patch(P);

// 自己的名字和数据目录，不和任何别的软件共用
app.setName('Yigao');
app.setPath('userData', process.env.YIGAO_DATA && !app.isPackaged ? process.env.YIGAO_DATA : path.join(app.getPath('appData'), 'Yigao'));
if (process.platform === 'win32') app.setAppUserModelId('app.yigao.desktop');
const first = app.requestSingleInstanceLock(); if (!first) app.quit(); // 已经开着一个，这个马上退，也别去碰存档
protocol.registerSchemesAsPrivileged([{ scheme: 'yigao-media', privileges: { standard: true, secure: true, stream: true, corsEnabled: true, supportFetchAPI: true } }]);

/* ---------- 本机存档 ---------- */
const NAMES = { drafts: '草稿', accounts: '账号列表', history: '发过的记录', prefs: '设置' };
const store = require('./store')({
  dir: () => app.getPath('userData'), onChange: l => send('unsaved', l.filter(x => NAMES[x.n])),
  locked: n => !!NAMES[n] && (TEST ? !!TEST.locked?.(n) : dialog.showMessageBoxSync({ type: 'warning', title: '一稿', message: `${NAMES[n]}的文件现在打不开`, detail: '可能正被杀毒、同步或备份软件占着。等几秒再试一次就好。\n先打开软件的话，这一项会暂时用上一次的备份，或者是空的。最新那份不会动，等它松开，一稿会自动换回来，你中间改的也会留着。', buttons: ['再试一次', '先打开软件'], defaultId: 0, cancelId: 1, noLink: true }) === 0),
  // 占着的松开了：先让界面把刚打的字存好，再合到一起，再叫界面换上
  onFree: async () => {
    if (win) await flushUi(); const cur = prefs.cur, l = store.settle(), at = id => drafts.find(d => d.id === id); if (!l.length) return;
    if (l.some(x => NAMES[x.n])) send('swap', { l: l.filter(x => NAMES[x.n]), history, prefs, drafts, draft: openDraft(at(cur) || at(prefs.cur)), busy: store.busy().filter(x => NAMES[x.n]) });
    send('accounts', await accountList()); send('fails', Object.keys(fails));
  },
  now: n => ({ accounts, history, prefs, drafts: { list: drafts }, 'login-fails': fails, edge: modes })[n],
  swap(n, v) {
    // 正在发布、正在登录的手里拿着账号那一行，所以改里面的内容，不换新的
    if (n === 'accounts') accounts = v.map(x => { const o = accounts.find(a => a.id === x.id); if (!o) return x; for (const k of Object.keys(o)) if (!(k in x)) delete o[k]; return Object.assign(o, x); });
    if (n === 'history') history = v; if (n === 'prefs') prefs = v; if (n === 'drafts') drafts = v.list; if (n === 'login-fails') fails = v; if (n === 'edge') modes = tidyModes(v);
  }
});
const { file, read, write } = store;
let accounts = [], history = [], fails = {}, drafts = [], prefs = {}, win, up;
const media = new Map();
// 裁好的图放在自己的临时文件夹里，原图不动，每次开软件时清掉
const cropDir = () => path.join(app.getPath('userData'), 'crops');
/* 草稿箱。旧版只有一份 draft.json，第一次打开新版时搬进来，旧文件不动 */
function loadDrafts() {
  const l = read('drafts', null); if (Array.isArray(l?.list)) return l.list;
  if (fs.existsSync(file('drafts')) || store.broken.some(b => b.n === 'drafts')) return []; // 新草稿箱坏了，别把很久以前那份翻出来
  const d = read('draft', null); if (!d || !(d.title || d.body || d.tags?.length || d.media?.length)) return [];
  let at = Date.now(); try { at = fs.statSync(file('draft')).mtimeMs; } catch {}
  return [{ ...d, id: crypto.randomUUID(), at, r0: 'orig', exs: { dy: d.ex || {} }, ex: undefined }];
}
const saveDrafts = () => write('drafts', { list: drafts });
// 图和视频按路径存，打开时再换成这次运行里的编号
const live = o => { const m = o?.path && addMedia(o.path); return m ? { ...o, ...m } : o?.path ? { ...o, id: '', name: o.name || path.basename(o.path), gone: true } : null; };
const openDraft = d => d && { ...d, media: (d.media || []).map(live).filter(Boolean), cover: live(d.cover) };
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
const isExt = k => !!P[k].ext || !!(P[k].edgeAlso && modes.use[k]);
const cookiesOf = async a => a.ext ? [] : (await session.fromPartition(part(a)).cookies.get({})).filter(c => TEST || [P[a.k].host, P[a.k].host2].some(h => h && (c.domain || '').replace(/^\./, '').endsWith(h)));
const logged = async a => !!a.trust || P[a.k].loggedIn(await cookiesOf(a));
// 在专用 Edge 窗口里发的账号。win 是窗口的名字，一个窗口一份自己的登录：每个号只用自己的窗口，不能共用，不然会发错号
// 这个网址是不是这个平台自己的
const onSite = (u, k) => { try { const h = new URL(u); return (h.protocol === 'https:' || !!TEST) && [P[k].host, P[k].host2].some(d => d && (h.hostname === d || h.hostname.endsWith('.' + d))); } catch { return false; } };
const inEdge = (a, win = a.win || `${a.k}-${a.id}`) => ({ id: a.id, k: a.k, name: a.name, ext: true, ok: true, win, edge: edgeOk(a.k), more: !!P[a.k].edgeAlso && edgeOk(a.k), has: fs.existsSync(edgeDir(win)) });
// 在电脑浏览器里发的平台不用在软件里登录，给界面一个现成的「账号」
const extAcc = k => inEdge({ id: 'ext-' + k, k, name: '电脑浏览器' }, k);
// B站这类先在软件里登录的，换到专用窗口后，账号还是原来那几个。一个都没有时才用现成的
const extAccs = k => { const l = accounts.filter(a => a.k === k && P[k].edgeAlso).map(a => inEdge(a)); return l.length ? l : [extAcc(k)]; };
// 专用 Edge 窗口。这个版本里平台退回过一次，就一直用手动做法，不再让用户扫码；装了新版再给一次机会
// off：哪个平台连专用窗口也不认；use：哪个平台不认软件里的窗口，要用专用窗口
// who：哪个专用窗口里登录的是哪个号，只记平台给的用户编号，用来认重复，不是登录信息
let edges = {}, modes = { off: {}, use: {}, own: {}, del: [], who: {} };
const saveModes = () => write('edge', modes);
const tidyModes = m => ({ off: typeof m.off === 'string' ? { sph: m.off } : m.off || {}, use: m.use || {}, own: m.own || {}, del: m.del || [], who: m.who || {} });
const loadModes = () => tidyModes(read('edge', {}));
const edgeDir = win => path.join(app.getPath('userData'), win === 'sph' ? 'edge-window' : 'edge-window-' + win);
const edgeExe = () => findEdge(app.isPackaged ? '' : process.env.YIGAO_EDGE);
const edgeOk = k => modes.off[k] !== app.getVersion() && !!edgeExe();
const closeEdges = () => Promise.all(Object.values(edges).map(e => e.close()));
const extAll = () => Object.keys(P).filter(isExt).flatMap(extAccs);
// 现成的那个「账号」有了真的一行，它的稳妥模式和记录跟着过去
function inherit(old, l) {
  if (prefs.safe?.[old] && l.length) { prefs.safe = { ...prefs.safe, ...Object.fromEntries(l.map(a => [a.id, true])) }; write('prefs', prefs); }
  if (l.length === 1) { let n = 0; for (const h of history) for (const r of h.r || []) if (r.acc === old) { r.acc = l[0].id; n++; } if (n) write('history', history); }
}
const accOf = id => extAll().find(a => a.id === id) || accounts.find(a => a.id === id);
/* 认出同一个号。看平台登录记录里写着是谁的那一项；没有、长得不像、有两个不一样的，都算不知道，不拦。 */
const whoIn = (k, cs) => { const w = P[k].who, l = w ? new Set(cs.filter(c => w[0].test(c.name)).map(c => w[1].exec(c.value)?.[1]).filter(Boolean)) : []; return l.size === 1 ? [...l][0] : ''; };
// 专用窗口里的，要趁窗口开着时问它，问到了记下来
const whoTab = async (k, wc) => { try { return whoIn(k, (await limit(wc.cmd('Network.getCookies', { urls: [P[k].home] }), 5000)).cookies); } catch { return ''; } };
const setWho = (win, who) => { if ((modes.who[win] || '') === who) return; if (who) modes.who[win] = who; else delete modes.who[win]; saveModes(); };
const whoOf = async a => isExt(a.k) ? modes.who[inEdge(a).win] || '' : whoIn(a.k, await cookiesOf(a));
// 别的哪一行已经是这个号了
async function twinOf(a, who) { if (who) for (const x of isExt(a.k) ? extAccs(a.k) : accounts.filter(x => x.k === a.k)) if (x.id !== a.id && await whoOf(x) === who) return x; }
/* 0.2.3 以前，一个平台的几个号共用一个专用窗口。只有一个号的，那个窗口就是它的，接着用，不用再扫码；
   有几个号的，分不清里面登录的是谁，不猜，各自在自己的窗口里扫一次。每个平台只看一次。 */
function splitEdges() {
  for (const k of Object.keys(P).filter(k => P[k].edgeAlso && modes.use[k] && !modes.own[k])) {
    const l = accounts.filter(a => a.k === k), old = 'ext-' + k; modes.own[k] = true;
    if (l.length === 1 && fs.existsSync(edgeDir(k)) && !fs.existsSync(edgeDir(`${k}-${l[0].id}`))) l[0].win = k;
    inherit(old, l); write('accounts', accounts); saveModes();
  }
}
// 平台不认软件里的窗口：以后这个平台都在专用窗口里发
const useEdge = k => { modes.use[k] = true; modes.own[k] = true; saveModes(); };
// 稳妥模式：这个账号的页面里什么脚本都不跑，也不开专用 Edge 窗口，图和字由用户自己放
const safe = a => !!prefs.safe?.[a.id];
async function accountList() { const out = extAll().map(a => ({ ...a, safe: safe(a) })); for (const a of accounts) if (!isExt(a.k)) out.push({ ...a, safe: safe(a), err: !!fails[a.id], ok: a.expired ? false : await logged(a) });
  const seen = {}; for (const a of out) { const w = await whoOf(a); if (w) a.same = seen[a.k + w] ||= a.id; if (a.same === a.id) delete a.same; } return out; } // same：和前面哪一行是同一个号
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
// 没在看的页面移到窗口左上角外面，继续加载和上传。要留一个像素在窗口里：整个移出去，页面会以为自己宽度是 0，里面的东西都摊不开
// （这个像素正好在圆角外面，看不见）
const alive = v => !!v && !!v.webContents && !v.webContents.isDestroyed();
function park(v) { v.setBounds({ x: 1 - 1240, y: 1 - 900, width: 1240, height: 900 }); v.webContents.setZoomFactor(1); }
function place() {
  for (const v of [...jobs.map(j => j.view), login?.view]) {
    if (!alive(v)) continue;
    if (v === active && bounds.width > 50 && bounds.height > 50) { win.contentView.addChildView(v); v.setBounds(bounds); v.webContents.setZoomFactor(Math.max(.5, Math.min(1.2, bounds.width / 1240 * zoomBy))); }
    else park(v);
  }
}
function drop(v) { if (!v) return; try { win.contentView.removeChildView(v); } catch {} if (alive(v)) v.webContents.close({ waitForBeforeUnload: false }); if (active === v) active = null; }

/* ---------- 发布 ---------- */
const called = a => a.id.startsWith('ext-') ? '一直在用的' : `「${a.name}」`;
const pub = j => ({ id: j.id, k: j.k, a: j.a.name, acc: j.a.id, s: j.s, msg: j.msg || '', now: j.s === 'fill' && j.d ? j.now || '' : '', out: !!j.out, man: !!j.manual, edge: !!j.tab, hop: !!j.hop, diag: !!j.diag, hand: !!P[j.k].hand || !!j.safe, safe: !!j.safe });
const pushJobs = () => send('jobs', jobs.map(pub));
const set = (j, s, msg = '') => { if (['done', 'skip'].includes(j.s) && s !== 'fill') return; j.s = s; j.msg = msg; pushJobs(); };
function closeJobs() { runId++; for (const j of jobs) { if (j.s === 'login' && j.trail) loginDiag(j.a, j.trail, '收工时还没登录上').then(d => saveFail(failKey(j.a), d)); j.d?.close(); drop(j.view); if (j.tab && j.s !== 'done') edges[j.a.win]?.close(); } jobs = []; }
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
const T = TEST ? 150 : 1000, MAX = TEST?.limit || LIMIT; // MAX：打开网页、等页面回答，最多等多久
/* 视频号：直接问平台登录还有没有效。在它自己的页面里问，带的就是这个窗口真实的登录。
   ok 有效；bad 平台明确说无效；unknown 没问到（断网、没见过的错误码），不能当成过期。 */
async function probe(a, wc, log = []) {
  const p = P[a.k], u = wc.getURL(); if (!p.auth || a.quiet || !(p.inside.test(u) || p.loginUrl.test(u))) return 'unknown';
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
// B站没登录也可能停在后台网址，所以还要看有没有登录记录。专用 Edge 窗口里看不到记录，只看网址
const proven = async a => !P[a.k].edgeAlso || !!a.ext || P[a.k].loggedIn(await cookiesOf(a));
/* 等登录有结果。in：真的登录好了；back：登录好了又被平台退回登录页；gone：不用等了。
   视频号、小红书看有没有稳稳停在后台页面里，视频号还要问过平台；别的平台看登录记录。 */
async function waitLogin(a, wc, stop, forced = () => false, log = [], fresh = false) { // fresh：全新的专用窗口，看不到登录记录，要先到过登录页再进后台才算
  const p = P[a.k]; let ok = 0, phase = 0, out = 0, idle = 0, again = 0, asked = p.auth ? await sid(a) : ''; // 1 到过登录页，2 之后进过后台，3 又被退回登录页
  const see = () => { const u = wc.getURL(); if (p.loginUrl.test(u)) phase = phase >= 2 ? 3 : 1; else if (phase && p.inside?.test(u)) phase = 2; };
  const home = async () => { again++; ok = out = idle = 0; phase = 1; await limit(wc.loadURL(P[a.k].home), MAX).catch(() => {}); };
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
      const good = !atLogin && (p.inside ? p.inside.test(u) && !wc.isLoadingMainFrame() && (!fresh || phase === 2) && await proven(a) : await logged(a));
      ok = good ? ok + 1 : 0; if (ok < (p.inside ? 4 : 3)) continue;
      if (!p.auth || await check(a, wc, log) !== 'bad') return 'in';
      if (ok >= 8 && phase === 2) return 'back'; // 没到过登录页的，多半是页面还没来得及跳，接着等
    }
  } finally { if (!wc.isDestroyed()) { wc.off('did-navigate', see); wc.off('did-navigate-in-page', see); } }
}
// 发布页打开后是不是要登录。有的平台过几秒才退回登录页，多看一会儿
async function needLogin(a, wc, stop) {
  const p = P[a.k]; if (!p.inside) { await sleep(TEST ? 300 : 2500); return p.loginUrl.test(wc.getURL()) || !await logged(a); }
  for (let i = 0, ok = 0, out = 0; i < 20; i++) { await sleep(T); if (stop()) return false; const u = wc.getURL(); out = p.loginUrl.test(u) ? out + 1 : 0; ok = p.inside.test(u) && !wc.isLoadingMainFrame() ? ok + 1 : 0; if (out >= 2) return true; if (ok >= 4) return !await proven(a); }
  return p.loginUrl.test(wc.getURL());
}
const pageOf = (a, w) => { const p = P[a.k]; if (p.open) return p.open(w); const u = new URL(p.url[w.kind]); if (a.host && p.twin?.test(a.host)) u.host = a.host; return u.toString(); };
function signedIn(a, wc) { delete a.expired; if (P[a.k].inside) a.trust = true; try { const h = new URL(wc.getURL()).host; if (P[a.k].twin?.test(h)) a.host = h; } catch {} }
const wipe = a => session.fromPartition(part(a)).clearStorageData({ storages: ['cookies'] }).catch(() => {});

// 用用户平时的浏览器，自己放文字和图
function byHand(j, why = '') { j.d?.close(); j.d = null; j.tab = null; j.manual = true; j.out = false; if (j.s === 'skip') return; set(j, 'ready', why); }
const diagOf = async (j, o) => { const l = await j.d?.look() || {}; if (l.地址) l.地址 = clean(l.地址); return JSON.stringify({ 平台: P[j.k].name, 类型: j.w.kind, ...o, 版本: app.getVersion(), 走过的页面: j.trail.slice(-12), ...l }, null, 1); };
async function runJob(j, again) {
  const p = P[j.k], my = runId, mine = ++j.run, gone = () => my !== runId || mine !== j.run || (j.tab ? j.tab.isDestroyed() : !alive(j.view)), stop = () => gone() || ['skip', 'done'].includes(j.s) || j.out;
  j.d?.close(); drop(j.view); j.d = null; j.out = false; j.force = false; if (!again) j.scanned = false; j.who = ''; j.tab = null; j.manual = false; j.diag = ''; j.hung = false;
  // 少一张也不发：悄悄跳过的话，发出去的就不是用户排好的那几张
  const all = j.w.media.map(id => media.get(id)); j.w.files = all.filter(f => f && fs.existsSync(f)); const lost = all.length - j.w.files.length;
  if (lost || !all.length) return set(j, 'fail', j.w.files.length ? `有 ${lost} 张图片找不到了，放回原来的位置` : '原来的图片或视频找不到了');
  const ext = isExt(j.k); if (ext && !j.a.ext) j.a = inEdge(j.a); // 排队时还在软件里，轮到它时已经换到专用窗口了
  const win = j.a.win, edge = () => edges[win];
  j.safe = safe(j.a); if (ext && (j.safe || !edgeOk(j.k))) return byHand(j);
  set(j, 'fill'); let wc;
  if (ext) {
    j.view = null; keepEdge(win); edges[win] ||= new Edge(edgeExe(), edgeDir(win));
    try { wc = await edge().open(); } catch { edge().close(); if (my === runId && mine === j.run) byHand(j, '专用的 Edge 窗口没打开。'); return; }
    if (my !== runId || mine !== j.run || j.s === 'skip') return; j.tab = wc; pushJobs();
    wc.once('destroyed', () => { if (my === runId && mine === j.run && j.tab === wc && !j.hung && !['done', 'skip', 'loop'].includes(j.s)) { j.d?.close(); set(j, 'fail', `${p.name}的窗口关掉了，已经发好就点「我发好了」`); } });
  } else { const v = j.view = makeView(j.a); wc = v.webContents; if (j.show) active = v; place();
    wc.on('render-process-gone', () => { if (gone() || ['done', 'skip'].includes(j.s)) return; j.d?.close(); set(j, 'fail', `${p.name}的页面自己崩掉了`); j.run++; }); } // run++：这一轮到此为止，等登录的也停下，别把提示盖掉
  j.trail = trail(wc);
  const url = () => pageOf(j.a, j.w), load = async () => {
    let went = false; const on = () => { went = true; }; wc.on('did-navigate', on);
    try { await limit(wc.loadURL(url()), MAX); return true; }
    catch (e) { if (e instanceof Hung) { j.hung = !went; return went; } return e.code === 'ERR_ABORTED' || !/^ERR_/.test(e.code || ''); } // 页面出来了，只是有小东西一直没载完，照样往下填
    finally { if (!wc.isDestroyed()) wc.off('did-navigate', on); }
  };
  // 登录留不住就停下，不反复让用户扫码
  const loop = async why => { const d = await loginDiag(j.a, j.trail, why); if (gone()) return; j.diag = d; saveFail(failKey(j.a), d); if (ext) { modes.off[j.k] = app.getVersion(); saveModes(); await pushAccounts(); edge().close(); return byHand(j, `${p.name}把专用窗口也退回了登录页，不用再扫码了。`); }
    // 软件里的窗口留不住登录：直接换成专用 Edge 窗口，在那边扫最后一次
    if (p.edgeAlso && edgeOk(j.k)) {
      useEdge(j.k); j.hop = true; await pushAccounts(); const r = runJob(j);
      for (const x of jobs) if (x !== j && x.k === j.k && !x.a.ext && x.s === 'login' && !x.out) { x.hop = true; runJob(x); } // 同平台别的号正等着扫码的，也直接换过去，不让它白扫
      return r;
    }
    j.a.expired = true; delete j.a.trust; await pushAccounts(); set(j, 'loop'); };
  const nav = () => { checkDone(j); if (j.s === 'ready' && !j.clicked && !j.out && !gone() && p.loginUrl.test(wc.getURL())) runJob(j, true); };
  let must = false, fixed = false; // 填到一半被退回登录页，页面就停在那里等扫码
  try {
    for (;;) {
      if (!must && !await load()) { if (gone()) return; set(j, 'fail', j.hung ? `${p.name}的页面等了很久还没打开，看看网络` : `${p.name}的页面没打开，检查一下网络`); if (j.hung && ext) edge().close(); return; } // 卡死的专用窗口关掉，再试时开新的
      const need = must || await needLogin(j.a, wc, stop); must = false; if (stop()) return;
      if (need) {
        // 先问平台：登录其实有效，就再开一次，不让用户白扫
        const real = p.auth && !j.safe ? await check(j.a, wc, j.trail) : 'bad'; if (stop()) return;
        if (real === 'ok' && !fixed) { fixed = true; continue; }
        if (real === 'ok') return await loop('平台说登录有效，发布页还是退回登录页');
        if (j.scanned) return await loop('刚登录好，打开发布页又要登录');
        // 没登录：停下等用户扫码，登录好了接着填。旧的登录记录先清掉，免得和新的打架
        const stale = p.inside && real === 'bad' && await logged({ ...j.a, trust: false }); delete j.a.trust; j.a.expired = true; await pushAccounts();
        if (stale) { await wipe(j.a); await load(); if (stop()) return; }
        set(j, 'login'); const r = await waitLogin(j.safe ? { ...j.a, quiet: true } : j.a, wc, stop, () => j.force, j.trail); if (r === 'gone' || stop()) return;
        if (r === 'back') return await loop('扫码登录后，平台又退回登录页');
        if (j.force) j.a.trust = true; j.force = false;
        signedIn(j.a, wc); saveFail(failKey(j.a)); j.scanned = true; fixed = false; await pushAccounts(); set(j, 'fill'); continue;
      }
      signedIn(j.a, wc); pushAccounts();
      // 同一个号不发两遍：刚扫码的认错了人就退出来重扫；以前就加重了的两行，只发前面那一份
      const who = ext ? await whoTab(j.k, wc) : await whoOf(j.a), wrong = j.scanned && await twinOf(j.a, who); if (stop()) return;
      const dup = !wrong && who && jobs.find(x => x !== j && x.k === j.k && x.who === who && x.s !== 'skip');
      if (wrong) {
        j.run++; if (ext) await rmEdge(win); else { drop(j.view); await wipe(j.a); delete j.a.trust; j.a.expired = true; } await pushAccounts(); // run++：这一轮到此为止
        if (my === runId && j.s === 'fill') set(j, 'fail', `刚才扫的是${called(wrong)}那个号，这一份是「${j.a.name}」的，没有填，免得发重复。换对的号再扫`); return;
      }
      if (ext) setWho(win, who);
      if (dup) { j.run++; if (ext) edge()?.close(); else drop(j.view); set(j, 'skip', `和${called(dup.a)}是同一个号，这一份没有填，免得发两遍。到账号页移除一行就好。`); return pushAccounts(); }
      j.who = who;
      if (p.hand || j.safe) { set(j, 'ready'); wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav); return; }
      const d = j.d = new Driver(wc, { ms: MAX, done: p.doneText, here: () => onSite(wc.getURL(), j.k), buttons: p.button, isLogin: () => p.loginUrl.test(wc.getURL()), onStep: n => { j.now = n; if (j.s === 'fill') pushJobs(); }, onState: (s, had) => s === 'clicked' ? submitted(j, had) : set(j, s) });
      await d.open();
      let note; try { note = await p.fill(d, j.w); } catch (e) { if (!(e instanceof Relogin) || gone()) throw e; d.close(); j.d = null; must = true; continue; }
      if (gone()) return;
      // 有没填上的，也留一份信息给用户复制，方便改
      if (d.miss.length && /没填上/.test(note || '')) { j.diag = await diagOf(j, { 没填上: d.miss }); if (gone()) return; }
      await d.watch(); wc.on('dom-ready', () => d.watch());
      set(j, 'ready', note || p.after?.[j.w.kind] || '');
      wc.on('did-navigate', nav); wc.on('did-navigate-in-page', nav); return;
    }
  } catch (e) {
    if (gone() || e instanceof Stop) return;
    const hung = j.hung = e instanceof Hung; // 卡死的页面问不出东西，别再等一轮
    j.diag = hung ? JSON.stringify({ 平台: p.name, 类型: j.w.kind, 步骤: j.d?.stepName, 原因: e.message, 版本: app.getVersion(), 走过的页面: j.trail.slice(-12) }, null, 1) : await diagOf(j, { 步骤: e.message, 原因: e.cause?.message });
    if (gone()) return; set(j, 'fail', hung ? `${p.name}的页面太久没有反应` : e.message);
    if (hung && ext) return edge().close();
    if (!hung) j.d?.watch(); wc.on('did-navigate', () => checkDone(j)); wc.on('did-navigate-in-page', () => checkDone(j));
  }
}
function checkDone(j) { if (j.clicked && Date.now() - j.clicked < 180000 && P[j.k].doneUrl?.test(j.tab ? j.tab.getURL() : alive(j.view) ? j.view.webContents.getURL() : '')) { set(j, 'done'); setTimeout(() => { if (j.s === 'done') { j.d?.close(); drop(j.view); } }, 8000); } }
async function submitted(j, had = 0) {
  if (['done', 'skip'].includes(j.s)) return;
  j.clicked = Date.now(); const my = runId;
  let old = had; // 点之前页面上就有的「发布成功」（比如消息列表里的）不算，要比那时候多出来才算
  for (let i = 0; i < 60 && my === runId && j.s !== 'done'; i++) { checkDone(j); const n = await j.d?.toast() || 0; if (n > old) set(j, 'done'); old = Math.min(old, n); await sleep(1000); }
}
async function startWork(w, targets) {
  closeJobs(); work = w; const my = runId;
  jobs = targets.map(t => ({ id: t.id || crypto.randomUUID(), k: t.k, a: accOf(t.acc), w: t.w, s: 'wait', run: 0 })).filter(j => j.a);
  for (const j of jobs) { const c = media.get(j.w.cover); j.w.cover = c && fs.existsSync(c) ? c : ''; }
  pushJobs();
  if (jobs[0]) jobs[0].show = true;
  // 用户排过顺序就照他的来；没排过，软件里的先填，会弹出窗口的放最后。
  // 一个一个来，不同时开一堆页面抢网速；等用户登录、验证的不挡后面的，一个平台填了一分半还没好也先往下走
  (async () => { for (const j of w.ordered ? [...jobs] : [...jobs].sort((x, y) => isExt(x.k) - isExt(y.k))) { if (my !== runId) return; if (j.s !== 'wait') continue; const r = runJob(j); await Promise.race([r, (async () => { const end = Date.now() + (TEST?.slow || 90000); while (my === runId && ['wait', 'fill'].includes(j.s) && Date.now() < end) await sleep(300); })()]); } })();
  return jobs.map(pub);
}

/* ---------- 给界面用的接口 ---------- */
const addAcc = a => { const l = accounts.filter(x => x.k === a.k); let n = l.length + 1; while (l.some(x => x.name === `账号 ${n}`)) n++; a.name = l.length ? `账号 ${n}` : '主号'; accounts.push(a); }; // 移除过账号再加，也不会重名
// 清掉一个专用窗口的登录。文件被占着删不掉的记下来，下次打开软件再删；中间又用了这个窗口就不删了
const keepEdge = win => { if (modes.del.includes(win)) { modes.del = modes.del.filter(x => x !== win); saveModes(); } };
const rmEdge = async win => { await edges[win]?.close(); keepEdge(win); setWho(win, ''); for (let i = 0; i < 5; i++) { try { fs.rmSync(edgeDir(win), { recursive: true, force: true }); return; } catch { await sleep(600); } } modes.del.push(win); saveModes(); };
// 关软件、更新前，让界面把刚写的都存好，存完会回一声。界面没反应就不死等
let saved = () => {};
const flushUi = () => new Promise(r => { saved = r; send('flush'); setTimeout(r, 2000); });
const H = {
  async load() {
    return { accounts: await accountList(), history, fails: Object.keys(fails), drafts, draft: openDraft(drafts.find(d => d.id === prefs.cur)), prefs, version: app.getVersion(), update: up.state(), unsaved: store.state().filter(x => NAMES[x.n]), busy: store.busy().filter(x => NAMES[x.n]), broken: store.broken.filter(b => NAMES[b.n]).map(({ n, how }) => ({ n, how })) };
  },
  upCheck: () => up.check(), upRun: () => up.run(),
  saveAgain: () => store.flush(), flushed: () => saved(),
  // 打开放着坏文件的文件夹，好让用户把它发给开发者
  showBroken() { const b = store.broken.find(b => NAMES[b.n] && fs.existsSync(b.file)); if (b) shell.showItemInFolder(b.file); else shell.openPath(app.getPath('userData')); },
  // 被占着的最新那份在哪
  showLatest() { const b = store.busy().find(b => NAMES[b.n]); if (b) shell.showItemInFolder(file(b.n)); },
  // 草稿：每份单独存。内容空的不留
  saveDraft(_e, d, cur) {
    if (cur !== undefined && prefs.cur !== cur) { prefs.cur = cur; write('prefs', prefs); }
    if (!d?.id) return; const i = drafts.findIndex(x => x.id === d.id); if (i < 0) drafts.unshift(d); else drafts[i] = d; saveDrafts();
  },
  openDraft: (_e, id) => openDraft(drafts.find(d => d.id === id)),
  delDraft(_e, id) { const d = drafts.find(x => x.id === id); drafts = drafts.filter(x => x !== d); saveDrafts(); return d; },
  live: (_e, l) => l.map(live).filter(Boolean),
  savePrefs(_e, p) { prefs = { ...prefs, ...p }; write('prefs', prefs); },
  // 裁好的图存成临时文件，再交给平台页面
  putCrop(_e, name, bytes) { const d = path.join(cropDir(), crypto.randomUUID()); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, path.basename(String(name)).replace(/[<>:"|?*\\/]/g, '_')); fs.writeFileSync(f, Buffer.from(bytes)); return addMedia(f); },
  async pick(_e, kind) {
    const r = await dialog.showOpenDialog(win, { properties: kind === 'image' ? ['openFile', 'multiSelections'] : ['openFile'], filters: [{ name: kind === 'image' ? '图片' : '视频', extensions: EXT[kind] }] });
    return r.filePaths.map(addMedia).filter(Boolean);
  },
  addPaths: (_e, ps) => ps.map(String).map(addMedia).filter(Boolean),
  async login(_e, k, id) {
    if (!P[k]) return; if (isExt(k)) return id ? undefined : H.edgeLogin(k); H.loginCancel();
    const old = accounts.find(a => a.id === id), a = old || { id: crypto.randomUUID(), k, name: '' };
    delete a.trust; delete a.host; if (old) await wipe(a);
    const me = login = { a, old: !!old, view: makeView(a) }; active = me.view; place(); me.trail = trail(me.view.webContents);
    // 登录页打不开（断网、要代理）或者崩了：说清楚，让他再试，不留一块白的
    let went = false; const lost = why => { if (login !== me || me.lost) return; me.lost = true; send('login', { ok: false, lost: why, k, id: me.old ? a.id : '' }); };
    me.view.webContents.on('did-navigate', () => { went = true; }); me.view.webContents.on('render-process-gone', () => lost('crash'));
    limit(me.view.webContents.loadURL(P[k].home), MAX).catch(e => { if (!went && (e instanceof Hung || /^ERR_/.test(e.code || '') && e.code !== 'ERR_ABORTED')) lost('net'); });
    (async () => {
      const wc = me.view.webContents, r = await waitLogin(a, wc, () => login !== me || me.lost || !alive(me.view), undefined, me.trail); if (login !== me || me.lost) return;
      if (r === 'in') { signedIn(a, wc); H.loginDone(); }
      if (r === 'back') { me.diag = await loginDiag(a, me.trail, '扫码登录后，平台又退回登录页'); saveFail(failKey(a, me.old), me.diag); if (login !== me) return;
        if (P[k].edgeAlso && edgeOk(k)) {
          const same = !me.old && await twinOf(a, await whoOf(a)); if (login !== me) return; useEdge(k); // 先认人，再换过去
          if (!me.old) { if (!same) addAcc(a); saveFail(failKey(a, false)); } // 新号也留着，它在自己的窗口里登录，不会和别的号混在一起
          await H.loginCancel(); if (same) { await pushAccounts(); return send('login', { ok: false, same: same.id, k }); } send('login', { ok: false, hop: true, k }); return pushAccounts(); }
        send('login', { ok: false, k: a.k }); }
    })();
  },
  // 平台换到专用窗口以后加新号：给它开一个自己的窗口，在里面扫码。没加成就整个清掉，不留半个号
  async edgeLogin(k) {
    if (!P[k].edgeAlso || !edgeOk(k)) return; H.loginCancel();
    const a = { id: crypto.randomUUID(), k, name: '' }, x = inEdge(a), win = x.win, me = login = { a, old: false, win, trail: [] };
    modes.del.push(win); saveModes(); // 先记着要删，加成了再划掉。中途关软件或断电，下次打开也会清
    const edge = me.edge = edges[win] = new Edge(edgeExe(), edgeDir(win)), off = () => login !== me || me.lost;
    const lost = why => { if (off()) return; me.lost = true; edge.close(); send('login', { ok: false, lost: why, k, id: '' }); };
    (async () => {
      let wc; try { wc = await edge.open(); } catch { return lost('edge'); } if (off()) return edge.close();
      me.tab = wc; me.trail = trail(wc); let went = false, seen = false;
      const see = () => { went = true; if (P[k].loginUrl.test(wc.getURL())) seen = true; }; wc.on('did-navigate', see); wc.on('did-navigate-in-page', see);
      wc.on('did-navigate', () => { if (P[k].inside.test(wc.getURL())) whoTab(k, wc).then(w => { me.who = w || me.who; }); }); // 窗口可能马上被关掉，先问好是谁
      // 登录好了、已经进了后台，用户自己把窗口关掉，也算加上
      wc.once('destroyed', () => { if (off()) return; if (seen && P[k].inside.test(wc.getURL())) H.loginDone(); else lost('closed'); });
      limit(wc.loadURL(P[k].home), MAX).catch(e => { if (!went && (e instanceof Hung || /^ERR_/.test(e.code || '') && e.code !== 'ERR_ABORTED')) lost('net'); });
      const r = await waitLogin(x, wc, () => off() || wc.isDestroyed(), undefined, me.trail, true); if (off()) return;
      if (r === 'in') return H.loginDone();
      if (r === 'back') { me.diag = await loginDiag(x, me.trail, '在专用窗口里加号，扫码登录后平台又退回登录页'); saveFail(failKey(a, false), me.diag); if (off()) return; edge.close(); me.lost = true; send('login', { ok: false, k }); }
    })();
  },
  async loginDone(e) {
    if (!login) return;
    if (login.win) { // 专用窗口里的新号
      if (!login.tab || login.lost) return; const me = login, { a, win, edge } = me, k = a.k, old = 'ext-' + k; login = null;
      const who = await whoTab(k, me.tab) || me.who || '', same = await twinOf(a, who);
      if (same) { await rmEdge(win); saveFail(failKey(a, false)); return send('login', { ok: false, same: same.id, k }); }
      // 一直用的是现成的那个（窗口里登录过，或者开了稳妥模式）：先给它一行，不然加了新号它就没了
      if (!accounts.some(x => x.k === k) && (fs.existsSync(edgeDir(k)) || prefs.safe?.[old])) {
        const was = { id: crypto.randomUUID(), k, name: '', trust: true, win: k }; addAcc(was); inherit(old, [was]); saveFail(old);
        for (const j of jobs) if (j.a.id === old) j.a = inEdge(was); pushJobs();
      }
      a.trust = true; addAcc(a); write('accounts', accounts); keepEdge(win); setWho(win, who); saveFail(failKey(a, false));
      await edge.close(); send('login', { ok: true, k, id: a.id, history }); return pushAccounts(); // 正常关掉，登录才会存好
    } if (e && !await logged(login.a)) login.a.trust = true; const { a, old, view } = login; login = null;
    const same = await twinOf(a, await whoOf(a));
    if (same) { // 扫的是已经有的号：不加第二行；重新登录时扫错的，退出来，等他换对的号
      drop(view); if (old) { await wipe(a); delete a.trust; a.expired = true; } else await session.fromPartition(part(a)).clearStorageData();
      saveFail(failKey(a, old)); await pushAccounts(); return send('login', { ok: false, same: same.id, k: a.k, id: old ? a.id : '' });
    }
    if (!old) { addAcc(a); saveFail(failKey(a, false)); } saveFail(failKey(a));
    delete a.expired; await session.fromPartition(part(a)).cookies.flushStore(); drop(view); send('login', { ok: true, k: a.k, id: a.id }); await pushAccounts();
  },
  async loginCancel() {
    if (!login) return; const { a, old, view, trail: l, diag, win } = login; login = null; drop(view);
    if (win) { if (!diag && l.length) saveFail(failKey(a, old), await loginDiag({ ...a, ext: true }, l, '关掉登录窗口时还没登录上')); return rmEdge(win); }
    if (!diag && P[a.k].inside) saveFail(failKey(a, old), await loginDiag(a, l, '关掉登录窗口时还没登录上')); if (!old) session.fromPartition(part(a)).clearStorageData();
  },
  async setSafe(_e, id, on) { prefs.safe = { ...prefs.safe, [id]: !!on }; write('prefs', prefs); send('accounts', await accountList()); },
  rename: (_e, id, n) => { const a = accounts.find(a => a.id === id); if (a && String(n).trim()) { a.name = String(n).trim().slice(0, 20); return pushAccounts(); } },
  async removeAccount(_e, id) {
    const a = accounts.find(a => a.id === id); if (!a) return false;
    const r = TEST ? { response: 1 } : await dialog.showMessageBox(win, { type: 'question', message: `移除${P[a.k].name}「${a.name}」？`, detail: '会清掉这个账号在本机的登录，平台上的账号不受影响。', buttons: ['取消', '移除'], defaultId: 0, cancelId: 0, noLink: true });
    if (r.response !== 1) return false;
    for (const j of jobs.filter(j => j.a.id === id)) { set(j, 'skip'); j.d?.close(); drop(j.view); }
    const same = await twinOf(a, await whoOf(a)); if (same) { let n = 0; for (const h of history) for (const r of h.r || []) if (r.acc === id) { r.acc = same.id; n++; } if (n) write('history', history); } // 两行是同一个号：发过的记录跟着留下的那一行，不然补发会再发一遍
    accounts = accounts.filter(x => x !== a); saveFail(failKey(a)); await session.fromPartition(part(a)).clearStorageData(); if (P[a.k].edgeAlso) await rmEdge(inEdge(a).win); await pushAccounts(); return history;
  },
  start: (_e, w, targets) => startWork(w, targets),
  show(_e, id) { active = id === 'login' ? login?.view : jobs.find(j => j.id === id)?.view || null; for (const j of jobs) j.show = j.id === id; place(); },
  pane(_e, b) { bounds = { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) }; place(); },
  zoom(_e, z) { zoomBy = z; place(); },
  mark(_e, id, s) { const j = jobs.find(j => j.id === id); if (!j || !['done', 'skip'].includes(s)) return; j.s = s; j.msg = ''; j.d?.close(); drop(j.view); if (j.tab && s === 'skip') edges[j.a.win]?.close(); pushJobs(); },
  retry(_e, id) { const j = jobs.find(j => j.id === id); if (!j) return; j.s = 'wait'; j.clicked = 0; j.out = false; for (const x of jobs) x.show = x === j; runJob(j); },
  // 「发过的」：哪个平台一发出去就记，不等收工。rid 是这一轮的编号，同一轮只有一条，后面只更新
  log(_e, entry) { const i = history.findIndex(x => x.rid && x.rid === entry.rid); if (i < 0) history.unshift(entry); else history[i] = entry; history = history.slice(0, 200); write('history', history); return history; },
  finish(_e, entry) { if (entry) H.log(_e, entry); closeJobs(); work = null; return history; },
  force(_e, id) { const j = jobs.find(j => j.id === id); if (j) j.force = true; },
  // 用电脑自己的浏览器打开同一个发布页，剩下的由用户在那边做
  outside(_e, id) { const j = jobs.find(j => j.id === id); if (!j) return; const u = pageOf(j.a, j.w); j.run++; if (j.a.ext) { if (j.tab) edges[j.a.win]?.close(); j.tab = null; j.manual = true; } j.out = true; j.d?.close(); drop(j.view); j.s = 'ready'; j.msg = ''; pushJobs(); return shell.openExternal(u); },
  async front(_e, id) { const t = id === 'login' ? login?.tab : jobs.find(j => j.id === id)?.tab; try { await t.front(); return true; } catch { return false; } },
  async edgeForget(_e, id) {
    const a = accOf(id), k = a?.k; if (!a?.ext) return; const who = extAccs(k).length > 1 ? `「${a.name}」` : '';
    const r = TEST ? { response: 1 } : await dialog.showMessageBox(win, { type: 'question', message: `清除${P[k].name}${who}专用窗口的登录？`, detail: `只清一稿自己的专用窗口，不影响你平时的 Edge 和平台上的账号。下次发${P[k].name}${who}要重新扫码。`, buttons: ['取消', '清除'], defaultId: 0, cancelId: 0, noLink: true });
    if (r.response !== 1) return; for (const j of jobs.filter(j => j.tab && j.a.id === id)) set(j, 'skip'); await rmEdge(a.win); saveFail(id); await pushAccounts();
  },
  async music(_e, id) { const j = jobs.find(j => j.id === id); if (j?.k !== 'dy' || !j.d) return false; return j.d.step('选择音乐', () => j.d.clickText(['选择音乐'], 5000), true).catch(() => false); },
  // 头条的定时框要等用户选好封面才打得开，所以由用户点一下再选
  async when(_e, id) { const j = jobs.find(j => j.id === id), f = P[j?.k]?.when; if (!f || !j.d || !j.w.ex?.when) return false; return j.d.step('选时间', () => f(j.d, j.w.ex.when), true).catch(() => false); },
  failDiag(_e, key) { if (fails[key]) clipboard.writeText(fails[key]); return !!fails[key]; },
  diag(_e, id) { const j = id === 'login' ? login : jobs.find(j => j.id === id); if (j?.diag) clipboard.writeText(j.diag); return !!j?.diag; },
  copy: (_e, t) => clipboard.writeText(String(t)),
  about: () => shell.openPath(path.join(app.isPackaged ? process.resourcesPath : path.join(__dirname, '..'), 'NOTICE.md'))
};

app.on('session-created', s => s.setSpellCheckerEnabled(false)); // 不为拼写检查去下载词典
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  if (!first) return;
  accounts = read('accounts', []); history = read('history', []); fails = read('login-fails', {}); modes = loadModes(); prefs = read('prefs', {}); drafts = loadDrafts(); if (drafts.length) { saveDrafts(); if (!('cur' in prefs)) { prefs.cur = drafts[0].id; write('prefs', prefs); } }
  // 账号或窗口的记录还占着时，手上的是旧的，照着它删会误删还在用的登录，留到下次
  if (!store.busy().some(b => ['accounts', 'edge'].includes(b.n))) { splitEdges(); for (const w of [...modes.del]) try { fs.rmSync(edgeDir(w), { recursive: true, force: true }); keepEdge(w); } catch {} }
  try { fs.rmSync(cropDir(), { recursive: true, force: true }); } catch {}
  protocol.handle('yigao-media', r => serve(media.get(new URL(r.url).pathname.slice(1)), r.headers.get('range')));
  up = require('./update')({ send, test: TEST, busy: () => jobs.some(j => !['done', 'skip'].includes(j.s)),
    async beforeInstall() { await flushUi(); store.flush(); if (store.pending().some(n => NAMES[n])) return false; closeJobs(); await Promise.all([keepLogins(), closeEdges()]); kept = true; return true; } });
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
    if (!mine(e)) return; const files = ids.map(i => media.get(i)).filter(f => f && fs.existsSync(f)); if (!files.length) return;
    // 读图标会把整个文件读进内存：视频、特别大的图不读，不然几个 GB 的视频一拖软件就崩
    let icon; if (EXT.image.includes(path.extname(files[0]).slice(1).toLowerCase()) && fs.statSync(files[0]).size < 4e7) icon = nativeImage.createFromPath(files[0]); if (!icon || icon.isEmpty()) icon = nativeImage.createFromPath(path.join(__dirname, 'ui', 'drag.png')); e.sender.startDrag({ file: files[0], files, icon: icon.resize({ width: 72 }) });
  });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.once('ready-to-show', () => win.show());
  win.on('close', e => { if (!kept) { e.preventDefault(); win.hide(); app.quit(); } });
  // 界面自己崩了：草稿和记录都存过，重新打开就好，不留一个白窗口
  let fell = 0; win.webContents.on('render-process-gone', () => { if (kept || quitting || Date.now() - fell < 10000) return; fell = Date.now(); closeJobs(); H.loginCancel().catch(() => {}); bounds = { x: 0, y: 0, width: 0, height: 0 }; active = null; win.loadURL(ui); });
  win.loadURL(ui);
});
app.on('window-all-closed', () => app.quit());
// 有的平台给的登录记录关掉软件就没了，退出前存 30 天，免得每次打开都要重新扫码
async function keepLogins() {
  for (const a of accounts) {
    if (isExt(a.k)) continue;
    const ck = session.fromPartition(part(a)).cookies;
    for (const c of await cookiesOf(a)) if (c.session && c.value) await setBack(ck, c, Date.now() / 1000 + 2592000).catch(() => {});
    await ck.flushStore().catch(() => {});
  }
}
let kept = false, quitting = false;
// 关窗口时先把刚写的存好，再存登录、关专用窗口
app.on('before-quit', async e => {
  if (kept) return; e.preventDefault(); if (quitting) return; quitting = true; await flushUi();
  while (!store.flush()) { // 还有没存上的，关掉就真没了，先问一声
    const l = store.pending().filter(n => NAMES[n]).map(n => NAMES[n]); if (!l.length) break;
    const r = TEST ? TEST.quit?.(l) ?? 2 : (await dialog.showMessageBox({ type: 'warning', title: '一稿', message: `${l.join('、')}还没存上`, detail: '现在关掉，最近改的会丢。先看看硬盘是不是满了，再存一次。', buttons: ['再存一次', '回到一稿', '不存了，关掉'], defaultId: 0, cancelId: 1, noLink: true })).response;
    if (r === 1) { quitting = false; win.show(); return; } if (r === 2) break;
  }
  kept = true; Promise.race([Promise.all([keepLogins(), closeEdges()]), sleep(4000)]).finally(() => app.quit());
});
if (TEST) global.__t = { get jobs() { return jobs; }, get login() { return login; }, get modes() { return modes; }, get accounts() { return accounts; }, get win() { return win; }, get store() { return store; } };
