'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const ffmpegEngine = require('./src/ffmpeg-engine');

let mainWindow = null;
let activeExportJob = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: 'MYM Cut Studio — Video Editor',
    backgroundColor: '#111315',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Minimal clean application menu
  const template = [
    {
      label: 'File',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function inspectMediaFiles(filePaths) {
  const results = [];
  for (const fp of filePaths) {
    if (!fp || !fs.existsSync(fp)) continue;
    try {
      const info = await ffmpegEngine.probeMedia(fp);
      const isVideo = info.hasVideo;
      let thumbnail = null;
      let waveform = [];

      if (isVideo) {
        const seekAt = info.duration > 1 ? Math.min(1.0, info.duration * 0.2) : 0;
        thumbnail = await ffmpegEngine.extractThumbnail(fp, seekAt);
      }
      if (info.hasAudio) {
        waveform = await ffmpegEngine.extractWaveformPeaks(fp, 72);
      }

      results.push({
        ...info,
        type: isVideo ? 'video' : 'audio',
        fileUrl: pathToFileURL(fp).href,
        thumbnail,
        waveform
      });
    } catch (err) {
      results.push({
        filePath: fp,
        fileName: path.basename(fp),
        error: err.message
      });
    }
  }
  return results;
}

function registerIpcHandlers() {
  ipcMain.handle('system:check-ffmpeg', async () => {
    return ffmpegEngine.checkFfmpegAvailable();
  });

  ipcMain.handle('dialog:open-media', async (_event, kind) => {
    const filters =
      kind === 'audio'
        ? [
            { name: 'Audio Files', extensions: ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'opus'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        : kind === 'video'
        ? [
            { name: 'Video Files', extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v', 'flv', 'wmv'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        : [
            {
              name: 'Media Files (Video & Audio)',
              extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v', 'mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac']
            },
            { name: 'All Files', extensions: ['*'] }
          ];

    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Media / ဖိုင်ထည့်မယ်',
      properties: ['openFile', 'multiSelections'],
      filters
    });
    if (res.canceled || !res.filePaths.length) return [];
    return inspectMediaFiles(res.filePaths);
  });

  ipcMain.handle('media:probe-files', async (_event, filePaths) => {
    if (!Array.isArray(filePaths)) return [];
    return inspectMediaFiles(filePaths);
  });

  ipcMain.handle('dialog:open-srt', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import SRT Subtitles / စာတန်းထိုးဖိုင်ထည့်မယ်',
      properties: ['openFile'],
      filters: [{ name: 'SubRip Subtitles', extensions: ['srt'] }]
    });
    if (res.canceled || !res.filePaths.length) return null;
    const content = fs.readFileSync(res.filePaths[0], 'utf8');
    return { filePath: res.filePaths[0], content };
  });

  ipcMain.handle('dialog:save-srt', async (_event, content) => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export SRT Subtitles / စာတန်းထိုးသိမ်းမယ်',
      defaultPath: 'subtitles.srt',
      filters: [{ name: 'SubRip Subtitles', extensions: ['srt'] }]
    });
    if (res.canceled || !res.filePath) return null;
    fs.writeFileSync(res.filePath, content, 'utf8');
    return res.filePath;
  });

  ipcMain.handle('dialog:save-project', async (_event, projectJson) => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Project / ပရောဂျက်သိမ်းမယ်',
      defaultPath: 'untitled-project.mymcut',
      filters: [{ name: 'MYM Cut Project', extensions: ['mymcut', 'json'] }]
    });
    if (res.canceled || !res.filePath) return null;
    fs.writeFileSync(res.filePath, JSON.stringify(projectJson, null, 2), 'utf8');
    return res.filePath;
  });

  ipcMain.handle('dialog:open-project', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Project / ပရောဂျက်ဖွင့်မယ်',
      properties: ['openFile'],
      filters: [{ name: 'MYM Cut Project', extensions: ['mymcut', 'json'] }]
    });
    if (res.canceled || !res.filePaths.length) return null;
    const raw = fs.readFileSync(res.filePaths[0], 'utf8');
    return { filePath: res.filePaths[0], data: JSON.parse(raw) };
  });

  ipcMain.handle('dialog:choose-export', async (_event, format) => {
    const ext = (format || 'mp4').toLowerCase();
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Video / ဗီဒီယိုထုတ်ယူမယ်',
      defaultPath: `mym-cut-export.${ext}`,
      filters: [{ name: `${ext.toUpperCase()} Video`, extensions: [ext] }]
    });
    if (res.canceled || !res.filePath) return null;
    return res.filePath;
  });

  ipcMain.handle('export:start', async (event, spec) => {
    if (activeExportJob) {
      throw new Error('An export job is already running.');
    }
    const job = ffmpegEngine.runExport(spec, (progress) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send('export:progress', progress);
      }
    });
    activeExportJob = job;
    try {
      const result = await job.promise;
      return result;
    } finally {
      activeExportJob = null;
    }
  });

  ipcMain.handle('export:cancel', async () => {
    if (activeExportJob) {
      activeExportJob.cancel();
      activeExportJob = null;
      return true;
    }
    return false;
  });

  ipcMain.handle('shell:reveal-file', async (_event, filePath) => {
    if (filePath && fs.existsSync(filePath)) {
      shell.showItemInFolder(filePath);
      return true;
    }
    return false;
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (activeExportJob) {
    activeExportJob.cancel();
  }
  if (process.platform !== 'darwin') app.quit();
});
