'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = n => (...a) => ipcRenderer.invoke(n, ...a);
contextBridge.exposeInMainWorld('api', {
  load: call('load'), saveAgain: call('saveAgain'), flushed: call('flushed'), showBroken: call('showBroken'), showLatest: call('showLatest'), saveDraft: call('saveDraft'), openDraft: call('openDraft'), delDraft: call('delDraft'), savePrefs: call('savePrefs'), putCrop: call('putCrop'), when: call('when'), live: call('live'), pick: call('pick'), addPaths: files => ipcRenderer.invoke('addPaths', [...files].map(f => webUtils.getPathForFile(f)).filter(Boolean)),
  addPaths2: call('addPaths'), login: call('login'), loginDone: call('loginDone'), loginCancel: call('loginCancel'), rename: call('rename'), setSafe: call('setSafe'), removeAccount: call('removeAccount'),
  start: call('start'), show: call('show'), pane: call('pane'), mark: call('mark'), retry: call('retry'), finish: call('finish'), log: call('log'), zoom: call('zoom'), copy: call('copy'), force: call('force'), outside: call('outside'), music: call('music'), front: call('front'), edgeForget: call('edgeForget'), diag: call('diag'), failDiag: call('failDiag'), about: call('about'), upCheck: call('upCheck'), upRun: call('upRun'),
  drag: ids => ipcRenderer.send('drag', ids),
  on: (n, f) => { if (['jobs', 'login', 'accounts', 'update', 'flush', 'fails', 'unsaved', 'swap'].includes(n)) ipcRenderer.on(n, (_e, d) => f(d)); }
});
