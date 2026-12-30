'use strict';
// 每个平台的地址、登录判断和填写步骤。
// 页面元素的位置参考了 MatrixMedia（GPL-2.0-only），见 NOTICE.md。
// X 和小红书没有 fill：只打开页面，不在页面里运行任何脚本，由用户自己粘贴、拖图、发布。
const shortTitle = require('./ui/title');
const len = s => [...String(s || '')].length;
const cut = (s, n) => [...String(s || '')].slice(0, n).join('');
const has = (...names) => cs => cs.some(c => names.includes(c.name) && c.value && (!c.expirationDate || c.expirationDate * 1000 > Date.now()));

// 附加项：用户选了才填。填不进去只提示手动补，不算失败
async function extras(d, list, tip = '', go = '发布') {
  const miss = [];
  for (const [name, v, fn] of list) if (v && !await d.step(name, fn, true)) miss.push(name);
  return miss.length ? `主要内容填好了。${miss.join('、')}没填上，请在页面里手动补，再点${go}。` : tip;
}
const at = w => { const [date, time] = w.split('T'), [y, m, d] = date.split('-').map(Number), [h, mi] = time.split(':'); return { date, time, y, m, d, h, mi, text: `${date} ${time}` }; };
/* 选时间的几段都在页面里跑，每次只点一下，返回 'ok' 或 { error }，没好就等下一次。
   视频号这段参考并改写自 MatrixMedia 的 sphNativeSchedule.js；头条、B站的页面结构见 NOTICE.md。都没有点发布。 */
