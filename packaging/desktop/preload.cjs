const {contextBridge} = require('electron');

contextBridge.exposeInMainWorld('livoxyDesktop', {
  isDesktop: true,
  platform: process.platform,
});
