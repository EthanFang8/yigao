'use strict';
// 一键更新。更新地址写在安装包里的 app-update.yml（package.json 的 build.publish）。
// 没填地址时没有这个文件，更新功能整个不出现，也不联网。
// Mac 上系统只让有苹果开发者签名的软件自己换自己。一稿没有，所以只查有没有新版，点了就打开下载页，由用户自己装。
const { app, shell } = require('electron');
const PAGE = 'https://github.com/EthanFang8/yigao/releases/latest';
const fs = require('fs'), path = require('path');
const notes = n => String(Array.isArray(n) ? n.map(x => x.note).join('\n') : n || '').replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n{2,}/g, '\n').trim().slice(0, 600);

module.exports = ({ send, busy, beforeInstall, test, mac }) => {
  const st = { on: false, s: 'none', version: '', notes: '', pct: 0, msg: '', self: !!mac };
  const push = o => { Object.assign(st, o); send('update', st); };
  const cfg = test?.updateConfig || path.join(process.resourcesPath, 'app-update.yml');
  if (!(app.isPackaged || test?.updateConfig) || !fs.existsSync(cfg)) return { state: () => st, check() {}, run() {}, stop() {} };
  const u = test ? test.updater() : require('electron-updater').autoUpdater;
  if (test) { u.forceDevUpdateConfig = true; u.updateConfigPath = cfg; }
  Object.assign(u, { autoDownload: false, autoInstallOnAppQuit: false, allowDowngrade: false, allowPrerelease: false, logger: null,
    requestHeaders: { 'x-user-staging-id': '' } }); // 不给服务器带设备编号
  st.on = true;
  u.on('error', () => {}); // 各步骤自己处理
  u.on('download-progress', p => push({ pct: Math.floor(p.percent) }));
  let working = false;
  async function check(manual) {
    if (working || ['down', 'ready'].includes(st.s)) return;
    working = true; if (manual) push({ s: 'check', msg: '' });
    try {
      const r = await u.checkForUpdates();
      if (r?.isUpdateAvailable) push({ s: 'has', version: r.updateInfo.version, notes: notes(r.updateInfo.releaseNotes), msg: '' });
      else push({ s: manual ? 'latest' : 'none' });
    } catch (e) {
      // 最新的公开版里没有 Mac 的文件，就是没有给 Mac 的新版，不是网络问题
      if (mac && e?.code === 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND') push({ s: manual ? 'latest' : 'none', msg: '' });
      else push(manual ? { s: 'none', msg: '没连上更新服务器，等会儿再试' } : { s: st.s === 'check' ? 'none' : st.s });
    }
    working = false;
  }
  async function run() {
    if (working || !st.version) return;
    if (mac) return shell.openExternal(PAGE);
    if (busy()) return push({ msg: '还有作品没发完，先发完或收工再更新' });
    working = true;
    if (st.s !== 'ready') {
      push({ s: 'down', pct: 0, msg: '' });
      // 下载完会核对校验码，对不上就报错并删掉，不会安装
      try { await u.downloadUpdate(); push({ s: 'ready', pct: 100 }); }
      catch (e) { working = false; return push({ s: 'has', msg: /checksum|sha512/i.test(e.message) ? '下载的文件不完整，已删掉，请再点一次' : '没下载成功，检查网络后再点一次' }); }
    }
    working = false;
    if (busy()) return push({ msg: '已下载好。发完手上的作品，再点一次就装' });
    if (!await beforeInstall()) return push({ msg: '已下载好。草稿或账号还没存上，存好了再点一次就装' });
    u.quitAndInstall(true, true);
  }
  const a = setTimeout(check, test ? 500 : 6000), b = setInterval(check, 6 * 3600e3);
  return { state: () => st, check: () => check(true), run, stop() { clearTimeout(a); clearInterval(b); } };
};
