'use strict';
/* 打开软件时存档被占着，先用上一次的备份开着；等它松开，把三份合成一份：
   base 打开时手上的，mine 现在手上的（可能又改过），theirs 一直没动的最新那份。
   只有一边动过的，用动过的那边；一边删了、另一边又改过的，留着；两份草稿都改过，各留一份。
   合过一次再合，结果不变，所以合到一半断电也不怕 */
const { randomUUID } = require('crypto');
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
// 空的设置和没有一样；键的先后不算
const tidy = v => Array.isArray(v) ? v.map(tidy) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, tidy(v[k])]).filter(([, x]) => x !== undefined && x !== null && x !== '' && !(isObj(x) && !Object.keys(x).length))) : v;
const same = (a, b) => JSON.stringify(tidy(a) ?? null) === JSON.stringify(tidy(b) ?? null);

function three(b, m, t) {
  if (same(m, b) || same(m, t)) return t; if (same(t, b)) return m;
  if (!isObj(m) || !isObj(t)) return m;
  const out = {}; for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) { const v = three(b?.[k], m[k], t[k]); if (v !== undefined) out[k] = v; } return out;
}
// 一条一条的：账号、草稿、记录、常用话题。eq 算不算没动过，both 两边都动过怎么办，gone 我这边删掉的要不要听我的
function list(b, m, t, { key = x => x.id, eq = same, both = (b, m, t) => [three(b, m, t)], gone, front } = {}) {
  const map = l => new Map((l || []).map(x => [key(x), x])), B = map(b), M = map(m), T = map(t), out = [];
  for (const [k, y] of T) { const x = M.get(k), o = B.get(k); if (x) out.push(...(eq(x, o) || eq(x, y) ? [y] : eq(y, o) ? [x] : both(o, x, y))); else if (!o || !gone && !eq(y, o)) out.push(y); }
  const mine = [...M].filter(([k, x]) => !T.has(k) && !(B.has(k) && eq(x, B.get(k)))).map(([, x]) => x);
  return front ? [...mine, ...out] : [...out, ...mine];
}
const bare = d => d && { ...d, at: 0, thumb: '' }; // 草稿什么时候存的、缩略图，不算改过

const BY = {
  drafts(b, m, t) {
    let twice = 0; const both = (_b, x, y) => { twice++; return [x, { ...y, id: randomUUID(), name: `${y.name || y.title || String(y.body || '').slice(0, 12) || '没写标题'}（原来存的那份）` }]; };
    return { v: { list: list(b?.list, m?.list, t.list, { eq: (x, y) => same(bare(x), bare(y)), both, front: true }) }, twice };
  },
  accounts(b, m, t) {
    const v = list(b, m, t, { gone: true }), seen = new Set(); // 移除账号时登录已经清掉，听他的
    // 先空着的时候新加的号，可能和原来的重名
    for (const [i, a] of v.entries()) { let name = a.name; for (let n = 2; seen.has(a.k + name); n++) name = `账号 ${n}`; seen.add(a.k + name); if (name !== a.name) v[i] = { ...a, name }; }
    return { v };
  },
  history: (b, m, t) => ({ v: list(b, m, t, { key: x => x.rid || `${x.d} ${x.t}`, gone: true, front: true }).slice(0, 200) }),
  prefs(b, m, t) {
    const v = three(b, m, t); if (m.sets && t.sets) v.sets = list(b?.sets, m.sets, t.sets);
    for (const k of ['on', 'accOn', 'cur', 'order']) if (b?.[k] === undefined && t[k] !== undefined) v[k] = t[k]; // 没有备份时，这几样是软件自己填的，不是他选的
    return { v };
  },
  edge(b, m, t) {
    const v = three(b, m, t), s = x => x?.del || []; // 要删的窗口：以最新那份为准，再加上这次新记的，去掉这次划掉的
    v.del = [...new Set([...s(t).filter(w => s(m).includes(w) || !s(b).includes(w)), ...s(m).filter(w => !s(b).includes(w))])]; return { v };
  }
};
module.exports = (n, b, m, t) => (BY[n] || ((b, m, t) => ({ v: three(b, m, t) })))(b, m, t);
