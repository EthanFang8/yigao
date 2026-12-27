'use strict';
/* 本机存档。每样东西一个 json 文件，三条规矩：
   1 存不上不能装没事：先记着，自动再存，连着两次没存上就告诉界面
   2 读不出来的文件先挪到一边留着，绝不拿空的盖掉
   3 每次换新的之前，把上一份好的留成 .bak，文件坏了就用它 */
const fs = require('fs'), path = require('path');
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const shape = { accounts: Array.isArray, history: Array.isArray, drafts: v => isObj(v) && Array.isArray(v.list) };

/* dir 放在哪；onChange 存不上、又存上了时叫一声；locked(n) 文件一直被占着打不开时问用户，返回 true 就再试 */
module.exports = ({ dir, onChange = () => {}, locked = () => false, waits = [400, 2000, 5000, 10000] }) => {
  const file = n => path.join(dir(), n + '.json');
  const good = {};    // 现在硬盘上那份能读，可以留成 .bak
  const pending = {}; // 还没存上的：{ v, code, tries }
  const broken = [];  // 这次打开时读坏的：{ n, how: 'bak' 换成了上一份 | 'none' 没有能用的, file }
  let timer, told = '[]';

  // 返回 { v } 读到了；{ gone } 没有这个文件；{ bad } 内容坏了；{ err } 打不开
  function look(f, n) {
    let s; for (let i = 0; ; i++) { try { s = fs.readFileSync(f, 'utf8'); break; } catch (e) { if (e.code === 'ENOENT') return { gone: true }; if (i >= 8) return { err: e }; pause(60); } }
    try { const v = JSON.parse(s); return (shape[n] || isObj)(v) ? { v } : { bad: true }; } catch { return { bad: true }; }
  }
  // 坏的那份挪到一边留着，不删
  function aside(n) {
    const base = path.join(dir(), `${n}-broken-${stamp()}`); let to = base + '.json'; for (let i = 2; fs.existsSync(to); i++) to = `${base}-${i}.json`;
    fs.renameSync(file(n), to); return to;
  }
  function read(n, d) {
    let r = look(file(n), n);
    while (r.err && locked(n, r.err)) r = look(file(n), n);
    if (r.v !== undefined) { good[n] = true; if (!fs.existsSync(file(n) + '.bak')) try { fs.copyFileSync(file(n), file(n) + '.bak'); } catch {} return r.v; } // 刚从旧版升上来，马上留一份
    if (r.gone) { // 换文件的当口断了电：新的已经写全就用新的，不然用上一份
      const t = look(file(n) + '.tmp', n); if (t.v !== undefined) try { fs.renameSync(file(n) + '.tmp', file(n)); good[n] = true; return t.v; } catch {} // 直接换个名字就好，重写一遍反而可能写坏
      for (const x of ['.tmp', '.bak']) { const b = look(file(n) + x, n); if (b.v !== undefined) { write(n, b.v); return b.v; } }
      good[n] = true; return d;
    }
    good[n] = false; const b = look(file(n) + '.bak', n), o = { n, how: b.v !== undefined ? 'bak' : 'none', file: file(n) }; broken.push(o);
    try { o.file = aside(n); good[n] = true; } catch {} // 挪不动就先放着，下次存之前再挪，挪开了才写
    if (b.v !== undefined) { write(n, b.v); return b.v; }
    return d;
  }
  function put(n, v) {
    const f = file(n), t = f + '.tmp', b = f + '.bak';
    if (!good[n]) { if (fs.existsSync(f)) { const to = aside(n), o = broken.find(x => x.n === n); if (o) o.file = to; } good[n] = true; }
    try { // 写完要等它真的落到硬盘上再换名字，不然断电会留下一个空壳
      const h = fs.openSync(t, 'w'); try { fs.writeFileSync(h, JSON.stringify(v)); fs.fsyncSync(h); } finally { fs.closeSync(h); }
    } catch (e) { try { fs.unlinkSync(t); } catch {} throw e; }
    let moved = false; try { fs.renameSync(f, b); moved = true; } catch {} // 第一次存时没有旧的；.bak 被占着也不耽误存
    try { fs.renameSync(t, f); } catch (e) { if (moved) try { fs.renameSync(b, f); } catch {} throw e; }
  }
  const state = () => Object.entries(pending).filter(([, p]) => p.tries > 1).map(([n, p]) => ({ n, code: p.code }));
  function tell() { const l = state(), k = JSON.stringify(l); if (k !== told) { told = k; onChange(l); } }
  function attempt(n, v) {
    try { put(n, v); delete pending[n]; return true; } catch (e) { const p = pending[n]; pending[n] = { v, code: e.code || 'UNKNOWN', tries: (p?.tries || 0) + 1 }; return false; }
  }
  function plan() {
    clearTimeout(timer); const l = Object.values(pending); if (!l.length) return;
    timer = setTimeout(flush, waits[Math.min(Math.max(...l.map(p => p.tries)), waits.length) - 1]); timer.unref?.();
  }
  function write(n, v) { const ok = attempt(n, v); tell(); plan(); return ok; }
  // 把没存上的再存一遍，全存上了返回 true
  function flush() { for (const [n, p] of Object.entries(pending)) attempt(n, p.v); tell(); plan(); return !Object.keys(pending).length; }
  return { file, read, write, flush, state, broken, pending: () => Object.keys(pending) };
};
