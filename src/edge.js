'use strict';
// 视频号用的专用窗口：打开用户电脑上装好的 Edge，资料放在一稿自己的文件夹里，和平时的 Edge 分开。
// 用管道控制，不开本机端口。不改浏览器标识，也不加任何隐藏自己的参数。
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), { EventEmitter } = require('events');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function find(test) {
  if (test) return fs.existsSync(test) ? test : null;
  if (process.platform !== 'win32') return null;
  const e = process.env;
  return [e['ProgramFiles(x86)'], e.ProgramFiles, e.LOCALAPPDATA].filter(Boolean).map(d => path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe')).find(f => fs.existsSync(f)) || null;
}

// 一个标签页。对外长得和软件里的网页一样，登录判断和填写步骤可以共用
class Tab extends EventEmitter {
  constructor(edge, target) { super(); this.setMaxListeners(0); this.edge = edge; this.target = target; this.url = 'about:blank'; this.dead = false; this.busy = false; this.fresh(); }
  fresh() { // 换一个作品时，上一个作品留下的监听全部拿掉
    this.removeAllListeners(); const t = this, g = new EventEmitter();
    this.debugger = Object.assign(g, { isAttached: () => !t.dead, attach() {}, detach() { g.removeAllListeners(); }, sendCommand: (m, p) => t.cmd(m, p) });
  }
  cmd(m, p) { return this.dead ? Promise.reject(new Error('窗口关了')) : this.edge.send(m, p, this.session); }
  isDestroyed() { return this.dead; }
  getURL() { return this.url; }
  isLoadingMainFrame() { return this.busy; }
  event(m, p) {
    if (m === 'Page.frameNavigated' && !p.frame.parentId) { this.main = p.frame.id; this.url = p.frame.url + (p.frame.urlFragment || ''); this.emit('did-navigate', {}, this.url, 0); }
    if (m === 'Page.navigatedWithinDocument' && p.frameId === this.main) { this.url = p.url; this.emit('did-navigate-in-page', {}, p.url, true); }
    if (m === 'Page.frameStartedLoading' && p.frameId === this.main) this.busy = true;
    if (m === 'Page.frameStoppedLoading' && p.frameId === this.main) this.busy = false;
    if (m === 'Page.domContentEventFired') this.emit('dom-ready');
    this.debugger.emit('message', {}, m, p);
  }
  async loadURL(u) {
    const r = await this.cmd('Page.navigate', { url: u });
    if (r.errorText && r.errorText !== 'net::ERR_ABORTED') throw Object.assign(new Error(r.errorText), { code: r.errorText.replace('net::', '') });
    for (let i = 0; i < 100 && !this.dead; i++) { await sleep(150); if (!this.busy) break; }
  }
  async executeJavaScriptInIsolatedWorld(_id, [{ code }]) {
    const { executionContextId: contextId } = await this.cmd('Page.createIsolatedWorld', { frameId: this.main, worldName: 'yigao-ask' });
    return (await this.cmd('Runtime.evaluate', { expression: code, contextId, awaitPromise: true, returnByValue: true })).result.value;
  }
  async front() {
    const { windowId, bounds } = await this.cmd('Browser.getWindowForTarget'); if (bounds.windowState === 'minimized') await this.cmd('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
    await this.cmd('Page.bringToFront');
  }
  end() { if (this.dead) return; this.dead = true; this.emit('destroyed'); }
}

// 等这个程序真的退干净。没退干净就再开，新的会把活交给旧的，然后自己退掉
const left = (p, ms = 5000) => !p || p.exitCode !== null || p.signalCode !== null ? null : Promise.race([new Promise(r => p.once('exit', r)), sleep(ms)]);

class Edge {
  constructor(exe, dir) { this.exe = exe; this.dir = dir; this.id = 0; this.waits = new Map(); }
  alive() { return !!this.proc; }
  start() {
    fs.mkdirSync(this.dir, { recursive: true });
    const p = this.proc = this.last = spawn(this.exe, ['--remote-debugging-pipe', '--user-data-dir=' + this.dir, '--no-first-run', '--no-default-browser-check', '--disable-sync', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
    const gone = () => { if (this.proc !== p) return; this.proc = null; for (const w of this.waits.values()) w[1](new Error('窗口关了')); this.waits.clear(); const t = this.tab; this.tab = null; t?.end(); };
    p.on('error', gone); p.on('exit', gone); p.stdio[3].on('error', gone); p.stdio[4].on('error', gone); p.stdio[4].on('close', gone);
    let rest = []; p.stdio[4].on('data', d => {
      for (let i; (i = d.indexOf(0)) >= 0; d = d.subarray(i + 1)) { const m = Buffer.concat([...rest, d.subarray(0, i)]).toString(); rest = []; try { this.got(JSON.parse(m)); } catch {} }
      if (d.length) rest.push(d);
    });
  }
  got(m) {
    if (m.id) { const w = this.waits.get(m.id); this.waits.delete(m.id); if (w) m.error ? w[1](new Error(m.error.message)) : w[0](m.result); return; }
    const t = this.tab; if (!t) return;
    if (m.sessionId && m.sessionId === t.session) return t.event(m.method, m.params);
    if ((m.method === 'Target.targetDestroyed' && m.params.targetId === t.target) || (m.method === 'Target.detachedFromTarget' && m.params.sessionId === t.session)) { this.tab = null; t.end(); }
  }
  send(method, params = {}, sessionId) {
    return new Promise((ok, no) => { if (!this.proc) return no(new Error('窗口关了')); const id = ++this.id; this.waits.set(id, [ok, no]); this.proc.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  }
  // 拿到专用窗口。打不开就报错，由外面改用手动做法
  async open() {
    await this.shut; // 上一次还没关完就等它关完，不然拿到的是马上要没的窗口
    if (this.tab) { this.tab.fresh(); return this.tab; }
    return Promise.race([this.make(), sleep(25000).then(() => { throw new Error('Edge 没有响应'); })]);
  }
  async make() {
    const first = !this.proc; if (first) { await left(this.last); this.start(); }
    await this.send('Target.setDiscoverTargets', { discover: true }); let id;
    if (first) for (let i = 0; i < 60 && !id; i++) { id = (await this.send('Target.getTargets')).targetInfos.find(t => t.type === 'page')?.targetId; if (!id) await sleep(250); }
    if (!id) id = (await this.send('Target.createTarget', { url: 'about:blank', newWindow: true })).targetId;
    const t = new Tab(this, id); t.session = (await this.send('Target.attachToTarget', { targetId: id, flatten: true })).sessionId; this.tab = t;
    await t.cmd('Page.enable'); t.main = (await t.cmd('Page.getFrameTree')).frameTree.frame.id; return t;
  }
  // 让它正常关，登录才会存好
  close() { return this.shut ||= this.stop().finally(() => { this.shut = null; }); }
  async stop() {
    const p = this.last, on = () => p.exitCode === null && p.signalCode === null; if (!p || !on()) return; // 管道断了、程序还没退的也算没关掉，不然它会一直占着资料夹
    this.send('Browser.close').catch(() => {}); await left(p, 3000); if (on()) { try { p.kill(); } catch {} await left(p, 2000); }
  }
}
module.exports = { Edge, find };
