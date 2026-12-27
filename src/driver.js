'use strict';
// 在平台自己的网页里放文件、写字。只填写，绝不点「发布」。
// 不改浏览器标识，不伪装，不处理验证码：看到验证就停下等用户。
const WORLD = 'yigao';
const LIB = `
const deep=(sel,root=document,out=[])=>{for(const e of root.querySelectorAll(sel))out.push(e);for(const e of root.querySelectorAll('*'))if(e.shadowRoot)deep(sel,e.shadowRoot,out);return out};
const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).visibility!=='hidden'};
const norm=s=>String(s||'').replace(/\\s+/g,'').trim();
`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// more：发完网址不变的平台，看页面上有没有出现「稿件投递成功」这类字
const SEEN = `(more)=>{let n=more?deep('div,span,p,h1,h2,h3').filter(e=>!e.children.length&&vis(e)&&new RegExp(more).test(norm(e.textContent))).length:0;const m=deep('[class*="toast"],[class*="message"],[class*="notice"],[class*="Toast"],[class*="dialog"],[class*="modal"]').filter(vis).map(e=>norm(e.innerText)).join('|');return n+(m.match(/发布成功|发表成功|提交成功|已发表|投递成功|投稿成功/g)||[]).length}`;

class Stop extends Error {}
class Relogin extends Stop {} // 填到一半被平台退回登录页
class Hung extends Error {} // 页面卡死了，等不到回答
const fatal = e => e instanceof Stop || e instanceof Hung;
// 最多等这么久。卡死的页面不会回答，也不会报错，不设时限就会一直停在「正在填」
const LIMIT = 40000;
const limit = (p, ms, why) => { let t; return Promise.race([p, new Promise((_ok, no) => { t = setTimeout(() => no(new Hung(why)), ms); })]).finally(() => clearTimeout(t)); };