const WHEN = {
  sph: `(t)=>{const w=deep('.post-time-wrap').find(vis),r=w&&w.querySelector('input[type=radio][value="1"]');if(!r)return null;if(r.disabled)return {error:'这个账号还不能定时'};if(!r.checked){r.click();return null}
    const k=w.querySelector('.weui-desktop-picker__date-time'),i=k&&k.querySelector('input'),b=k&&k.querySelector(':scope > dt .weui-desktop-picker__icon-wrap'),q=k&&k.querySelector(':scope > dd');if(!i||!b||!q)return null;
    const off=e=>e.classList.contains('weui-desktop-picker__disabled');
    if(i.value===t.text){if(!vis(q))return 'ok';b.click();return null}if(!vis(q)){b.click();return null}
    if(i.value.slice(0,10)!==t.date){const [y,m]=[...q.querySelectorAll('.weui-desktop-picker__panel__label')].map(e=>parseInt(e.textContent));const n=t.y*12+t.m-(y*12+m);if(!Number.isFinite(n))return null;
      if(n){const g=q.querySelector('.weui-desktop-btn__icon__'+(n>0?'right':'left'));if(!g||Math.abs(n)>2)return {error:'平台不让选这一天'};g.click();return null}
      const l=[...q.querySelectorAll('.weui-desktop-picker__table a')].filter(e=>!off(e)&&!e.classList.contains('weui-desktop-picker__faded')&&norm(e.textContent)===String(t.d));if(l.length!==1)return {error:'平台不让选这一天'};l[0].click();return null}
    const c=q.querySelector('.weui-desktop-picker__time'),cb=c&&c.querySelector(':scope > dt .weui-desktop-icon__time'),cp=c&&c.querySelector(':scope > dd');if(!cb||!cp)return null;if(!vis(cp)){cb.click();return null}
    const hh=i.value.slice(11,13)===t.h,o=[...cp.querySelectorAll('.weui-desktop-picker__time__'+(hh?'minute':'hour')+' li')].find(e=>!off(e)&&norm(e.textContent)===(hh?t.mi:t.h));if(!o)return {error:'平台不让选这个时间'};o.click();return null}`,
  bili: `(t)=>{const sw=deep('.switch-container').find(e=>vis(e)&&norm((e.closest('.time-container')||e.parentElement.parentElement||e).textContent).includes('定时发布'));if(!sw)return null;
    const dt=deep('.date-picker-date').find(vis),tm=deep('.date-picker-timer').find(vis);if(!dt||!tm){if(!self.__ygsw||Date.now()-self.__ygsw>3000){self.__ygsw=Date.now();sw.click()}return null}
    const show=e=>norm((e.querySelector('.date-show')||e).textContent);
    if(show(dt)!==t.date){const p=deep('.date-picker-container').find(vis);if(!p){(dt.querySelector('.date-show')||dt).click();return null}
      const m=/(\\d{4})年0?(\\d{1,2})月/.exec(norm(p.querySelector('.date-picker-nav-title')?.textContent));if(!m)return null;const n=t.y*12+t.m-(m[1]*12+ +m[2]);
      if(n){const g=p.querySelector(n>0?'.next-btn-month':'.prev-btn-month');if(!g||/disabled/.test(g.className))return {error:'平台不让选这一天'};g.click();return null}
      const c=[...p.querySelectorAll('.date-picker-body-item')].find(e=>!/disabled/.test(e.className)&&norm(e.textContent)===String(t.d));if(!c)return {error:'平台不让选这一天'};c.click();return null}
    if(show(tm)!==t.time){const l=deep('.time-picker-panel-select-wrp').filter(vis);if(l.length<2){(tm.querySelector('.date-show')||tm).click();return null}
      const on=c=>norm([...c.querySelectorAll('.time-picker-panel-select-item')].find(e=>/time-selected/.test(e.className))?.textContent),i=on(l[0])===t.h?1:0,o=[...l[i].querySelectorAll('.time-picker-panel-select-item')].find(e=>norm(e.textContent)===(i?t.mi:t.h));
      if(!o||/disabled/.test(o.className))return {error:'平台不让选这个时间'};o.click();return null}
    if(deep('.date-picker-container,.time-picker-panel-select-wrp').some(vis)&&!self.__ygx){self.__ygx=1;(deep('.video-title,.section-title-content-main').find(vis)||document.body).click()}
    return 'ok'}`,
  tt: `(t)=>{const p=deep('.common-timing-picker').find(vis);if(!p){const b=deep('button.action-footer-btn.timer').find(e=>vis(e)&&!e.disabled&&norm(e.textContent)==='定时发布');if(!b)return {error:'没找到定时'};if(self.__ygt)return Date.now()-self.__ygt>6000?(self.__ygt=0,{error:'定时框没打开'}):null;self.__ygt=Date.now();b.click();return null}self.__ygt=0;
    if(norm(p.querySelector('.publish-time')?.textContent).includes(norm(t.text)))return 'ok';
    const want=[['.day-select',String(t.m)+'月'+t.d+'日',String(t.m).padStart(2,'0')+'月'+String(t.d).padStart(2,'0')+'日'],['.hour-select',String(+t.h),t.h],['.minute-select',String(+t.mi),t.mi]];
    for(const [c,...v] of want){const s=p.querySelector(c+' .byte-select-view');if(!s)return null;if(v.includes(norm(s.textContent)||norm(s.querySelector('input')?.value)))continue;
      const l=deep('.byte-select-option').filter(vis);if(!l.length){s.click();return null}const o=l.find(e=>v.includes(norm(e.textContent)));if(!o)return {error:'平台不让选这个时间'};o.click();return null}
    return 'ok'}`
};
const setWhen = (d, k, w) => d.poll(WHEN[k], [at(w)], 20000);

/* who：平台自己的登录记录里，哪一项写着是哪个号。只在这台电脑上比，用来认出同一个号加了两次，不联网、不碰页面。
   抖音、头条那一项是加密过的，一样就肯定是同一个号，不一样不敢说，所以只拦一样的。 */
