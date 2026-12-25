'use strict';
// 打包 Mac 版，只能在 Mac 上跑。一个 dmg 里两种芯片都有，用户不用挑。
// 我们没有苹果的付费开发者账号，所以用本地签名（ad-hoc）：苹果芯片不签名打不开，签了也只表示文件没被改过，
// 第一次打开还是要用户到「隐私与安全性」里放行。加固运行时要配合真正的开发者签名才有用，这里关掉。
const { build, Platform, Arch } = require('electron-builder');
const why = s => `一稿要读你选的图片和视频，才能放进平台的发布页。${s}`;
const config = {
  productName: '一稿', executableName: '一稿', // 只改 Mac 上看到的名字，资料文件夹还是 Yigao
  mac: {
    icon: 'build/icon.png', category: 'public.app-category.productivity', identity: '-', hardenedRuntime: false, artifactName: 'Yigao-${version}-Mac.${ext}',
    extendInfo: {
      // 平台页面放声音时，如果耳机的麦克风和喇叭是同一个设备，系统会来问麦克风。说清楚不给也行
      NSMicrophoneUsageDescription: '一稿用不到麦克风，点「不允许」就好。这是平台的网页要放声音时，系统顺带问的。', NSCameraUsageDescription: '一稿用不到摄像头，点「不允许」就好。',
      NSDesktopFolderUsageDescription: why('它们放在桌面上时需要这项权限。'), NSDocumentsFolderUsageDescription: why('它们放在「文稿」里时需要这项权限。'), NSDownloadsFolderUsageDescription: why('它们放在「下载」里时需要这项权限。'), NSRemovableVolumesUsageDescription: why('它们放在移动硬盘上时需要这项权限。'), NSNetworkVolumesUsageDescription: why('它们放在网络磁盘上时需要这项权限。') }
  },
  dmg: {
    title: '一稿', artifactName: 'Yigao-${version}-Mac.${ext}', iconSize: 92, iconTextSize: 13, backgroundColor: '#e9f3ff', window: { width: 560, height: 440 },
    contents: [{ x: 150, y: 120, type: 'file' }, { x: 410, y: 120, type: 'link', path: '/Applications' }, { x: 280, y: 280, type: 'file', path: 'docs/第一次打开看这里.txt' }]
  }
};
build({ config, targets: Platform.MAC.createTarget('dmg', Arch.universal), publish: 'never' }).then(f => console.log(f.join('\n'))).catch(e => { console.error(e); process.exit(1); });
