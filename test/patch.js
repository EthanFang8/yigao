'use strict';
// 测试时把平台地址换成本机模拟网页。安装包里不会加载这个文件。
exports.patch = P => {
  const o = process.env.YIGAO_ORIGIN; const paths = { dy: 'creator-micro/content/upload', ks: 'article/publish/video', sph: 'platform/post/create', tt: 'profile_v4/publish', xhs: 'publish/publish', x: 'intent/post', bili: 'platform/upload/video/frame' };
  if (process.env.YIGAO_SPH_IN) delete P.sph.ext; // 只有测内嵌登录时才用
  for (const k in P) {
    const p = P[k], c = ({ xhs: 'galaxy_creator_session_id', x: 'auth_token', ks: 'userId' }[k] || 'sessionid') + '_' + k;
    p.host = new URL(o).hostname; delete p.host2; p.home = `${o}/${k}/home`; for (const t of Object.keys(p.url)) p.url[t] = `${o}/${k}/${paths[k]}?kind=${t}`;
    p.loginUrl = new RegExp(`/${k}/login`); if (p.auth) p.auth = `/${k}/auth`; if (p.inside) p.inside = new RegExp(`/${k}/(home|platform|publish)`); p.loggedIn = cs => cs.some(x => x.name === c);
    if (p.open) { const f = p.open; p.open = w => f(w).replace('https://x.com', `${o}/x`); }
  }
};

// 测试里不等 40 秒
if (process.env.YIGAO_LIMIT) exports.limit = +process.env.YIGAO_LIMIT;

// 更新测试：用同一套下载和校验代码，最后「运行安装程序」这一步只记下来，不真的装
if (process.env.YIGAO_UPDATE) {
  exports.updateConfig = process.env.YIGAO_UPDATE;
  exports.updater = () => { const { NsisUpdater } = require('electron-updater'); const u = new NsisUpdater(); u.doInstall = o => { require('fs').writeFileSync(process.env.YIGAO_UPDATE + '.ran', JSON.stringify({ file: u.installerPath, o })); return true; }; return u; };
}
