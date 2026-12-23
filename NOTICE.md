# 一稿：版权和来源

一稿是自由软件，按 GNU 通用公共许可证第 2 版（GPL-2.0-only）发布，全文见 LICENSE。
你可以使用、修改、再分发；分发时要一起提供源码，并保留这份说明。本软件不提供任何担保。

## 用到或参考的项目

- **MatrixMedia（矩媒）**，Copyright (C) lhl 及贡献者，GPL-2.0-only
  https://github.com/hanliang97/MatrixMedia
  `src/platforms.js` 里抖音、快手、视频号、头条的页面元素位置、作品列表地址和登录标记，参考并改写自该项目
  （版本 0.16.4，提交 c924357，2026-12-23 改写）。没有使用它隐藏自动化特征的部分。
  0.2.0 里视频号选定时的步骤、各平台换封面和选声明的位置、B站投稿页的位置，也参考并改写自该项目
  （提交 d8e5a10，2026-12-23 改写）。
- **social-auto-upload**，Copyright (c) 2023 dreammis，MIT
  https://github.com/dreammis/social-auto-upload
  参考了快手定时框的位置，没有复制代码。
- **ego-skills**，Copyright (c) 2026 NEE / ego-skills contributors，MIT
  https://github.com/terryso/ego-skills
  参考了它整理的 B站投稿页结构，没有复制代码。
- **QianFan-Sync**（https://github.com/DevilJie/QianFan-Sync）和 **fabu-cli**（https://github.com/lihuithe/fabu-cli）
  只用来核对头条、B站定时框长什么样，没有复制代码。
- **MultiPost Extension**，Apache-2.0
  https://github.com/leaperone/MultiPost-Extension
  只参考了各平台图文发布页的地址和流程，没有复制代码。
- **Electron**，MIT，https://github.com/electron/electron （许可证随安装目录附带）
- **electron-updater**，MIT，https://github.com/electron-userland/electron-builder

## 说明

- 和抖音、快手、视频号、小红书、今日头条、X、B站没有任何关系，名称只用来说明发到哪里。
- 软件只在你自己登录的页面里填写内容，不会替你点发布，不处理平台的验证，也不隐藏自己。
- 不收集、不上传任何使用数据。登录信息、草稿和记录只存在本机。检查更新时只访问本项目在 GitHub 的发布页。
- 请遵守各平台的规则，用账号发布的后果由使用者自己承担。
