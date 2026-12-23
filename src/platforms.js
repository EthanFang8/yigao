'use strict';
// 每个平台的地址、登录判断和填写步骤。
// 页面元素的位置参考了 MatrixMedia（GPL-2.0-only），见 NOTICE.md。
// X 和小红书没有 fill：只打开页面，不在页面里运行任何脚本，由用户自己粘贴、拖图、发布。
const len = s => [...String(s || '')].length;
const cut = (s, n) => [...String(s || '')].slice(0, n).join('');
const has = (...names) => cs => cs.some(c => names.includes(c.name) && c.value && (!c.expirationDate || c.expirationDate * 1000 > Date.now()));

// 抖音的附加项：用户选了才填。填不进去只提示手动补，不算失败
async function extras(d, x) {
  const miss = [], go = async (name, v, fn) => { if (v && !await d.step(name, fn, true)) miss.push(name); };
  await go('自主声明', x.state, () => d.radioBox(['请选择自主声明', '添加自主声明'], x.state));
  await go('位置', x.place, () => d.search('输入相关位置', x.place));
  await go('关联热点', x.hot, () => d.search('输入热点词', x.hot));
  await go('谁可以看', x.who, () => d.radio(x.who));
  await go('定时发布', x.when, async () => { await d.radio('定时发布'); await d.date(['input[placeholder="日期和时间"]', 'input[placeholder*="日期"]'], x.when.replace('T', ' ')); });
  return miss.length ? `主要内容填好了。${miss.join('、')}没填上，请在页面里手动补，再点发布。` : '';
}

const P = {
  dy: {
    name: '抖音', host: 'douyin.com', home: 'https://creator.douyin.com/',
    url: { video: 'https://creator.douyin.com/creator-micro/content/upload', image: 'https://creator.douyin.com/creator-micro/content/upload?default-tab=3' },
    loggedIn: has('sessionid', 'passport_assist_user'),
    loginUrl: /^https:\/\/(passport\.douyin\.com|creator\.douyin\.com\/(login|creator-micro\/login|\?|$))/,
    doneUrl: /creator-micro\/content\/manage/, button: ['发布'],
    async fill(d, w) {
      if (w.kind === 'image') {
        await d.step('切到图文', () => d.clickText(['发布图文', '上传图文'], 6000), true);
        await d.step('放图片', () => d.files(['input[type=file][accept*="image"]'], w.files));
      } else await d.step('放视频', () => d.files(['input[name="upload-btn"]', 'input[type=file][accept*="video"]', 'input[type=file]'], w.files));
      await d.step('写标题', () => d.type(['input[placeholder*="作品标题"]', 'input[placeholder*="标题"]', '.semi-input'], w.title, 60000));
      await d.step('写正文', () => d.type(['.zone-container.editor-kit-container', '[contenteditable="true"]'], w.body, 20000, w.tags));
      return extras(d, w.ex || {});
    }
  },
  ks: {
    name: '快手', host: 'kuaishou.com', home: 'https://cp.kuaishou.com/profile',
    url: { video: 'https://cp.kuaishou.com/article/publish/video?tabType=1', image: 'https://cp.kuaishou.com/article/publish/video?tabType=2' },
    loggedIn: has('userId', 'kuaishou.web.cp.api_st'),
    loginUrl: /passport\.kuaishou\.com|kuaishou\.com\/(account\/)?login/,
    doneUrl: /article\/manage/, button: ['发布'],
    async fill(d, w) {
      if (w.kind === 'image') {
        await d.step('切到图集', () => d.clickText(['上传图文', '发布图文', '上传图集', '图文'], 6000), true);
        await d.step('放图片', () => d.files(['input[type=file][accept*="image"]'], w.files));
      } else await d.step('放视频', () => d.files(['#joyride-wrapper input[type="file"]', 'input[type=file][accept*="video"]', 'input[type=file]'], w.files));
      await d.step('写正文', () => d.type(['#work-description-edit', '[contenteditable="true"][placeholder*="描述"]', '[contenteditable="true"]'], w.text, 60000, w.tags));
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
      const t = w.title.replace(/[，。、/,;:!?'"()[\]{}<>]/g, ' ').trim();
      if (w.kind === 'image') await d.step('写标题', () => d.type(['input[placeholder*="标题"]'], cut(t, 22), 10000));
      else if (len(t) >= 6) await d.step('写短标题', () => d.type(['input[placeholder*="短标题"]', 'input[placeholder*="概括"]'], cut(t, 16), 10000), true);
    }
  },
  tt: {
    name: '今日头条', host: 'toutiao.com', home: 'https://mp.toutiao.com/profile_v4/index',
    url: { video: 'https://mp.toutiao.com/profile_v4/xigua/upload-video', image: 'https://mp.toutiao.com/profile_v4/weitoutiao/publish' },
    loggedIn: has('sessionid'),
    loginUrl: /toutiao\.com\/(auth\/)?(page\/)?login|sso\.toutiao\.com/,
    doneUrl: /profile_v4\/(xigua\/content-manage|manage|weitoutiao(\?|$|\/list)|index)/, button: ['发布'],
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
      }
    }
  },
  xhs: {
    name: '小红书', host: 'xiaohongshu.com', host2: 'rednote.com', home: 'https://creator.xiaohongshu.com/new/home', hand: true,
    url: { video: 'https://creator.xiaohongshu.com/publish/publish?target=video', image: 'https://creator.xiaohongshu.com/publish/publish?target=image' },
    // 境外手机号注册的账号，登录后可能被平台转到 rednote.com，跟着它走，不硬拉回来
    loggedIn: has('access-token-creator.xiaohongshu.com', 'access-token-creator.rednote.com', 'galaxy_creator_session_id'), inside: /creator\.(xiaohongshu|rednote)\.com\/(new|publish|creator|statistics)/, twin: /^creator\.(xiaohongshu|rednote)\.com$/,
    loginUrl: /(xiaohongshu|rednote)\.com\/([\w/-]*\/)?login/
  },
  x: {
    name: 'X', host: 'x.com', home: 'https://x.com/home', hand: true,
    url: { video: 'https://x.com/intent/post', image: 'https://x.com/intent/post' },
    open: w => 'https://x.com/intent/post?text=' + encodeURIComponent(w.text + (w.tags.length ? '\n' + w.tags.map(t => '#' + t).join(' ') : '')),
    loggedIn: has('auth_token'),
    loginUrl: /x\.com\/(i\/flow\/login|login)/
  }
};
module.exports = P;
