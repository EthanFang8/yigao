'use strict';
// 在 Windows 上直接打包；在别的系统上用 electron-builder 自带的读取方式取出卸载程序，不需要 wine
if (process.platform !== 'win32') require('app-builder-lib/out/util/macosVersion').isMacOsCatalina = () => true;
const { build, Platform, Arch } = require('electron-builder');
// 更新地址在 package.json 的 build.publish。发布时把安装程序和 dist/latest.yml 一起放到发布页，少了 latest.yml 就没有一键更新
build({ config: process.env.YIGAO_CONFIG ? JSON.parse(process.env.YIGAO_CONFIG) : undefined, targets: Platform.WINDOWS.createTarget('nsis', Arch.x64), publish: 'never' }).then(f => console.log(f.join('\n'))).catch(e => { console.error(e); process.exit(1); });
