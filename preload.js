const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('estudio', {
  importar: () => ipcRenderer.invoke('importar'),
  exportar: clips => ipcRenderer.invoke('exportar', clips)
});
