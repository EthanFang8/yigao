'use strict';
// 一键更新。更新地址写在安装包里的 app-update.yml（package.json 的 build.publish）。
// 没填地址时没有这个文件，更新功能整个不出现，也不联网。
const { app } = require('electron');
const fs = require('fs'), path = require('path');
const notes = n => String(Array.isArray(n) ? n.map(x => x.note).join('\n') : n || '').replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n{2,}/g, '\n').trim().slice(0, 600);

module.exports = ({ send, busy, beforeInstall, test }) => {
  const st = { on: false, s: 'none', version: '', notes: '', pct: 0, msg: '' };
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
  let working = false, asked = false, now = null; // asked 用户点过，正等着结果；now 正在查的这一次
  function check(manual) {
    if (['down', 'ready'].includes(st.s) || working && !now) return;
    if (manual) { asked = true; push({ s: 'check', msg: '' }); } // 后台正好在查，也马上说正在查，等同一次的结果，不再查一遍
    return now ||= look().finally(() => { now = null; });
  }
  async function look() {
    working = true;
    try {
      const r = await u.checkForUpdates();
      if (r?.isUpdateAvailable) push({ s: 'has', version: r.updateInfo.version, notes: notes(r.updateInfo.releaseNotes), msg: '' });
      else push({ s: asked ? 'latest' : 'none', msg: '' });
    } catch { push(asked ? { s: 'none', msg: '没连上更新服务器，等会儿再试' } : { s: st.s === 'check' ? 'none' : st.s }); }
    working = asked = false;
  }
  async function run() {
    if (now) await now; // 后台正好在查，等它查完接着更新，不能点了没反应
    if (working || !st.version) return;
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
  const a = setTimeout(() => check(), test ? 500 : 6000), b = setInterval(() => check(), 6 * 3600e3);
  return { state: () => st, check: () => check(true), run, stop() { clearTimeout(a); clearInterval(b); } };
};
