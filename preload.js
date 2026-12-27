'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,

  checkFfmpeg: () => ipcRenderer.invoke('system:check-ffmpeg'),
  openMediaDialog: (kind) => ipcRenderer.invoke('dialog:open-media', kind),
  probeFiles: (filePaths) => ipcRenderer.invoke('media:probe-files', filePaths),
  saveVoiceOver: (payload) => ipcRenderer.invoke('voiceover:save', payload),
  getSfxAsset: (sfxId) => ipcRenderer.invoke('sfx:get-asset', sfxId),
  saveSnapshot: (payload) => ipcRenderer.invoke('dialog:save-snapshot', payload),

  getPathForFile: (file) => {
    if (webUtils && typeof webUtils.getPathForFile === 'function') {
      try {
        return webUtils.getPathForFile(file);
      } catch (_) {
        // Fallback below
      }
    }
    return file && file.path ? file.path : null;
  },

  openSrtDialog: () => ipcRenderer.invoke('dialog:open-srt'),
  saveSrtDialog: (content) => ipcRenderer.invoke('dialog:save-srt', content),
  openLutDialog: () => ipcRenderer.invoke('dialog:open-lut'),
  generateProxy: (filePath) => ipcRenderer.invoke('media:generate-proxy', filePath),
  saveProjectDialog: (projectJson) => ipcRenderer.invoke('dialog:save-project', projectJson),
  openProjectDialog: () => ipcRenderer.invoke('dialog:open-project'),
  chooseExportPath: (format) => ipcRenderer.invoke('dialog:choose-export', format),

  startExport: (spec) => ipcRenderer.invoke('export:start', spec),
  cancelExport: () => ipcRenderer.invoke('export:cancel'),
  onExportProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('export:progress', handler);
    return () => ipcRenderer.removeListener('export:progress', handler);
  },

  revealFile: (filePath) => ipcRenderer.invoke('shell:reveal-file', filePath)
});
