const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  load: () => ipcRenderer.invoke('load'),
  save: (d) => ipcRenderer.invoke('save', d),
  imgSave: (n, u) => ipcRenderer.invoke('img-save', n, u),
  imgLoad: (n) => ipcRenderer.invoke('img-load', n),
  imgDelete: (n) => ipcRenderer.invoke('img-delete', n)
});
