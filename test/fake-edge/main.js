'use strict';
// 测试时代替 Edge：一个只有空白窗口的小程序，管道和资料夹参数照样由软件给
const { app, BrowserWindow } = require('electron');
app.whenReady().then(() => new BrowserWindow({ width: 1000, height: 760 }).loadURL('about:blank'));
app.on('window-all-closed', () => app.quit());
