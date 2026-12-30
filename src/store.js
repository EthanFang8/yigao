'use strict';
/* 本机存档。每样东西一个 json 文件，三条规矩：
   1 存不上不能装没事：先记着，自动再存，连着两次没存上就告诉界面
   2 读不出来的文件先挪到一边留着，绝不拿空的盖掉
   3 每次换新的之前，把上一份好的留成 .bak，文件坏了就用它
   4 只是被占着、没坏的，那份就是最新的，一点都不动它。先用上一份开着，改的另存成「-wait」，等它松开再合到一起 */
const fs = require('fs'), path = require('path'), merge = require('./merge');
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const TRY = [400, 1000, 2000, 5000, 10000];
const shape = { accounts: Array.isArray, history: Array.isArray, drafts: v => isObj(v) && Array.isArray(v.list) };

/* dir 放在哪；onChange 存不上、又存上了时叫一声；locked(n) 文件一直被占着打不开时问用户，返回 true 就再试；
   onFree 占着的松开了，准备好了就叫 settle，不写就马上合；now(n) 现在手上的是什么，swap(n, v) 换成合好的这份 */
module.exports = ({ dir, onChange = () => {}, locked = () => false, waits = [400, 2000, 5000, 10000], tries = TRY, onFree, now, swap = () => {} }) => {
  const file = n => path.join(dir(), n + '.json');
  const good = {};    // 现在硬盘上那份能读，可以留成 .bak
  const pending = {}; // 还没存上的：{ v, code, tries }
  const broken = [];  // 这次打开时读坏的：{ n, how: 'bak' 换成了上一份 | 'none' 没有能用的, file }
  const held = {};    // 打开时被占着的：{ base 当时手上的那份, how 用的是哪份, gone 连着几次看不到文件, stuck 另存的那份也打不开, more 更早几次另存的 }
  const last = {};    // 最近一次要存的
  const left = new Set(); // 已经合好了，「-wait」那份还没删掉
  const side = n => path.join(dir(), n + '-wait.json');
  let timer, told = '[]', poll, polls = 0;

  // 返回 { v } 读到了；{ gone } 没有这个文件；{ bad } 内容坏了；{ err } 打不开
  function look(f, n, max = 8) {
    let s; for (let i = 0; ; i++) { try { s = fs.readFileSync(f, 'utf8'); break; } catch (e) { if (e.code === 'ENOENT') return { gone: true }; if (i >= max) return { err: e }; pause(60); } }
    try { const v = JSON.parse(s); return (shape[n] || isObj)(v) ? { v } : { bad: true }; } catch { return { bad: true }; }
  }
  // 「-wait」那份：{ base, v, more }
  function lookSide(n, max) { const r = look(side(n), 'wait', max); return r.v && !(shape[n] || isObj)(r.v.v) ? { bad: true } : r; }
  // 坏的那份挪到一边留着，不删
  function aside(n, from = file(n)) {
    const base = path.join(dir(), `${n}-broken-${stamp()}`); let to = base + '.json'; for (let i = 2; fs.existsSync(to); i++) to = `${base}-${i}.json`;
    fs.renameSync(from, to); return to;
  }
  const parts = w => [...(w.more || []), { base: w.base, v: w.v }];
  // 以前几次另存的，一份一份合进 v
  const fold = (n, l, v) => l.reduce((o, x) => { if (o.v === undefined) return { v: x.v, twice: 0 }; const m = merge(n, x.base, x.v, o.v); return { v: m.v, twice: o.twice + (m.twice || 0) }; }, { v, twice: 0 });
  // 打开时连另存的那份也占着：读得到了先收进来，不能盖掉，也不能删。还打不开就报错
  function absorb(n, h) {
    if (!h.stuck) return; const w = lookSide(n, 0); if (w.err) throw w.err;
    if (w.bad) broken.push({ n, how: 'bak', file: aside(n, side(n)) }); if (w.v) h.more = parts(w.v); h.stuck = false;
  }
  function read(n, d) {
    let r = look(file(n), n);
    while (r.err && locked(n, r.err)) r = look(file(n), n);
    const w = lookSide(n);
    if (w.bad) try { broken.push({ n, how: 'bak', file: aside(n, side(n)) }); } catch {}
    if (r.err) { // 没坏，只是打不开：最新那份不动，先用上次另存的或者备份
      const b = w.v ? {} : look(file(n) + '.bak', n), v = w.v ? w.v.v : b.v !== undefined ? b.v : d;
      held[n] = { base: JSON.stringify(w.v ? w.v.base : v ?? null), how: w.v || b.v !== undefined ? 'bak' : 'none', gone: 0, stuck: !!w.err, more: w.v?.more || [] }; last[n] = v; watch(); return v;
    }
    const v = disk(n, r); if (!w.v) return v === undefined ? d : v;
    // 上次关软件时还占着，改的另存着：这次合进来
    const x = fold(n, parts(w.v), v).v; left.add(n); write(n, x); return x;
  }
  // 读得到，或者坏了、没有了。什么都没有就返回 undefined
  function disk(n, r) {
    if (r.v !== undefined) { good[n] = true; if (!fs.existsSync(file(n) + '.bak')) try { fs.copyFileSync(file(n), file(n) + '.bak'); } catch {} return r.v; } // 刚从旧版升上来，马上留一份
    if (r.gone) { // 换文件的当口断了电：新的已经写全就用新的，不然用上一份
      const t = look(file(n) + '.tmp', n); if (t.v !== undefined) try { fs.renameSync(file(n) + '.tmp', file(n)); good[n] = true; return t.v; } catch {} // 直接换个名字就好，重写一遍反而可能写坏
      for (const x of ['.tmp', '.bak']) { const b = look(file(n) + x, n); if (b.v !== undefined) { write(n, b.v); return b.v; } }
      good[n] = true; return;
    }
    good[n] = false; const b = look(file(n) + '.bak', n), o = { n, how: b.v !== undefined ? 'bak' : 'none', file: file(n) }; broken.push(o);
    try { o.file = aside(n); good[n] = true; } catch {} // 挪不动就先放着，下次存之前再挪，挪开了才写
    if (b.v !== undefined) { write(n, b.v); return b.v; }
  }
  // 写完要等它真的落到硬盘上再换名字，不然断电会留下一个空壳
  function full(t, v) {
    try { const h = fs.openSync(t, 'w'); try { fs.writeFileSync(h, JSON.stringify(v)); fs.fsyncSync(h); } finally { fs.closeSync(h); } } catch (e) { try { fs.unlinkSync(t); } catch {} throw e; }
  }
  // 占着的时候存到旁边。没改过就不用存
  function putSide(n, v) {
    const h = held[n], f = side(n); absorb(n, h);
    if (JSON.stringify(v) === h.base && !fs.existsSync(f)) return;
    full(f + '.tmp', { base: JSON.parse(h.base), v, ...(h.more.length && { more: h.more }) }); fs.renameSync(f + '.tmp', f);
  }
  function put(n, v) {
    const f = file(n), t = f + '.tmp', b = f + '.bak';
    if (!good[n]) { if (fs.existsSync(f)) { const to = aside(n), o = broken.find(x => x.n === n); if (o) o.file = to; } good[n] = true; }
    full(t, v);
    let moved = false; try { fs.renameSync(f, b); moved = true; } catch {} // 第一次存时没有旧的；.bak 被占着也不耽误存
    try { fs.renameSync(t, f); } catch (e) { if (moved) try { fs.renameSync(b, f); } catch {} throw e; }
  }
  const state = () => Object.entries(pending).filter(([, p]) => p.tries > 1).map(([n, p]) => ({ n, code: p.code }));
  function tell() { const l = state(), k = JSON.stringify(l); if (k !== told) { told = k; onChange(l); } }
  function attempt(n, v) {
    last[n] = v; try { if (held[n]) putSide(n, v); else { put(n, v); tidyUp(n); } delete pending[n]; return true; } catch (e) { const p = pending[n]; pending[n] = { v, code: e.code || 'UNKNOWN', tries: (p?.tries || 0) + 1 }; return false; }
  }
  // 合好、存上了，旁边那份才能删
  function tidyUp(n) { if (left.has(n)) try { fs.rmSync(side(n), { force: true }); left.delete(n); } catch {} }
  function plan() {
    clearTimeout(timer); const l = Object.values(pending); if (!l.length && !left.size) return;
    timer = setTimeout(flush, waits[Math.min(Math.max(1, ...l.map(p => p.tries)), waits.length) - 1]); timer.unref?.();
  }
  function write(n, v) { const ok = attempt(n, v); tell(); plan(); return ok; }
  // 把没存上的再存一遍，全存上了返回 true
  function flush() { for (const [n, p] of Object.entries(pending)) attempt(n, p.v); for (const n of [...left]) if (!pending[n]) tidyUp(n); tell(); plan(); return !Object.keys(pending).length; }
  // 隔一会儿看看占着的松开没有。文件不见了，可能是同步软件正在换，连着三次都没有才算真没了
  function watch() {
    clearTimeout(poll); if (!Object.keys(held).length) return;
    poll = setTimeout(async () => {
      let free = false; for (const [n, h] of Object.entries(held)) { const r = look(file(n), n, 0); h.gone = r.gone ? h.gone + 1 : 0; if (!r.err && (!r.gone || h.gone > 2)) free = true; }
      if (free) { polls = 0; try { await (onFree || settle)(); } catch {} } watch();
    }, tries[Math.min(polls++, tries.length - 1)]); poll.unref?.();
  }
  /* 松开了的，合成一份换上。返回换了哪些：how 换回来了 'ok'、原来那份其实坏了 'bad'、没有了 'gone'；twice 几份草稿两边都改过 */
  function settle() {
    const out = [];
    for (const [n, h] of Object.entries(held)) {
      const r = look(file(n), n, 0); if (r.err || r.gone && h.gone < 3) continue;
      const mine = now ? now(n) : last[n]; let v = mine, twice = 0; if (v === undefined) { delete held[n]; good[n] = true; continue; } // 只读不存的，松开就好
      const how = r.bad ? 'bad' : r.gone ? 'gone' : 'ok';
      if (r.bad) try { broken.push({ n, how: h.how, file: aside(n) }); } catch { continue; } // 挪不动，过会儿再来
      let kept = false; try { absorb(n, h); } catch { kept = true; } // 另存的那份还打不开：留着，下次打开软件再合
      const old = fold(n, h.more, how === 'ok' ? r.v : v); v = old.v; twice = old.twice;
      if (how === 'ok') { const m = merge(n, JSON.parse(h.base), mine, v); v = m.v; twice += m.twice || 0; }
      delete held[n]; good[n] = true; if (!kept) left.add(n); swap(n, v); write(n, v); out.push({ n, how, twice, was: h.how });
    }
    return out;
  }
  return { file, read, write, flush, state, broken, settle, busy: () => Object.entries(held).map(([n, h]) => ({ n, how: h.how })), pending: () => Object.keys(pending) };
};
