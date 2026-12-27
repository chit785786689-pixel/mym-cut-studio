'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const ffmpegEngine = require('./src/ffmpeg-engine');
const sfxGenerator = require('./src/sfx-generator');

let mainWindow = null;
let activeExportJob = null;

function createWindow() {
  const iconPath = path.join(__dirname, 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1120,
    minHeight: 720,
    title: 'MYM Cut Studio v2.0 Pro — Video Editor',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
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
      const mediaType = info.isImage ? 'image' : info.hasVideo ? 'video' : 'audio';
      let thumbnail = null;
      let waveform = [];

      if (mediaType === 'video') {
        const seekAt = info.duration > 1 ? Math.min(1.0, info.duration * 0.2) : 0;
        thumbnail = await ffmpegEngine.extractThumbnail(fp, seekAt);
      } else if (mediaType === 'image') {
        thumbnail = pathToFileURL(fp).href;
      }
      if (info.hasAudio) {
        waveform = await ffmpegEngine.extractWaveformPeaks(fp, 72);
      }

      results.push({
        ...info,
        type: mediaType,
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
            { name: 'Audio Files', extensions: ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'opus', 'webm'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        : kind === 'image'
        ? [
            { name: 'Image / Logo Files', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        : kind === 'video'
        ? [
            { name: 'Video Files', extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v', 'flv', 'wmv'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        : [
            {
              name: 'Media Files (Video, Audio, Image)',
              extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v', 'mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac', 'png', 'jpg', 'jpeg', 'webp']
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

  ipcMain.handle('voiceover:save', async (_event, payload) => {
    const voiceDir = path.join(app.getPath('userData'), 'voiceovers');
    fs.mkdirSync(voiceDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `VoiceOver_${stamp}.webm`;
    const filePath = path.join(voiceDir, fileName);

    const buf = Buffer.from(payload.base64, 'base64');
    fs.writeFileSync(filePath, buf);

    const probed = await inspectMediaFiles([filePath]);
    if (probed.length && !probed[0].error) {
      if (!probed[0].duration || probed[0].duration < 0.1) {
        probed[0].duration = Number(payload.durationSec) || 2;
      }
      return probed[0];
    }
    return {
      filePath,
      fileName,
      fileUrl: pathToFileURL(filePath).href,
      type: 'audio',
      duration: Number(payload.durationSec) || 2,
      hasAudio: true,
      waveform: []
    };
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

  ipcMain.handle('dialog:open-lut', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Import 3D LUT (.cube) / LUT ဖိုင်ထည့်မယ်',
      properties: ['openFile'],
      filters: [{ name: '3D LUT Cube File', extensions: ['cube'] }]
    });
    if (res.canceled || !res.filePaths.length) return null;
    const fp = res.filePaths[0];
    const content = fs.readFileSync(fp, 'utf8');
    return { filePath: fp, fileName: path.basename(fp), content };
  });

  ipcMain.handle('media:generate-proxy', async (_event, filePath) => {
    if (!filePath || !fs.existsSync(filePath)) {
      throw new Error('Source media file not found for proxy generation.');
    }
    const proxyDir = path.join(app.getPath('userData'), 'proxies');
    const proxyPath = await ffmpegEngine.generateProxy(filePath, proxyDir);
    return { proxyPath, proxyUrl: pathToFileURL(proxyPath).href };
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
    const labelMap = {
      mp4: 'MP4 Video',
      mov: 'QuickTime ProRes Master (.mov)',
      mkv: 'MKV Video',
      webm: 'WebM Video',
      gif: 'Animated GIF',
      mp3: 'MP3 Audio (320k)',
      wav: 'WAV Uncompressed Audio'
    };
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Media / ဖိုင်ထုတ်ယူမယ်',
      defaultPath: `mym-cut-export.${ext}`,
      filters: [{ name: labelMap[ext] || `${ext.toUpperCase()} File`, extensions: [ext] }]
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

  ipcMain.handle('sfx:get-asset', async (_event, sfxId) => {
    const sfxDir = path.join(app.getPath('userData'), 'sfx');
    const info = sfxGenerator.ensureSfxFile(sfxId, sfxDir);
    const waveform = await ffmpegEngine.extractWaveformPeaks(info.filePath, 48);
    return {
      filePath: info.filePath,
      fileName: info.fileName,
      fileUrl: pathToFileURL(info.filePath).href,
      type: 'audio',
      duration: info.duration,
      hasAudio: true,
      waveform: waveform.length ? waveform : [0.3, 0.9, 0.6, 0.4, 0.2]
    };
  });

  ipcMain.handle('dialog:save-snapshot', async (_event, payload) => {
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Thumbnail Snapshot / ပုံထုတ်သိမ်းမယ်',
      defaultPath: payload?.defaultName || 'mym-cut-thumbnail.png',
      filters: [
        { name: 'PNG Image', extensions: ['png'] },
        { name: 'JPEG Image', extensions: ['jpg', 'jpeg'] }
      ]
    });
    if (res.canceled || !res.filePath) return null;
    const cleanB64 = String(payload.base64 || '').replace(/^data:image\/\w+;base64,/, '');
    fs.writeFileSync(res.filePath, Buffer.from(cleanB64, 'base64'));
    return res.filePath;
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