class Driver {
  constructor(wc, { onState, onStep = () => {}, buttons = [], isLogin = () => false, here = () => true, done = '', ms = LIMIT }) {
    this.wc = wc; this.here = here; this.done = done; this.ms = ms; this.isLogin = isLogin; this.onStep = onStep; this.onState = onState; this.buttons = buttons; this.dead = false; this.stepName = ''; this.miss = [];
    wc.once('destroyed', () => { this.dead = true; });
  }
  async open() {
    const g = this.wc.debugger;
    if (!g.isAttached()) g.attach('1.3');
    g.on('message', (_e, m, p) => { if (m === 'Runtime.bindingCalled' && p.name === 'yigaoSubmit') this.onState('clicked', Number(p.payload) || 0); });
    await this.cmd('Page.enable'); await this.cmd('Runtime.enable');
    await this.cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
    await this.cmd('Runtime.addBinding', { name: 'yigaoSubmit', executionContextName: WORLD });
  }
  close() { this.dead = true; try { this.wc.debugger.detach(); } catch {} }
  cmd(m, p) {
    if (this.dead || this.wc.isDestroyed()) throw new Stop('页面关了');
    // 只在这个平台自己的网页里填
    if (['DOM.setFileInputFiles', 'Input.insertText'].includes(m) && !this.here()) throw new Error('网页跑到别的网站去了');
    return limit(this.wc.debugger.sendCommand(m, p), this.ms, '页面太久没有反应');
  }
  async ctx() {
    const { frameTree } = await this.cmd('Page.getFrameTree');
    return (await this.cmd('Page.createIsolatedWorld', { frameId: frameTree.frame.id, worldName: WORLD })).executionContextId;
  }
  async run(fn, args = [], byValue = true) {
    const expression = `(()=>{${LIB};return (${fn})(...${JSON.stringify(args)})})()`;
    const r = await this.cmd('Runtime.evaluate', { expression, contextId: await this.ctx(), returnByValue: byValue });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || '页面脚本出错');
    return byValue ? r.result.value : (r.result.objectId || null);
  }
  async until(fn, args, ms, byValue = false) {
    const end = Date.now() + ms;
    for (;;) {
      await this.guard();
      let v = null;
      try { v = await this.run(fn, args, byValue); } catch (e) { if (fatal(e)) throw e; } // 页面跳转时会失败，下一轮再试
      if (v) return v;
      if (Date.now() > end) return null;
      await sleep(400);
    }
  }
  // 平台弹出验证：停在这里，等用户自己做完
  async captcha() {
    try {
      return await this.run(`()=>deep('iframe[src*="captcha"],iframe[src*="verifycenter"],#captcha_container,#captcha-verify-image,.captcha_verify_container,.captcha-verify-container,.geetest_panel,.tcaptcha-transform,iframe[src*="turing.captcha"]').some(vis)`);
    } catch (e) { if (fatal(e)) throw e; return false; }
  }
  async guard() {
    if (this.dead) throw new Stop('页面关了');
    if (this.isLogin()) throw new Relogin('退回登录页');
    if (!await this.captcha()) return;
    this.onState('verify');
    while (await this.captcha()) await sleep(1000);
    this.onState('fill');
  }
  async step(name, fn, optional) {
    this.stepName = name; this.onStep(name);
    try { await fn(); return true; } catch (e) {
      if (fatal(e)) throw e;
      if (optional) { this.miss.push(`${name}：${e.message}`); return false; }
      throw new Error(`「${name}」这一步没做成`, { cause: e });
    }
  }
  find(css, ms, needVisible = true) {
    return this.until(`(css,v)=>{for(const c of css){const e=deep(c).find(x=>(!v||vis(x))&&!x.disabled);if(e)return e}return null}`, [css, needVisible], ms);
  }
  on(objectId, fn, args = []) {
    return this.cmd('Runtime.callFunctionOn', { objectId, functionDeclaration: fn, arguments: args.map(value => ({ value })), returnByValue: true }).then(r => {
      if (r.exceptionDetails) throw new Error('页面脚本出错'); return r.result.value;
    });
  }
  async files(css, files, ms = 30000) {
    const o = await this.find(css, ms, false);
    if (!o) throw new Error('没找到上传的地方');
    const multi = await this.on(o, 'function(){return this.multiple}');
    if (files.length > 1 && !multi) throw new Error('这里一次只能放一个文件');
    await this.cmd('DOM.enable');
    await this.cmd('DOM.setFileInputFiles', { objectId: o, files });
    await sleep(1200);
  }
  async click(css, ms) {
    const o = await this.find(css, ms); if (!o) throw new Error('没找到按钮');
    await this.on(o, 'function(){this.scrollIntoView({block:"center"});this.click()}'); await sleep(700);
  }
  // 只用来切换页签、打开图片框。按钮文字等于「发布」「发表」时拒绝点击。
  async clickText(texts, ms, css = 'div,span,button,a,li') {
    const o = await this.until(`(ts,css)=>{for(const t of ts){const l=deep(css).filter(e=>vis(e)&&norm(e.textContent)===t);if(l.length)return l[l.length-1]}return null}`, [texts, css], ms);
    if (!o) throw new Error('没找到按钮');
    if (await this.on(o, 'function(b){return b.includes(String(this.textContent).replace(/\\s+/g,""))}', [['发布', '发表', '立即发布', '确认发布', '立即投稿', '投稿', '定时发布']])) throw new Error('不替用户点发布');
    await this.on(o, 'function(){this.scrollIntoView({block:"center"});this.click()}'); await sleep(900);
  }
  async key(key, code, vk, extra = {}) {
    const k = { key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...extra };
    await this.cmd('Input.dispatchKeyEvent', { type: extra.text ? 'keyDown' : 'rawKeyDown', ...k });
    await this.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  }
  async type(css, text, ms, tags = [], fmt = t => `#${t}`) {
    const o = await this.find(css, ms);
    if (!o) throw new Error('没找到输入框');
    const read = () => this.on(o, 'function(){return this.isConnected?("value" in this?this.value:this.innerText):null}');
    const norm = s => String(s ?? '').replace(/[\s\u200b\ufeff]+/g, '');
    const want = norm(text);
    for (let i = 0; i < 2; i++) {
      await this.on(o, 'function(){this.scrollIntoView({block:"center"});this.focus()}');
      await sleep(150);
      if (norm(await read())) { await this.key('a', 'KeyA', 65, { modifiers: 2, commands: ['selectAll'] }); await this.key('Backspace', 'Backspace', 8, { commands: ['deleteBackward'] }); await sleep(150); }
      const lines = String(text).split('\n');
      for (let n = 0; n < lines.length; n++) {
        if (n) await this.key('Enter', 'Enter', 13, { text: '\r' });
        if (lines[n]) await this.cmd('Input.insertText', { text: lines[n] });
        await sleep(40);
      }
      await sleep(250);
      const got = norm(await read());
      if (got === want || (want && got.includes(want))) break;
      if (i) throw new Error('写进去的字和原稿对不上');
    }
    for (const [n, t] of tags.entries()) {
      if (!n && text) await this.key('Enter', 'Enter', 13, { text: '\r' });
      await this.cmd('Input.insertText', { text: fmt(t) }); await sleep(700);
      await this.key(' ', 'Space', 32, { text: ' ' }); await sleep(250);
    }
  }
  // 选一个单选项，并看它真的选上了
  async radio(text, scope = '') {
    const f = `(t,s)=>{for(const r of s?deep(s):[document])for(const l of deep('label',r))if(vis(l)&&norm(l.textContent)===norm(t))return l;return null}`;
    const o = await this.until(f, [text, scope], 6000); if (!o) throw new Error('没找到选项');
    await this.on(o, 'function(){this.scrollIntoView({block:"center"});this.click()}'); await sleep(500);
    if (!await this.run(`(t,s)=>[...(s?deep(s):[document])].some(r=>deep('label',r).some(l=>norm(l.textContent)===norm(t)&&(l.querySelector('input')?.checked||/checked/i.test(l.className))))`, [text, scope])) throw new Error('没选上');
  }
  async radioBox(open, text) {
    await this.clickText(open, 6000, 'div,span,button,p');
    const box = '[role=dialog],.semi-modal,.semi-sidesheet';
    await this.radio(text, box);
    const ok = await this.until(`(s)=>{for(const r of deep(s))for(const b of deep('button',r))if(vis(b)&&!b.disabled&&['确定','确认'].includes(norm(b.textContent)))return b;return null}`, [box], 4000);
    if (!ok) throw new Error('没找到确定'); await this.on(ok, 'function(){this.click()}'); await sleep(600);
    if (!await this.until(`(t)=>deep('div,span,p').some(e=>vis(e)&&norm(e.textContent)===norm(t))`, [text], 3000, true)) throw new Error('没选上');
  }
  // 边输边搜的框：打字，再从平台给出的结果里点名字对得上的那条
  async search(hint, text) {
    const o = await this.until(`(h)=>{const i=deep('input').find(e=>vis(e)&&(e.placeholder||'').includes(h));if(i)return i;const l=deep('div,span').filter(e=>vis(e)&&norm(e.textContent).includes(norm(h)));return l.length?l[l.length-1]:null}`, [hint], 6000);
    if (!o) throw new Error('没找到输入框');
    await this.on(o, 'function(){this.scrollIntoView({block:"center"});this.click();this.focus&&this.focus()}'); await sleep(500);
    if (!await this.run(`()=>{let a=document.activeElement;while(a?.shadowRoot?.activeElement)a=a.shadowRoot.activeElement;return a?.tagName==='INPUT'}`)) throw new Error('输入框没打开');
    await this.cmd('Input.insertText', { text });
    const hit = await this.until(`(t)=>deep('[role=option],[class*="select-option"],[class*="option-"]').find(e=>vis(e)&&norm(e.textContent).includes(norm(t)))||null`, [text], 8000);
    if (!hit) { await this.key('Escape', 'Escape', 27); throw new Error('平台没给出对得上的结果'); }
    await this.on(hit, 'function(){this.scrollIntoView({block:"nearest"});for(const t of ["mousedown","mouseup"])this.dispatchEvent(new MouseEvent(t,{bubbles:true}));this.click()}'); await sleep(600);
  }
  async date(css, text) {
    const o = await this.find(css, 6000); if (!o) throw new Error('没找到时间框');
    await this.on(o, 'function(){this.scrollIntoView({block:"center"});this.dispatchEvent(new MouseEvent("mousedown",{bubbles:true}));this.click();this.focus();this.select()}'); await sleep(300);
    await this.cmd('Input.insertText', { text }); await this.key('Enter', 'Enter', 13, { text: '\r' }); await this.key('Tab', 'Tab', 9); await sleep(500);
    if (!String(await this.on(o, 'function(){return this.value}')).startsWith(text)) throw new Error('时间没填对');
  }
  // 有的下拉框只认鼠标按下，把一次点击的几个事件都给它
  async press(o) {
    await this.on(o, 'function(){this.scrollIntoView({block:"center"});for(const t of ["pointerdown","mousedown","pointerup","mouseup"])this.dispatchEvent(new (t[0]==="p"?PointerEvent:MouseEvent)(t,{bubbles:true,composed:true,cancelable:true}));this.click()}'); await sleep(500);
  }
  // 在某一块里找文字完全一样的那个（最里层）
  exact(texts, ms, scope = '', css = 'button,[role=button],a,li,span,div') {
    return this.until(`(ts,s,css)=>{for(const r of s?deep(s).filter(vis).reverse():[document])for(const t of ts){const l=deep(css,r).filter(e=>vis(e)&&!e.disabled&&norm(e.textContent)===norm(t));if(l.length)return l[l.length-1]}return null}`, [texts, scope, css], ms);
  }
  // 打开下拉框，点名字对得上的那条，再看它真的选上了。shown 是选好后显示文字的地方
  async pick(open, item, names, shown) {
    const same = `(ts,css)=>deep(css).some(e=>vis(e)&&ts.some(t=>norm(e.value||e.textContent).includes(norm(t))))`;
    if (await this.run(same, [names, shown])) return;
    const o = await this.find(open, 8000); if (!o) throw new Error('没找到下拉框');
    await this.press(o);
    const hit = await this.until(`(ts,css)=>deep(css).find(e=>vis(e)&&ts.some(t=>norm(e.getAttribute('title')||e.textContent)===norm(t)))||null`, [names, item], 6000);
    if (!hit) { await this.key('Escape', 'Escape', 27); throw new Error('没有这个选项'); }
    await this.press(hit);
    if (!await this.until(same, [names, shown], 3000, true)) throw new Error('没选上');
  }
  // 下拉框没有自己的名字时，靠前面的标签文字找
  async pickIn(label, item, open, option, names) {
    const o = await this.until(`(t,s,css)=>{for(const r of deep(s)){const l=r.querySelector('label');if(l&&norm(l.textContent).includes(t)){const e=r.querySelector(css);if(e&&vis(e))return e}}return null}`, [label, item, open], 6000);
    if (!o) throw new Error('没找到下拉框');
    await this.press(o);
    const hit = await this.until(`(ts,css)=>deep(css).find(e=>vis(e)&&ts.some(t=>norm(e.getAttribute('title')||e.textContent)===norm(t)))||null`, [names, option], 8000);
    if (!hit) { await this.key('Escape', 'Escape', 27); throw new Error('没有这个选项'); }
    await this.press(hit);
    if (!names.includes(await this.on(o, 'function(){return this.textContent.replace(/\\s+/g,"")}'))) throw new Error('没选上');
  }
  // 打一个勾，已经勾上就不动
  async check(text, box) {
    const o = await this.until(`(t,s)=>deep(s).find(e=>vis(e)&&norm(e.textContent)===norm(t))||null`, [text, box], 5000); if (!o) throw new Error('没找到选项');
    const on = () => this.on(o, 'function(){const i=this.querySelector("input");return i?i.checked:/checked|active|selected/i.test(this.className+" "+[...this.querySelectorAll("*")].map(e=>e.className).join(" "))}');
    if (await on()) return; await this.on(o, 'function(){this.scrollIntoView({block:"center"});(this.querySelector("input")||this.querySelector("label")||this).click()}'); await sleep(500);
    if (!await on()) throw new Error('没选上');
  }
  // 标签框：先拿掉平台带进来的旧标签，再一个一个打字、回车，看它真的加上了
  async chips(input, chip, tags) {
    const o = await this.find(input.split(','), 10000); if (!o) throw new Error('没找到标签框');
    const list = () => this.run(`(c)=>deep(c).filter(vis).map(e=>norm(e.textContent))`, [chip]);
    for (let i = 0, n; i < 12 && (n = (await list()).length); i++) { await this.run(`(c)=>{const e=deep(c).filter(vis).pop();const l=[...e.querySelectorAll('*')].filter(vis);(l[l.length-1]||e).click()}`, [chip]); await sleep(250); if ((await list()).length === n) break; }
    for (const t of tags) {
      await this.on(o, 'function(){this.scrollIntoView({block:"center"});this.focus();this.select&&this.select()}');
      await this.cmd('Input.insertText', { text: t }); await sleep(200); await this.key('Enter', 'Enter', 13, { text: '\r' }); await sleep(500);
    }
    const has = await list(); if (!tags.every(t => has.some(h => h.includes(t.replace(/\s+/g, ''))))) throw new Error('有的标签没加上');
  }
  // 一步一步调页面上的日历：每次只动一下，等页面跟上再看
  async poll(fn, args, ms) {
    const end = Date.now() + ms;
    for (;;) {
      await this.guard(); let r = null;
      try { r = await this.run(fn, args); } catch (e) { if (fatal(e)) throw e; }
      if (r === 'ok') return; if (r?.error) throw new Error(r.error);
      if (Date.now() > end) throw new Error('时间没选好'); await sleep(200);
    }
  }
  // 换视频封面：打开封面框，放图，点框里的「完成」。只动封面框，不碰发布按钮
  async cover(c, file) {
    const o = await (c.text ? this.exact(c.text, 40000) : this.find(c.open, 40000)); if (!o) throw new Error('没找到放封面的地方');
    await this.press(o); if (!await this.find([c.box], 10000)) throw new Error('封面框没打开');
    await sleep(800);
    try {
      if (c.tab) { const t = await this.exact(['上传封面', '+上传封面'], 6000, c.box); if (t) { await this.press(t); await sleep(800); } }
      const f = await this.until(`(s)=>{for(const b of deep(s).filter(vis).reverse()){const l=deep('input[type=file]',b),i=l.filter(e=>/image/.test(e.accept||''));for(const e of i)for(let a=e.parentElement,k=0;a&&k<6;a=a.parentElement,k++)if(norm(a.textContent).includes('拖拽文件到这里'))return e;if(i[0]||l[0])return i[0]||l[0]}return null}`, [c.box], 8000);
      if (!f) throw new Error('没找到上传封面的地方');
      await this.cmd('DOM.enable'); await this.cmd('DOM.setFileInputFiles', { objectId: f, files: [file] }); await sleep(2500);
      if (c.ratio) { const r = await this.exact([c.ratio, c.ratio + '推荐'], 3000, c.box, '*'); if (r) await this.press(r); }
      const open = () => this.run(`(s)=>deep(s).some(vis)`, [c.box]);
      for (let i = 0; i < 3 && await open(); i++) {
        const b = await this.exact(['完成', '确认', '确定', '确认同步', '暂不设置'], i ? 2500 : 12000, c.after ? c.box + ',' + c.after : c.box, 'button,[role=button],.button,.weui-desktop-btn'); if (!b) break;
        await this.press(b); await sleep(1800);
      }
      if (await open()) throw new Error('封面框没关上');
    } catch (e) {
      if (!fatal(e)) { const b = await this.exact(['取消', '关闭'], 800, c.box).catch(() => null); if (b) await this.press(b); else await this.key('Escape', 'Escape', 27); }
      throw e;
    }
  }
  // 有的页面放文件的框不吃直接塞的文件：点一下上传区，用页面自己弹出的选择框来放
  async filesByClick(css, files) {
    const o = await this.find(css, 5000); if (!o) throw new Error('没找到上传的地方');
    const g = this.wc.debugger; let on, t; await this.cmd('Page.setInterceptFileChooserDialog', { enabled: true });
    try {
      const got = new Promise((ok, no) => { on = (_e, m, p) => { if (m === 'Page.fileChooserOpened') ok(p.backendNodeId); }; g.on('message', on); t = setTimeout(() => no(new Error('选择框没打开')), 8000); }); got.catch(() => {});
      const [x, y] = await this.on(o, 'function(){this.scrollIntoView({block:"center"});const r=this.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}');
      for (const type of ['mousePressed', 'mouseReleased']) await this.cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      const backendNodeId = await got; await this.cmd('DOM.enable'); await this.cmd('DOM.setFileInputFiles', { backendNodeId, files });
    } finally { clearTimeout(t); if (on) g.off('message', on); await (async () => this.cmd('Page.setInterceptFileChooserDialog', { enabled: false }))().catch(() => {}); }
  }
  // 只听用户自己有没有点「发布」，不拦、不代点。顺便数一下点之前页面上已经有几处「发布成功」，平台回得再快也分得清新旧
  watch() {
    return this.run(`(labels,more)=>{const seen=${SEEN};if(self.__yg)return 1;self.__yg=1;document.addEventListener('click',e=>{if(!e.isTrusted)return;for(const n of e.composedPath().slice(0,6)){if(n.nodeType===1&&labels.includes(norm(n.textContent))){yigaoSubmit(String(seen(more)));break}}},true);return 1}`, [this.buttons, this.done]).catch(() => {});
  }
  // 出错时给用户复制用：只列页面上的输入框和按钮长什么样，不带内容、账号和登录信息
  look() {
    return this.run(`()=>({地址:location.origin+location.pathname,上传框:deep('input[type=file]').map(e=>[e.accept,e.multiple,e.name,e.className].join(' | ')).slice(0,12),输入框:deep('input:not([type=file]),textarea,[contenteditable]').filter(vis).map(e=>[e.tagName,e.placeholder||e.getAttribute('placeholder')||e.dataset.placeholder||'',e.id,e.className].join(' | ')).slice(0,20),按钮:deep('button,[role=button],[role=tab]').filter(vis).map(e=>norm(e.textContent)).map(t=>t.length<=8&&/发布|发表|投稿|发文|上传|选择|添加|更换|编辑|设置|裁剪|封面|图片|图文|图集|视频|定时|立即|声明|草稿|位置|音乐|预览|下一步|上一步|保存|完成|确定|确认|取消|关闭|同意|登录|重试|知道了/.test(t)?t:t&&'（别的字，'+t.length+'个）').slice(0,40)})`).catch(() => ({}));
  }
  // 数页面上有几处「发布成功」这类字
  toast() { return this.run(SEEN, [this.done]).catch(() => 0); }
}
module.exports = { Driver, Stop, Relogin, Hung, limit, LIMIT, sleep };