const P = {
  dy: {
    name: '抖音', host: 'douyin.com', home: 'https://creator.douyin.com/',
    url: { video: 'https://creator.douyin.com/creator-micro/content/upload', image: 'https://creator.douyin.com/creator-micro/content/upload?default-tab=3' },
    loggedIn: has('sessionid', 'passport_assist_user'), who: [/^uid_tt$/, /^(\w{16,})$/],
    loginUrl: /^https:\/\/(passport\.douyin\.com|creator\.douyin\.com\/(login|creator-micro\/login|\?|$))/,
    doneUrl: /creator-micro\/content\/manage/, button: ['发布'],
    async fill(d, w) {
      if (w.kind === 'image') {
        await d.step('切到图文', () => d.clickText(['发布图文', '上传图文'], 6000), true);
        await d.step('放图片', () => d.files(['input[type=file][accept*="image"]'], w.files));
      } else await d.step('放视频', () => d.files(['input[name="upload-btn"]', 'input[type=file][accept*="video"]', 'input[type=file]'], w.files));
      await d.step('写标题', () => d.type(['input[placeholder*="作品标题"]', 'input[placeholder*="标题"]', '.semi-input'], w.title, 60000));
      await d.step('写正文', () => d.type(['.zone-container.editor-kit-container', '[contenteditable="true"]'], w.body, 20000, w.tags));
      const x = w.ex || {};
      return extras(d, [
        ['自主声明', x.state, () => d.radioBox(['请选择自主声明', '添加自主声明'], x.state)],
        ['位置', x.place, () => d.search('输入相关位置', x.place)],
        ['关联热点', x.hot, () => d.search('输入热点词', x.hot)],
        ['谁可以看', x.who, () => d.radio(x.who)],
        ['定时发布', x.when, async () => { await d.radio('定时发布'); await d.date(['input[placeholder="日期和时间"]', 'input[placeholder*="日期"]'], at(x.when).text); }],
        ['封面', w.cover, () => d.cover({ text: ['选择封面', '编辑封面', '设置竖封面', '选择竖封面', '上传竖封面', '修改封面', '更换封面'], box: '.dy-creator-content-modal-wrap,.semi-modal', tab: true }, w.cover)]
      ]);
    }
  },
  ks: {
    name: '快手', host: 'kuaishou.com', home: 'https://cp.kuaishou.com/profile',
    url: { video: 'https://cp.kuaishou.com/article/publish/video?tabType=1', image: 'https://cp.kuaishou.com/article/publish/video?tabType=2' },
    loggedIn: has('userId', 'kuaishou.web.cp.api_st'), who: [/^userId$/, /^(\d{3,})$/],
    loginUrl: /passport\.kuaishou\.com|kuaishou\.com\/(account\/)?login/,
    doneUrl: /article\/manage/, button: ['发布'],
    async fill(d, w) {
      if (w.kind === 'image') {
        await d.step('切到图集', () => d.clickText(['上传图文', '发布图文', '上传图集', '图文'], 6000), true);
        await d.step('放图片', () => d.files(['input[type=file][accept*="image"]'], w.files));
      } else await d.step('放视频', () => d.files(['#joyride-wrapper input[type="file"]', 'input[type=file][accept*="video"]', 'input[type=file]'], w.files));
      await d.step('写正文', () => d.type(['#work-description-edit', '[contenteditable="true"][placeholder*="描述"]', '[contenteditable="true"]'], w.text, 60000, w.tags));
      const x = w.ex || {}, names = { 含AI生成内容: ['含AI生成内容', '内容为AI生成'] }[x.state] || [x.state];
      return extras(d, [
        ['作者声明', x.state, () => d.pickIn('声明', '[class*="form-item"]', '.ant-select-selector', '.ant-select-item-option', names)],
        ['定时发布', x.when, async () => { await d.radio('定时发布'); await d.date(['input[placeholder*="日期时间"]', '.ant-picker input'], at(x.when).text + ':00'); }],
        ['封面', w.cover, () => d.cover({ open: ['[class*="_cover-full-editor"]', '[class*="_default-cover"]'], box: '.ant-modal', tab: true, ratio: '3:4' }, w.cover)]
      ]);
    }
  },
  sph: {
    // ext：不用软件里的窗口，用专用的 Edge 窗口；没有 Edge 或平台不认，就由用户在平时的浏览器里手动发。12-23 真机试过：扫码后平台说登录有效，它的后台网页仍把软件里的窗口退回登录页。
    // 我们不伪装成别的浏览器，所以改用真的 Edge。
    name: '视频号', ext: true, host: 'weixin.qq.com', home: 'https://channels.weixin.qq.com/platform',
    url: { video: 'https://channels.weixin.qq.com/platform/post/create', image: 'https://channels.weixin.qq.com/platform/post/finderNewLifeCreate' },
    // 视频号扫码后可能还要选是哪个视频号，这时已经有 sessionid 了，所以只看有没有真的进到后台
    loggedIn: has('sessionid'), inside: /channels\.weixin\.qq\.com\/platform/,
    // 问平台自己的接口「登录还有效吗」。300330 凭据无效，300334 被平台作废
    auth: '/cgi-bin/mmfinderassistant-bin/auth/auth_data', authBad: [300330, 300334],
    loginUrl: /channels\.weixin\.qq\.com\/login/,
    doneUrl: /platform\/post\/(list|finderNewLifePostList)/, button: ['发表'],
    async fill(d, w) {
      await d.step(w.kind === 'image' ? '放图片' : '放视频', () => d.files(w.kind === 'image' ? ['input[type=file][accept*="image"]'] : ['input[type=file][accept*="video"]', 'input[type=file]'], w.files, 40000));
      await d.step('写正文', () => d.type(['.post-desc-box .input-editor', '.input-editor', '[contenteditable]'], w.body, 60000, w.tags));
      const t = w.title.replace(/[，。、/,;:!?'"()[\]{}<>]/g, ' ').trim(), s = shortTitle(w.title);
      if (w.kind === 'image') await d.step('写标题', () => d.type(['input[placeholder*="标题"]'], cut(t, 22), 10000));
      else if (len(s) >= 6) await d.step('写短标题', () => d.type(['input[placeholder*="短标题"]', 'input[placeholder*="概括"]'], s, 10000), true);
      const x = w.ex || {};
      return extras(d, [
        ['视频标注', x.state, () => d.pick(['.post-with-mark-tag .select-display'], '.mark-tag-option .option-main', [x.state], '.post-with-mark-tag .select-display')],
        ['定时发表', x.when, () => setWhen(d, 'sph', x.when)],
        ['封面', w.cover, () => d.cover({ open: ['.vertical-cover-wrap', '.cover-preview-wrap'], box: '.weui-desktop-dialog', tab: true }, w.cover)]
      ], '', '发表');
    }
  },
  tt: {
    name: '今日头条', host: 'toutiao.com', home: 'https://mp.toutiao.com/profile_v4/index',
    url: { video: 'https://mp.toutiao.com/profile_v4/xigua/upload-video', image: 'https://mp.toutiao.com/profile_v4/weitoutiao/publish' },
    loggedIn: has('sessionid'), who: [/^uid_tt$/, /^(\w{16,})$/],
    loginUrl: /toutiao\.com\/(auth\/)?(page\/)?login|sso\.toutiao\.com/,
    doneUrl: /profile_v4\/(xigua\/content-manage|manage|weitoutiao(\?|$|\/list)|index)/, button: ['发布', '定时发布'],
    after: { video: '头条的视频还要你在页面里选一张封面，再点发布。' },
    async fill(d, w) {
      if (w.kind === 'image') {
        await d.step('写正文', () => d.type(['.ProseMirror', '[contenteditable="true"]'], w.text, 40000, w.tags, t => ` #${t}# `));
        await d.step('打开图片框', () => d.clickText(['图片'], 8000, 'button,[role=button]'));
        await d.step('放图片', () => d.files(['input[type=file][accept*="image"]', 'input[type=file]'], w.files, 15000));
        if (!await d.step('确认图片', () => d.click(['button[data-e2e="imageUploadConfirm-btn"]:not([disabled])'], 40000), true)) return '图片框要你点一下确定，再看看内容，然后点发布。';
      } else {
        await d.step('放视频', () => d.files(['.byte-upload input[type="file"]', '.video-form input[type="file"]', 'input[type=file]'], w.files));
        await d.step('写标题', () => d.type(['input[placeholder*="0～30"]', 'input[placeholder*="0-30"]', 'input[placeholder*="标题"]', 'input[placeholder*="字符"]'], cut(w.title, 30), 60000));
        await d.step('写简介', () => d.type(['textarea[placeholder*="简介"]', '[contenteditable="true"][placeholder*="简介"]'], w.body, 4000), true);
        const x = w.ex || {}, when = x.when ? `选好封面后，点上面的「帮我选时间」，再点页面里的「定时发布」。` : this.after.video;
        return extras(d, [['作品声明', x.state, () => d.check(x.state, '.byte-checkbox')]], when);
      }
    },
    // 头条的定时框里那个「定时发布」就是最后提交，所以只选好时间，由用户点
    when: (d, w) => setWhen(d, 'tt', w)
  },
  xhs: {
    name: '小红书', host: 'xiaohongshu.com', host2: 'rednote.com', home: 'https://creator.xiaohongshu.com/new/home', hand: true,
    url: { video: 'https://creator.xiaohongshu.com/publish/publish?target=video', image: 'https://creator.xiaohongshu.com/publish/publish?target=image' },
    // 境外手机号注册的账号，登录后可能被平台转到 rednote.com，跟着它走，不硬拉回来
    loggedIn: has('access-token-creator.xiaohongshu.com', 'access-token-creator.rednote.com', 'galaxy_creator_session_id'), inside: /creator\.(xiaohongshu|rednote)\.com\/(new|publish|creator|statistics)/, twin: /^creator\.(xiaohongshu|rednote)\.com$/,
    who: [/^x-user-id-creator\.(xiaohongshu|rednote)\.com$/, /^(\w{8,})$/],
    loginUrl: /(xiaohongshu|rednote)\.com\/([\w/-]*\/)?login/
  },
  x: {
    name: 'X', host: 'x.com', home: 'https://x.com/home', hand: true,
    url: { video: 'https://x.com/intent/post', image: 'https://x.com/intent/post' },
    open: w => 'https://x.com/intent/post?text=' + encodeURIComponent(w.text + (w.tags.length ? '\n' + w.tags.map(t => '#' + t).join(' ') : '')),
    loggedIn: has('auth_token'), who: [/^twid$/, /^"?u(?:=|%3D)(\d{3,})"?$/],
    loginUrl: /x\.com\/(i\/flow\/login|login)/
  },
  bili: {
    // edgeAlso：先在软件里的窗口登录和填写。万一平台像视频号那样把软件里的窗口退回登录页，就自动改用专用 Edge 窗口，不让用户反复扫码
    name: 'B站', host: 'bilibili.com', home: 'https://member.bilibili.com/platform/home', edgeAlso: true, only: 'video',
    url: { video: 'https://member.bilibili.com/platform/upload/video/frame' },
    loggedIn: has('SESSDATA'), who: [/^DedeUserID$/, /^([1-9]\d*)$/], inside: /member\.bilibili\.com\/platform/,
    loginUrl: /passport\.bilibili\.com/,
    // 投稿成功后网址不变，看页面上的字
    doneUrl: /platform\/upload-manager/, doneText: '^(稿件)?(投递|投稿)成功', button: ['立即投稿'],
    async fill(d, w) {
      const x = w.ex || {}, title = ['input[placeholder*="稿件标题"]'];
      await d.step('放视频', async () => {
        await d.files(['.bcc-upload input[type=file]:not([accept*="image"])', 'input[type=file][accept*="mp4"]', 'input[type=file]:not([accept*="image"])'], w.files);
        if (await d.find([...title, '.file-item-content-status'], 15000)) return;
        await d.filesByClick(['.upload-area', '.bcc-upload'], w.files);
      });
      await d.step('写标题', () => d.type(title, cut(w.title, 80), 60000));
      return extras(d, [
        ['分区', x.zone, () => d.pick(['.video-human-type .select-controller', '.video-human-type .select-container'], '.human-type-list [title],.human-type-list .drop-list-v2-item', [x.zone], '.video-human-type .select-item-cont-inserted,.video-human-type .select-container')],
        ['创作声明', x.from === '转载' ? '内容为转载' : x.state, () => d.pick(['input[placeholder*="创作声明"]', '.statement-content .bcc-select-input-wrap input'], '.statement-content li.bcc-option', [x.from === '转载' ? '内容为转载' : x.state], 'input[placeholder*="创作声明"],.statement-content .bcc-select-input-wrap input')],
        ['转载来源', x.from === '转载' && x.src, () => d.type(['.statement-source input', 'input[placeholder*="来源"]'], x.src, 5000)],
        ['禁止转载', x.from === '自制' && x.noRepost, () => d.check('内容为自制：未经作者允许，禁止转载', '.auth-content')],
        ['标签', w.tags.length, () => d.chips('input[placeholder*="标签"],.tag-container .input-instance input', '.label-item-v2-container', w.tags.slice(0, 10))],
        ['简介', w.body, () => d.type(['.desc-container .ql-editor', '.ql-editor'], w.body, 10000)],
        ['定时发布', x.when, () => setWhen(d, 'bili', x.when)],
        ['封面', w.cover, () => d.cover({ open: ['.cover-main .cover-empty', '.cover-main .cover-img .edit-text', '.cover-main .cover-img', '.cover-main'], box: '.cover-editor', after: '.videoup-confirm-modal' }, w.cover)]
      ], '填好了。等视频传完，核对一遍，再点「立即投稿」。', '「立即投稿」');
    }
  }
};
module.exports = P;
