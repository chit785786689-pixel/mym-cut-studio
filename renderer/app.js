'use strict';

(() => {
  const api = window.electronAPI || null;
  const isDesktop = Boolean(api && api.isDesktop);

  const FILTER_PRESETS = [
    { id: 'none', name: 'Original / မူလ', swatch: 'linear-gradient(90deg,#475569,#94a3b8)', css: '' },
    { id: 'cinematic', name: 'Cinematic', swatch: 'linear-gradient(90deg,#1e3a5f,#d97706)', css: 'contrast(1.14) saturate(0.86) brightness(0.95)' },
    { id: 'warm', name: 'Warm / နွေး', swatch: 'linear-gradient(90deg,#b45309,#fbbf24)', css: 'sepia(0.22) saturate(1.18) brightness(1.03)' },
    { id: 'cool', name: 'Cool / အေး', swatch: 'linear-gradient(90deg,#0369a1,#38bdf8)', css: 'hue-rotate(12deg) saturate(1.06) brightness(0.98)' },
    { id: 'vintage', name: 'Vintage / ဟောင်း', swatch: 'linear-gradient(90deg,#78553a,#c4a484)', css: 'sepia(0.65) contrast(0.95) brightness(1.03)' },
    { id: 'bw', name: 'B&W / အဖြူအမည်း', swatch: 'linear-gradient(90deg,#111827,#e5e7eb)', css: 'grayscale(1) contrast(1.18)' },
    { id: 'vivid', name: 'Vivid / တောက်', swatch: 'linear-gradient(90deg,#059669,#f59e0b)', css: 'saturate(1.42) contrast(1.12)' },
    { id: 'fade', name: 'Fade / မှိန်', swatch: 'linear-gradient(90deg,#64748b,#cbd5e1)', css: 'contrast(0.85) brightness(1.08) saturate(0.85)' }
  ];

  const ASPECT_DIMENSIONS = {
    '16:9': { w: 1280, h: 720 },
    '9:16': { w: 720, h: 1280 },
    '1:1': { w: 900, h: 900 },
    '4:3': { w: 960, h: 720 }
  };

  let idCounter = 1;
  const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${idCounter++}`;

  // Core Application State
  const state = {
    projectName: 'Untitled Project',
    aspect: '16:9',
    lang: 'both',
    zoom: 60, // px per second
    playhead: 0,
    playing: false,
    masterVolume: 1.0,
    mediaLibrary: [], // { id, type:'video'|'audio', fileName, filePath, fileUrl, duration, width, height, fps, hasAudio, thumbnail, waveform }
    videoClips: [],   // ordered sequence on V1
    audioClips: [],   // positioned on A1
    textClips: [],    // positioned on T1
    selected: null,   // { type: 'video'|'audio'|'text', id }
    history: [],
    future: [],
    isExporting: false,
    lastExportPath: null
  };

  // Runtime HTML media element pools keyed by clip ID
  const videoPool = new Map();
  const audioPool = new Map();

  // DOM References
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const dom = {
    projectName: $('#project-name'),
    aspectSelect: $('#aspect-select'),
    langSelect: $('#lang-select'),
    ffmpegBadge: $('#ffmpeg-badge'),
    btnUndo: $('#btn-undo'),
    btnRedo: $('#btn-redo'),
    btnOpenProject: $('#btn-open-project'),
    btnSaveProject: $('#btn-save-project'),
    btnShortcuts: $('#btn-shortcuts'),
    btnExportOpen: $('#btn-export-open'),

    dropzone: $('#dropzone'),
    btnImportVideo: $('#btn-import-video'),
    btnImportAudio: $('#btn-import-audio'),
    browserFileInput: $('#browser-file-input'),
    mediaList: $('#media-list'),
    mediaCount: $('#media-count'),
    leftFilterGrid: $('#left-filter-grid'),
    btnAddTextTitle: $('#btn-add-text-title'),
    btnAddTextSub: $('#btn-add-text-sub'),
    btnAddTextLower: $('#btn-add-text-lower'),
    btnImportSrt: $('#btn-import-srt'),
    btnExportSrt: $('#btn-export-srt'),
    browserSrtInput: $('#browser-srt-input'),

    previewCanvas: $('#preview-canvas'),
    safeGuides: $('#safe-guides'),
    btnSafeGrid: $('#btn-safe-grid'),
    monitorResLabel: $('#monitor-res-label'),
    emptyStageOverlay: $('#empty-stage-overlay'),
    timecodeCurrent: $('#timecode-current'),
    timecodeTotal: $('#timecode-total'),
    btnPlayPause: $('#btn-play-pause'),
    btnJumpStart: $('#btn-jump-start'),
    btnJumpEnd: $('#btn-jump-end'),
    btnPrevFrame: $('#btn-prev-frame'),
    btnNextFrame: $('#btn-next-frame'),
    masterVolume: $('#master-volume'),

    // Inspector Video
    inspVideoEmpty: $('#insp-video-empty'),
    inspVideoControls: $('#insp-video-controls'),
    inspClipName: $('#insp-clip-name'),
    inspClipDur: $('#insp-clip-dur'),
    inpTrimIn: $('#inp-trim-in'),
    inpTrimOut: $('#inp-trim-out'),
    inpSpeed: $('#inp-speed'),
    valSpeed: $('#val-speed'),
    valRotation: $('#val-rotation'),
    btnRotCcw: $('#btn-rot-ccw'),
    btnRotCw: $('#btn-rot-cw'),
    btnFlipH: $('#btn-flip-h'),
    btnFlipV: $('#btn-flip-v'),
    btnResetCrop: $('#btn-reset-crop'),
    inpCropTop: $('#inp-crop-top'),
    inpCropBottom: $('#inp-crop-bottom'),
    inpCropLeft: $('#inp-crop-left'),
    inpCropRight: $('#inp-crop-right'),
    valCropTop: $('#val-crop-top'),
    valCropBottom: $('#val-crop-bottom'),
    valCropLeft: $('#val-crop-left'),
    valCropRight: $('#val-crop-right'),
    inpClipVol: $('#inp-clip-vol'),
    valClipVol: $('#val-clip-vol'),
    btnClipMute: $('#btn-clip-mute'),

    // Inspector Color
    inspColorEmpty: $('#insp-color-empty'),
    inspColorControls: $('#insp-color-controls'),
    inspFilterGrid: $('#insp-filter-grid'),
    btnResetColor: $('#btn-reset-color'),
    inpBrightness: $('#inp-brightness'),
    valBrightness: $('#val-brightness'),
    inpContrast: $('#inp-contrast'),
    valContrast: $('#val-contrast'),
    inpSaturation: $('#inp-saturation'),
    valSaturation: $('#val-saturation'),
    inpGamma: $('#inp-gamma'),
    valGamma: $('#val-gamma'),
    btnApplyColorAll: $('#btn-apply-color-all'),

    // Inspector Text
    inspTextEmpty: $('#insp-text-empty'),
    inspTextControls: $('#insp-text-controls'),
    btnQuickAddText: $('#btn-quick-add-text'),
    inpTextContent: $('#inp-text-content'),
    inpTextStart: $('#inp-text-start'),
    inpTextEnd: $('#inp-text-end'),
    inpTextSize: $('#inp-text-size'),
    valTextSize: $('#val-text-size'),
    inpTextColor: $('#inp-text-color'),
    inpTextStroke: $('#inp-text-stroke'),
    inpTextBg: $('#inp-text-bg'),
    inpTextBgOn: $('#inp-text-bg-on'),
    inpTextBold: $('#inp-text-bold'),
    inpTextX: $('#inp-text-x'),
    valTextX: $('#val-text-x'),
    inpTextY: $('#inp-text-y'),
    valTextY: $('#val-text-y'),
    inpTextFadeIn: $('#inp-text-fade-in'),
    inpTextFadeOut: $('#inp-text-fade-out'),

    // Inspector Audio
    inspAudioEmpty: $('#insp-audio-empty'),
    inspAudioControls: $('#insp-audio-controls'),
    inspAudioName: $('#insp-audio-name'),
    inpAudioStart: $('#inp-audio-start'),
    inpAudioIn: $('#inp-audio-in'),
    inpAudioOut: $('#inp-audio-out'),
    inpAudioVol: $('#inp-audio-vol'),
    valAudioVol: $('#val-audio-vol'),
    btnAudioMute: $('#btn-audio-mute'),
    inpAudioFadeIn: $('#inp-audio-fade-in'),
    inpAudioFadeOut: $('#inp-audio-fade-out'),

    // Timeline
    timelineScroll: $('#timeline-scroll'),
    timelineCanvas: $('#timeline-canvas'),
    rulerCanvas: $('#ruler-canvas'),
    trackText: $('#track-text'),
    trackVideo: $('#track-video'),
    trackAudio: $('#track-audio'),
    playhead: $('#playhead'),
    timelineZoom: $('#timeline-zoom'),
    btnZoomOut: $('#btn-zoom-out'),
    btnZoomIn: $('#btn-zoom-in'),
    btnZoomFit: $('#btn-zoom-fit'),
    btnTlSplit: $('#btn-tl-split'),
    btnTlAddText: $('#btn-tl-add-text'),
    btnTlDup: $('#btn-tl-dup'),
    btnTlMoveLeft: $('#btn-tl-move-left'),
    btnTlMoveRight: $('#btn-tl-move-right'),
    btnTlDelete: $('#btn-tl-delete'),

    // Export Modal
    exportModal: $('#export-modal'),
    btnExportClose: $('#btn-export-close'),
    btnExportCancel: $('#btn-export-cancel'),
    btnExportStart: $('#btn-export-start'),
    expFormat: $('#exp-format'),
    expRes: $('#exp-res'),
    expFps: $('#exp-fps'),
    expQuality: $('#exp-quality'),
    exportSummary: $('#export-summary'),
    exportProgressBox: $('#export-progress-box'),
    exportStatusText: $('#export-status-text'),
    exportPctText: $('#export-pct-text'),
    exportProgressBar: $('#export-progress-bar'),
    exportSpeedText: $('#export-speed-text'),
    exportDoneBox: $('#export-done-box'),
    exportDoneMsg: $('#export-done-msg'),
    btnRevealExport: $('#btn-reveal-export'),

    // Shortcuts & Toast
    shortcutsModal: $('#shortcuts-modal'),
    btnShortcutsClose: $('#btn-shortcuts-close'),
    toast: $('#toast')
  };

  const ctx = dom.previewCanvas.getContext('2d');

  // --- Utilities ---
  let toastTimer = null;
  function showToast(msg, duration = 2600) {
    dom.toast.textContent = msg;
    dom.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { dom.toast.hidden = true; }, duration);
  }

  function formatTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    const cs = Math.floor((s - Math.floor(s)) * 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  }

  function formatSrtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sc = Math.floor(s % 60);
    const ms = Math.round((s - Math.floor(s)) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  }

  function parseSrtTime(str) {
    const m = str.trim().match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
    if (!m) return 0;
    return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3], 10) + parseInt(m[4].padEnd(3, '0'), 10) / 1000;
  }

  function parseSrt(text) {
    const blocks = text.replace(/\r\n/g, '\n').trim().split(/\n\s*\n/);
    const items = [];
    for (const block of blocks) {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeLineIdx === -1) continue;
      const [startStr, endStr] = lines[timeLineIdx].split('-->');
      const start = parseSrtTime(startStr);
      const end = parseSrtTime(endStr);
      const content = lines.slice(timeLineIdx + 1).join('\n');
      if (content && end > start) {
        items.push({ start, end, text: content });
      }
    }
    return items;
  }

  function serializeSrt(textClips) {
    const sorted = [...textClips].sort((a, b) => a.start - b.start);
    return sorted
      .map((t, idx) => `${idx + 1}\n${formatSrtTime(t.start)} --> ${formatSrtTime(t.end)}\n${t.text}\n`)
      .join('\n');
  }

  function getMediaById(mediaId) {
    return state.mediaLibrary.find((m) => m.id === mediaId) || null;
  }

  function getClipDuration(clip) {
    const raw = Math.max(0.1, (clip.outPoint || 1) - (clip.inPoint || 0));
    const speed = Math.max(0.25, Math.min(4, clip.speed || 1));
    return raw / speed;
  }

  function getVideoTimelineLayout() {
    let cursor = 0;
    return state.videoClips.map((clip, index) => {
      const dur = getClipDuration(clip);
      const item = { clip, index, start: cursor, end: cursor + dur, duration: dur };
      cursor += dur;
      return item;
    });
  }

  function getTotalDuration() {
    const vLayout = getVideoTimelineLayout();
    let maxT = vLayout.length ? vLayout[vLayout.length - 1].end : 0;
    state.audioClips.forEach((a) => {
      const end = (a.startTime || 0) + Math.max(0.1, (a.outPoint || 1) - (a.inPoint || 0));
      if (end > maxT) maxT = end;
    });
    state.textClips.forEach((t) => {
      if (t.end > maxT) maxT = t.end;
    });
    return maxT;
  }

  // --- Undo / Redo History ---
  function snapshotState() {
    return JSON.stringify({
      videoClips: state.videoClips,
      audioClips: state.audioClips,
      textClips: state.textClips,
      selected: state.selected,
      aspect: state.aspect
    });
  }

  function pushHistory() {
    state.history.push(snapshotState());
    if (state.history.length > 40) state.history.shift();
    state.future = [];
    updateHistoryButtons();
  }

  function applySnapshot(snapStr) {
    const parsed = JSON.parse(snapStr);
    state.videoClips = parsed.videoClips || [];
    state.audioClips = parsed.audioClips || [];
    state.textClips = parsed.textClips || [];
    state.selected = parsed.selected || null;
    if (parsed.aspect) {
      state.aspect = parsed.aspect;
      dom.aspectSelect.value = state.aspect;
      applyCanvasDimensions();
    }
    syncMediaPools();
    renderAll();
  }

  function undo() {
    if (!state.history.length) return;
    state.future.push(snapshotState());
    applySnapshot(state.history.pop());
    updateHistoryButtons();
  }

  function redo() {
    if (!state.future.length) return;
    state.history.push(snapshotState());
    applySnapshot(state.future.pop());
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    dom.btnUndo.disabled = state.history.length === 0;
    dom.btnRedo.disabled = state.future.length === 0;
  }

  // --- Language i18n ---
  function applyLanguage(lang) {
    state.lang = lang;
    const dict = window.MYM_I18N || {};
    $$('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const entry = dict[key];
      if (entry && entry[lang]) {
        el.textContent = entry[lang];
      }
    });
  }

  // --- Canvas Aspect ---
  function applyCanvasDimensions() {
    const dim = ASPECT_DIMENSIONS[state.aspect] || ASPECT_DIMENSIONS['16:9'];
    dom.previewCanvas.width = dim.w;
    dom.previewCanvas.height = dim.h;
    dom.monitorResLabel.textContent = `${dim.w} × ${dim.h}`;
    renderPreviewFrame();
  }

  // --- Media Pool Sync ---
  function syncMediaPools() {
    const activeVideoIds = new Set(state.videoClips.map((c) => c.id));
    for (const [cid, el] of videoPool.entries()) {
      if (!activeVideoIds.has(cid)) {
        el.pause();
        el.removeAttribute('src');
        el.load();
        videoPool.delete(cid);
      }
    }
    state.videoClips.forEach((clip) => {
      if (!videoPool.has(clip.id)) {
        const media = getMediaById(clip.mediaId);
        if (media && media.fileUrl) {
          const v = document.createElement('video');
          v.src = media.fileUrl;
          v.preload = 'auto';
          v.playsInline = true;
          v.crossOrigin = 'anonymous';
          v.addEventListener('loadeddata', () => {
            if (!state.playing) renderPreviewFrame();
          });
          videoPool.set(clip.id, v);
        }
      }
    });

    const activeAudioIds = new Set(state.audioClips.map((c) => c.id));
    for (const [aid, el] of audioPool.entries()) {
      if (!activeAudioIds.has(aid)) {
        el.pause();
        el.removeAttribute('src');
        el.load();
        audioPool.delete(aid);
      }
    }
    state.audioClips.forEach((ac) => {
      if (!audioPool.has(ac.id)) {
        const media = getMediaById(ac.mediaId);
        if (media && media.fileUrl) {
          const a = document.createElement('audio');
          a.src = media.fileUrl;
          a.preload = 'auto';
          audioPool.set(ac.id, a);
        }
      }
    });
  }

  // --- Media Import (Desktop FFprobe + Browser Fallback) ---
  async function importMediaViaDialog(kind) {
    if (isDesktop) {
      showToast('ဖိုင်စစ်ဆေးနေပါတယ် / Probing media...');
      const items = await api.openMediaDialog(kind);
      ingestDesktopMediaItems(items);
    } else {
      dom.browserFileInput.accept = kind === 'audio' ? 'audio/*' : kind === 'video' ? 'video/*' : 'video/*,audio/*';
      dom.browserFileInput.click();
    }
  }

  function ingestDesktopMediaItems(items) {
    if (!items || !items.length) return;
    let addedCount = 0;
    for (const item of items) {
      if (item.error) {
        showToast(`Error: ${item.fileName} — ${item.error}`, 4000);
        continue;
      }
      const asset = {
        id: uid('media'),
        type: item.type || (item.hasVideo ? 'video' : 'audio'),
        fileName: item.fileName,
        filePath: item.filePath,
        fileUrl: item.fileUrl,
        duration: item.duration || 5,
        width: item.width || 1280,
        height: item.height || 720,
        fps: item.fps || 30,
        hasAudio: item.hasAudio !== false,
        thumbnail: item.thumbnail || null,
        waveform: item.waveform || []
      };
      state.mediaLibrary.push(asset);
      addedCount++;
      // Auto-add first video or audio straight to timeline for immediate editing
      if (asset.type === 'video' && state.videoClips.length === 0) {
        addMediaToTimeline(asset.id);
      }
    }
    renderMediaLibrary();
    if (addedCount > 0) {
      showToast(`${addedCount} ဖိုင် ထည့်ပြီးပါပြီ / Imported ${addedCount} file(s)`);
    }
  }

  async function ingestBrowserFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    if (isDesktop) {
      const paths = files.map((f) => api.getPathForFile(f)).filter(Boolean);
      if (paths.length) {
        showToast('ဖိုင်စစ်ဆေးနေပါတယ် / Probing dropped files...');
        const items = await api.probeFiles(paths);
        ingestDesktopMediaItems(items);
        return;
      }
    }

    // Browser fallback probing via HTML5 video/audio elements
    for (const file of files) {
      const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name);
      const url = URL.createObjectURL(file);
      try {
        const meta = await probeBrowserMedia(url, isAudio);
        const asset = {
          id: uid('media'),
          type: isAudio ? 'audio' : 'video',
          fileName: file.name,
          filePath: null,
          fileUrl: url,
          duration: meta.duration || 5,
          width: meta.width || 1280,
          height: meta.height || 720,
          fps: 30,
          hasAudio: true,
          thumbnail: meta.thumbnail,
          waveform: Array.from({ length: 48 }, (_, i) => 0.25 + 0.65 * Math.abs(Math.sin(i * 0.55)))
        };
        state.mediaLibrary.push(asset);
        if (asset.type === 'video' && state.videoClips.length === 0) {
          addMediaToTimeline(asset.id);
        }
      } catch (err) {
        showToast(`Could not load ${file.name}`);
      }
    }
    renderMediaLibrary();
  }

  function probeBrowserMedia(url, isAudio) {
    return new Promise((resolve, reject) => {
      const el = document.createElement(isAudio ? 'audio' : 'video');
      el.preload = 'metadata';
      el.muted = true;
      el.src = url;
      el.onloadedmetadata = () => {
        const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 5;
        if (isAudio) {
          resolve({ duration, width: 0, height: 0, thumbnail: null });
          return;
        }
        el.currentTime = Math.min(0.4, duration * 0.2);
      };
      el.onseeked = () => {
        if (isAudio) return;
        const c = document.createElement('canvas');
        c.width = 200;
        c.height = Math.max(80, Math.round((el.videoHeight / (el.videoWidth || 1)) * 200));
        c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
        resolve({
          duration: el.duration || 5,
          width: el.videoWidth || 1280,
          height: el.videoHeight || 720,
          thumbnail: c.toDataURL('image/jpeg', 0.72)
        });
      };
      el.onerror = reject;
    });
  }

  // --- Add Clips to Timeline ---
  function createDefaultFilter() {
    return { preset: 'none', brightness: 0, contrast: 0, saturation: 100, gamma: 1.0 };
  }

  function addMediaToTimeline(mediaId) {
    const media = getMediaById(mediaId);
    if (!media) return;
    pushHistory();

    if (media.type === 'video') {
      const clip = {
        id: uid('vclip'),
        mediaId: media.id,
        name: media.fileName,
        inPoint: 0,
        outPoint: media.duration,
        duration: media.duration,
        speed: 1.0,
        rotation: 0,
        flipH: false,
        flipV: false,
        crop: { top: 0, bottom: 0, left: 0, right: 0 },
        volume: 1.0,
        mute: false,
        filter: createDefaultFilter()
      };
      state.videoClips.push(clip);
      state.selected = { type: 'video', id: clip.id };
      switchInspectorTab('video');
    } else {
      const ac = {
        id: uid('aclip'),
        mediaId: media.id,
        name: media.fileName,
        startTime: Math.max(0, state.playhead),
        inPoint: 0,
        outPoint: media.duration,
        duration: media.duration,
        volume: 0.8,
        mute: false,
        fadeIn: 0.5,
        fadeOut: 0.8
      };
      state.audioClips.push(ac);
      state.selected = { type: 'audio', id: ac.id };
      switchInspectorTab('audio');
    }

    syncMediaPools();
    renderAll();
  }

  function addTextOverlay(preset = 'subtitle') {
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((start + 4.0).toFixed(2));

    const templates = {
      title: {
        text: 'MYM Cut Studio',
        fontSize: 64,
        color: '#ffffff',
        strokeColor: '#000000',
        bgColor: '#000000',
        bgEnabled: false,
        bold: true,
        x: 50,
        y: 48
      },
      subtitle: {
        text: 'မင်္ဂလာပါ — Subtitle Sample',
        fontSize: 40,
        color: '#ffffff',
        strokeColor: '#000000',
        bgColor: '#000000',
        bgEnabled: true,
        bold: true,
        x: 50,
        y: 86
      },
      lower: {
        text: 'နည်းပညာ / Tech Review',
        fontSize: 34,
        color: '#111111',
        strokeColor: '#000000',
        bgColor: '#e5a00d',
        bgEnabled: true,
        bold: true,
        x: 28,
        y: 84
      }
    };

    const t = templates[preset] || templates.subtitle;
    const item = {
      id: uid('tclip'),
      start,
      end,
      text: t.text,
      fontSize: t.fontSize,
      color: t.color,
      strokeColor: t.strokeColor,
      bgColor: t.bgColor,
      bgEnabled: t.bgEnabled,
      bold: t.bold,
      x: t.x,
      y: t.y,
      fadeIn: 0,
      fadeOut: 0
    };

    state.textClips.push(item);
    state.selected = { type: 'text', id: item.id };
    switchInspectorTab('text');
    renderAll();
  }

  // --- Timeline Operations (Split, Duplicate, Move, Delete) ---
  function splitSelectedOrActiveVideo() {
    const layout = getVideoTimelineLayout();
    const t = state.playhead;
    const hit = layout.find((item) => t > item.start + 0.1 && t < item.end - 0.1);
    if (!hit) {
      showToast('ဖြတ်ရန် Playhead ကို ဗီဒီယိုကလစ် အလယ်တစ်နေရာမှာ ထားပါ / Move playhead inside a clip');
      return;
    }

    pushHistory();
    const { clip, index, start } = hit;
    const localTimelineOffset = t - start;
    const speed = clip.speed || 1;
    const splitSourceTime = clip.inPoint + localTimelineOffset * speed;

    const firstHalf = {
      ...JSON.parse(JSON.stringify(clip)),
      outPoint: Number(splitSourceTime.toFixed(3))
    };
    const secondHalf = {
      ...JSON.parse(JSON.stringify(clip)),
      id: uid('vclip'),
      inPoint: Number(splitSourceTime.toFixed(3))
    };

    state.videoClips.splice(index, 1, firstHalf, secondHalf);
    state.selected = { type: 'video', id: secondHalf.id };
    syncMediaPools();
    renderAll();
    showToast('ဗီဒီယို ဖြတ်ပြီးပါပြီ / Clip split at playhead');
  }

  function duplicateSelected() {
    if (!state.selected) return;
    pushHistory();
    const { type, id } = state.selected;
    if (type === 'video') {
      const idx = state.videoClips.findIndex((c) => c.id === id);
      if (idx === -1) return;
      const copy = { ...JSON.parse(JSON.stringify(state.videoClips[idx])), id: uid('vclip') };
      state.videoClips.splice(idx + 1, 0, copy);
      state.selected = { type: 'video', id: copy.id };
      syncMediaPools();
    } else if (type === 'text') {
      const orig = state.textClips.find((c) => c.id === id);
      if (!orig) return;
      const dur = orig.end - orig.start;
      const copy = { ...JSON.parse(JSON.stringify(orig)), id: uid('tclip'), start: orig.end + 0.1, end: orig.end + 0.1 + dur };
      state.textClips.push(copy);
      state.selected = { type: 'text', id: copy.id };
    } else if (type === 'audio') {
      const orig = state.audioClips.find((c) => c.id === id);
      if (!orig) return;
      const dur = orig.outPoint - orig.inPoint;
      const copy = { ...JSON.parse(JSON.stringify(orig)), id: uid('aclip'), startTime: orig.startTime + dur };
      state.audioClips.push(copy);
      state.selected = { type: 'audio', id: copy.id };
      syncMediaPools();
    }
    renderAll();
  }

  function moveSelectedVideoClip(dir) {
    if (!state.selected || state.selected.type !== 'video') return;
    const idx = state.videoClips.findIndex((c) => c.id === state.selected.id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= state.videoClips.length) return;
    pushHistory();
    const [item] = state.videoClips.splice(idx, 1);
    state.videoClips.splice(target, 0, item);
    renderAll();
  }

  function deleteSelected() {
    if (!state.selected) return;
    pushHistory();
    const { type, id } = state.selected;
    if (type === 'video') {
      state.videoClips = state.videoClips.filter((c) => c.id !== id);
    } else if (type === 'text') {
      state.textClips = state.textClips.filter((c) => c.id !== id);
    } else if (type === 'audio') {
      state.audioClips = state.audioClips.filter((c) => c.id !== id);
    }
    state.selected = null;
    syncMediaPools();
    renderAll();
  }

  // --- Preview Compositor ---
  function buildCssFilter(filterObj) {
    const f = filterObj || {};
    const parts = [];
    const preset = FILTER_PRESETS.find((p) => p.id === (f.preset || 'none'));
    if (preset && preset.css) parts.push(preset.css);

    const b = Number(f.brightness || 0);
    const c = Number(f.contrast || 0);
    const s = f.saturation !== undefined ? Number(f.saturation) : 100;
    const g = f.gamma !== undefined ? Number(f.gamma) : 1;

    const effBrightness = Math.max(0.1, (1 + b / 100) * Math.pow(g, 0.35));
    const effContrast = Math.max(0.1, 1 + c / 100);
    const effSat = Math.max(0, s / 100);

    if (Math.abs(effBrightness - 1) > 0.01) parts.push(`brightness(${effBrightness.toFixed(2)})`);
    if (Math.abs(effContrast - 1) > 0.01) parts.push(`contrast(${effContrast.toFixed(2)})`);
    if (Math.abs(effSat - 1) > 0.01) parts.push(`saturate(${effSat.toFixed(2)})`);
    return parts.join(' ') || 'none';
  }

  function drawTextItemOnContext(targetCtx, item, canvasW, canvasH, currentTime) {
    const lines = String(item.text || '').split('\n');
    if (!lines.length || !item.text.trim()) return null;

    let alpha = 1;
    if (currentTime !== null) {
      const fi = Number(item.fadeIn || 0);
      const fo = Number(item.fadeOut || 0);
      if (fi > 0.01 && currentTime - item.start < fi) {
        alpha = Math.max(0, Math.min(1, (currentTime - item.start) / fi));
      }
      if (fo > 0.01 && item.end - currentTime < fo) {
        alpha = Math.min(alpha, Math.max(0, (item.end - currentTime) / fo));
      }
    }

    const scale = canvasH / 720;
    const fontSize = Math.round((item.fontSize || 42) * scale);
    const lineHeight = Math.round(fontSize * 1.38);
    const cx = (Number(item.x ?? 50) / 100) * canvasW;
    const cy = (Number(item.y ?? 84) / 100) * canvasH;

    targetCtx.save();
    targetCtx.globalAlpha = alpha;
    targetCtx.font = `${item.bold ? '700 ' : '500 '}${fontSize}px "Noto Sans Myanmar", "Inter", sans-serif`;
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';

    let maxLineW = 0;
    lines.forEach((line) => {
      const w = targetCtx.measureText(line).width;
      if (w > maxLineW) maxLineW = w;
    });

    const padX = Math.round(22 * scale);
    const padY = Math.round(12 * scale);
    const boxW = maxLineW + padX * 2;
    const boxH = lines.length * lineHeight + padY * 2;
    const boxX = cx - boxW / 2;
    const boxY = cy - boxH / 2;

    if (item.bgEnabled) {
      targetCtx.fillStyle = hexToRgba(item.bgColor || '#000000', 0.78);
      roundRect(targetCtx, boxX, boxY, boxW, boxH, Math.round(10 * scale));
      targetCtx.fill();
    }

    targetCtx.lineJoin = 'round';
    targetCtx.lineWidth = Math.max(2, Math.round(fontSize * 0.1));
    targetCtx.strokeStyle = item.strokeColor || '#000000';
    targetCtx.fillStyle = item.color || '#ffffff';

    const firstY = cy - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, idx) => {
      const ly = firstY + idx * lineHeight;
      if (!item.bgEnabled || item.strokeColor) {
        targetCtx.strokeText(line, cx, ly);
      }
      targetCtx.fillText(line, cx, ly);
    });

    targetCtx.restore();
    return { x: boxX, y: boxY, w: boxW, h: boxH };
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#000000').replace('#', '');
    const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  let activeTextHitboxes = [];

  function renderPreviewFrame() {
    const cw = dom.previewCanvas.width;
    const ch = dom.previewCanvas.height;
    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cw, ch);

    const layout = getVideoTimelineLayout();
    dom.emptyStageOverlay.style.display = (state.videoClips.length || state.textClips.length) ? 'none' : 'flex';

    const active = layout.find((item) => state.playhead >= item.start && state.playhead < item.end)
      || (layout.length && Math.abs(state.playhead - layout[layout.length - 1].end) < 0.05 ? layout[layout.length - 1] : null);

    if (active) {
      const { clip, start } = active;
      const v = videoPool.get(clip.id);
      if (v && v.readyState >= 2) {
        const vw = v.videoWidth || 1280;
        const vh = v.videoHeight || 720;
        const crop = clip.crop || {};
        const cL = ((crop.left || 0) / 100) * vw;
        const cR = ((crop.right || 0) / 100) * vw;
        const cT = ((crop.top || 0) / 100) * vh;
        const cB = ((crop.bottom || 0) / 100) * vh;
        const sx = cL;
        const sy = cT;
        const sw = Math.max(10, vw - cL - cR);
        const sh = Math.max(10, vh - cT - cB);

        const rot = ((clip.rotation || 0) % 360 + 360) % 360;
        const swapped = rot === 90 || rot === 270;
        const effW = swapped ? sh : sw;
        const effH = swapped ? sw : sh;
        const scale = Math.min(cw / effW, ch / effH);
        const drawW = sw * scale;
        const drawH = sh * scale;

        ctx.save();
        ctx.filter = buildCssFilter(clip.filter);
        ctx.translate(cw / 2, ch / 2);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.scale(clip.flipH ? -1 : 1, clip.flipV ? -1 : 1);
        ctx.drawImage(v, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    }

    // Draw active Text/Subtitle Overlays
    activeTextHitboxes = [];
    const t = state.playhead;
    state.textClips.forEach((tc) => {
      if (t >= tc.start && t <= tc.end) {
        const box = drawTextItemOnContext(ctx, tc, cw, ch, t);
        if (box) {
          activeTextHitboxes.push({ id: tc.id, box });
          if (state.selected && state.selected.type === 'text' && state.selected.id === tc.id) {
            ctx.save();
            ctx.strokeStyle = '#e5a00d';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(box.x - 4, box.y - 4, box.w + 8, box.h + 8);
            ctx.restore();
          }
        }
      }
    });

    ctx.restore();
  }

  // --- Playback Engine ---
  let rafId = null;
  let lastFrameTs = 0;

  function seekTo(timeSec) {
    const total = getTotalDuration();
    state.playhead = Math.max(0, Math.min(Math.max(total, 0), Number(timeSec) || 0));
    syncMediaElementsToPlayhead(true);
    updatePlayheadUI();
    renderPreviewFrame();
  }

  function syncMediaElementsToPlayhead(forceSeek = false) {
    const t = state.playhead;
    const layout = getVideoTimelineLayout();
    const active = layout.find((item) => t >= item.start && t < item.end) || null;

    for (const item of layout) {
      const v = videoPool.get(item.clip.id);
      if (!v) continue;
      if (active && item.clip.id === active.clip.id) {
        const speed = item.clip.speed || 1;
        const targetSrcTime = item.clip.inPoint + (t - item.start) * speed;
        v.playbackRate = Math.max(0.25, Math.min(4, speed));
        v.muted = Boolean(item.clip.mute) || state.masterVolume === 0;
        v.volume = Math.max(0, Math.min(1, (item.clip.volume ?? 1) * state.masterVolume));

        if (forceSeek || Math.abs(v.currentTime - targetSrcTime) > 0.25) {
          try { v.currentTime = Math.min(v.duration || targetSrcTime, Math.max(0, targetSrcTime)); } catch (_) {}
        }
        if (state.playing && v.paused) {
          v.play().catch(() => {});
        } else if (!state.playing && !v.paused) {
          v.pause();
        }
      } else {
        if (!v.paused) v.pause();
      }
    }

    // Sync Audio Track A1
    for (const ac of state.audioClips) {
      const a = audioPool.get(ac.id);
      if (!a) continue;
      const clipDur = Math.max(0.1, ac.outPoint - ac.inPoint);
      const acStart = ac.startTime || 0;
      const acEnd = acStart + clipDur;

      if (t >= acStart && t < acEnd) {
        const localT = t - acStart;
        const targetSrc = ac.inPoint + localT;
        let fadeMult = 1;
        if (ac.fadeIn > 0.01 && localT < ac.fadeIn) fadeMult = Math.min(fadeMult, localT / ac.fadeIn);
        if (ac.fadeOut > 0.01 && clipDur - localT < ac.fadeOut) fadeMult = Math.min(fadeMult, (clipDur - localT) / ac.fadeOut);

        a.muted = Boolean(ac.mute) || state.masterVolume === 0;
        a.volume = Math.max(0, Math.min(1, (ac.volume ?? 0.8) * state.masterVolume * Math.max(0, fadeMult)));
        if (forceSeek || Math.abs(a.currentTime - targetSrc) > 0.25) {
          try { a.currentTime = Math.min(a.duration || targetSrc, Math.max(0, targetSrc)); } catch (_) {}
        }
        if (state.playing && a.paused) {
          a.play().catch(() => {});
        } else if (!state.playing && !a.paused) {
          a.pause();
        }
      } else {
        if (!a.paused) a.pause();
      }
    }
  }

  function startPlayback() {
    const total = getTotalDuration();
    if (total <= 0) {
      showToast('Timeline မှာ ဗီဒီယို မရှိသေးပါ / Timeline is empty');
      return;
    }
    if (state.playhead >= total - 0.04) {
      state.playhead = 0;
    }
    state.playing = true;
    dom.btnPlayPause.textContent = '⏸';
    lastFrameTs = performance.now();
    syncMediaElementsToPlayhead(true);
    rafId = requestAnimationFrame(playbackLoop);
  }

  function pausePlayback() {
    state.playing = false;
    dom.btnPlayPause.textContent = '▶';
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    for (const v of videoPool.values()) v.pause();
    for (const a of audioPool.values()) a.pause();
    renderPreviewFrame();
  }

  function playbackLoop(now) {
    if (!state.playing) return;
    const dt = Math.min(0.1, (now - lastFrameTs) / 1000);
    lastFrameTs = now;
    const total = getTotalDuration();
    state.playhead += dt;
    if (state.playhead >= total) {
      state.playhead = total;
      pausePlayback();
      updatePlayheadUI();
      renderPreviewFrame();
      return;
    }
    syncMediaElementsToPlayhead(false);
    updatePlayheadUI();
    renderPreviewFrame();
    rafId = requestAnimationFrame(playbackLoop);
  }

  // --- UI Renderers ---
  function renderMediaLibrary() {
    dom.mediaCount.textContent = String(state.mediaLibrary.length);
    if (!state.mediaLibrary.length) {
      dom.mediaList.innerHTML = `<div class="empty-hint">${(window.MYM_I18N.emptyMedia[state.lang] || '')}</div>`;
      return;
    }
    dom.mediaList.innerHTML = '';
    state.mediaLibrary.forEach((m) => {
      const row = document.createElement('div');
      row.className = 'media-item';
      row.innerHTML = `
        <div class="media-thumb">${m.thumbnail ? `<img src="${m.thumbnail}" alt="">` : (m.type === 'audio' ? '♫' : '🎬')}</div>
        <div class="media-info">
          <div class="media-name" title="${escapeHtml(m.fileName)}">${escapeHtml(m.fileName)}</div>
          <div class="media-meta">${m.type.toUpperCase()} • ${formatTime(m.duration)}${m.width ? ` • ${m.width}×${m.height}` : ''}</div>
        </div>
        <button class="media-add-btn" title="Add to Timeline">+</button>
      `;
      row.querySelector('.media-add-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        addMediaToTimeline(m.id);
      });
      row.addEventListener('dblclick', () => addMediaToTimeline(m.id));
      dom.mediaList.appendChild(row);
    });
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderFilterPresetGrids() {
    const selectedVideo = getSelectedVideoClip();
    const activePreset = selectedVideo ? (selectedVideo.filter?.preset || 'none') : null;

    [dom.leftFilterGrid, dom.inspFilterGrid].forEach((container) => {
      container.innerHTML = '';
      FILTER_PRESETS.forEach((p) => {
        const btn = document.createElement('button');
        btn.className = `preset-btn${activePreset === p.id ? ' active' : ''}`;
        btn.innerHTML = `<span class="preset-swatch" style="background:${p.swatch}"></span><span>${p.name}</span>`;
        btn.addEventListener('click', () => {
          const clip = getSelectedVideoClip();
          if (!clip) {
            showToast('Timeline (V1) ပေါ်က ဗီဒီယိုတစ်ခုကို အရင်ရွေးပါ');
            return;
          }
          pushHistory();
          clip.filter = clip.filter || createDefaultFilter();
          clip.filter.preset = p.id;
          renderFilterPresetGrids();
          renderPreviewFrame();
        });
        container.appendChild(btn);
      });
    });
  }

  function getSelectedVideoClip() {
    if (!state.selected || state.selected.type !== 'video') return null;
    return state.videoClips.find((c) => c.id === state.selected.id) || null;
  }

  function getSelectedTextClip() {
    if (!state.selected || state.selected.type !== 'text') return null;
    return state.textClips.find((c) => c.id === state.selected.id) || null;
  }

  function getSelectedAudioClip() {
    if (!state.selected || state.selected.type !== 'audio') return null;
    return state.audioClips.find((c) => c.id === state.selected.id) || null;
  }

  function switchInspectorTab(tabName) {
    $$('[data-inspector-tab]').forEach((b) => b.classList.toggle('active', b.dataset.inspectorTab === tabName));
    $$('[id^="inspector-tab-"]').forEach((s) => s.classList.toggle('active', s.id === `inspector-tab-${tabName}`));
  }

  function renderInspector() {
    // Video & Color tabs
    const vc = getSelectedVideoClip();
    dom.inspVideoEmpty.hidden = Boolean(vc);
    dom.inspVideoControls.hidden = !vc;
    dom.inspColorEmpty.hidden = Boolean(vc);
    dom.inspColorControls.hidden = !vc;

    if (vc) {
      dom.inspClipName.textContent = vc.name;
      dom.inspClipDur.textContent = `${getClipDuration(vc).toFixed(2)}s`;
      dom.inpTrimIn.value = vc.inPoint.toFixed(2);
      dom.inpTrimOut.value = vc.outPoint.toFixed(2);
      dom.inpTrimOut.max = vc.duration.toFixed(2);
      dom.inpSpeed.value = vc.speed;
      dom.valSpeed.textContent = `${Number(vc.speed).toFixed(2)}x`;
      $$('#speed-presets .chip').forEach((ch) => ch.classList.toggle('active', Math.abs(Number(ch.dataset.speed) - vc.speed) < 0.02));
      dom.valRotation.textContent = `${vc.rotation || 0}°`;
      dom.btnFlipH.classList.toggle('active-toggle', Boolean(vc.flipH));
      dom.btnFlipV.classList.toggle('active-toggle', Boolean(vc.flipV));

      const crop = vc.crop || { top: 0, bottom: 0, left: 0, right: 0 };
      dom.inpCropTop.value = crop.top || 0;
      dom.valCropTop.textContent = `${crop.top || 0}%`;
      dom.inpCropBottom.value = crop.bottom || 0;
      dom.valCropBottom.textContent = `${crop.bottom || 0}%`;
      dom.inpCropLeft.value = crop.left || 0;
      dom.valCropLeft.textContent = `${crop.left || 0}%`;
      dom.inpCropRight.value = crop.right || 0;
      dom.valCropRight.textContent = `${crop.right || 0}%`;

      const volPct = Math.round((vc.volume ?? 1) * 100);
      dom.inpClipVol.value = volPct;
      dom.valClipVol.textContent = vc.mute ? 'Muted' : `${volPct}%`;
      dom.btnClipMute.textContent = vc.mute ? '🔇' : '🔊';
      dom.btnClipMute.classList.toggle('active-toggle', Boolean(vc.mute));

      const f = vc.filter || createDefaultFilter();
      dom.inpBrightness.value = f.brightness || 0;
      dom.valBrightness.textContent = String(f.brightness || 0);
      dom.inpContrast.value = f.contrast || 0;
      dom.valContrast.textContent = String(f.contrast || 0);
      dom.inpSaturation.value = f.saturation ?? 100;
      dom.valSaturation.textContent = `${f.saturation ?? 100}%`;
      dom.inpGamma.value = f.gamma ?? 1;
      dom.valGamma.textContent = Number(f.gamma ?? 1).toFixed(2);
    }
    renderFilterPresetGrids();

    // Text tab
    const tc = getSelectedTextClip();
    dom.inspTextEmpty.hidden = Boolean(tc);
    dom.inspTextControls.hidden = !tc;
    if (tc) {
      dom.inpTextContent.value = tc.text;
      dom.inpTextStart.value = tc.start.toFixed(2);
      dom.inpTextEnd.value = tc.end.toFixed(2);
      dom.inpTextSize.value = tc.fontSize;
      dom.valTextSize.textContent = `${tc.fontSize}px`;
      dom.inpTextColor.value = tc.color;
      dom.inpTextStroke.value = tc.strokeColor;
      dom.inpTextBg.value = tc.bgColor;
      dom.inpTextBgOn.checked = Boolean(tc.bgEnabled);
      dom.inpTextBold.checked = Boolean(tc.bold);
      dom.inpTextX.value = Math.round(tc.x);
      dom.valTextX.textContent = `${Math.round(tc.x)}%`;
      dom.inpTextY.value = Math.round(tc.y);
      dom.valTextY.textContent = `${Math.round(tc.y)}%`;
      dom.inpTextFadeIn.value = tc.fadeIn ?? 0.2;
      dom.inpTextFadeOut.value = tc.fadeOut ?? 0.2;
    }

    // Audio tab
    const ac = getSelectedAudioClip();
    dom.inspAudioEmpty.hidden = Boolean(ac);
    dom.inspAudioControls.hidden = !ac;
    if (ac) {
      dom.inspAudioName.textContent = ac.name;
      dom.inpAudioStart.value = (ac.startTime || 0).toFixed(2);
      dom.inpAudioIn.value = (ac.inPoint || 0).toFixed(2);
      dom.inpAudioOut.value = (ac.outPoint || ac.duration).toFixed(2);
      const volPct = Math.round((ac.volume ?? 0.8) * 100);
      dom.inpAudioVol.value = volPct;
      dom.valAudioVol.textContent = ac.mute ? 'Muted' : `${volPct}%`;
      dom.btnAudioMute.textContent = ac.mute ? '🔇' : '🔊';
      dom.btnAudioMute.classList.toggle('active-toggle', Boolean(ac.mute));
      dom.inpAudioFadeIn.value = ac.fadeIn ?? 0.5;
      dom.inpAudioFadeOut.value = ac.fadeOut ?? 0.8;
    }
  }

  // --- Timeline Rendering ---
  function renderRuler(totalWidthPx) {
    const r = dom.rulerCanvas;
    r.width = totalWidthPx;
    const rc = r.getContext('2d');
    rc.clearRect(0, 0, r.width, r.height);
    rc.fillStyle = '#14181d';
    rc.fillRect(0, 0, r.width, r.height);

    const pps = state.zoom;
    const stepSec = pps >= 100 ? 1 : pps >= 45 ? 2 : pps >= 25 ? 5 : 10;
    const totalSec = Math.ceil(totalWidthPx / pps);

    rc.strokeStyle = '#333c48';
    rc.fillStyle = '#8b95a5';
    rc.font = '10px "JetBrains Mono", monospace';
    rc.textBaseline = 'top';

    for (let s = 0; s <= totalSec; s++) {
      const x = Math.round(s * pps) + 0.5;
      const isMajor = s % stepSec === 0;
      rc.beginPath();
      rc.moveTo(x, isMajor ? 8 : 19);
      rc.lineTo(x, 28);
      rc.stroke();
      if (isMajor) {
        const m = Math.floor(s / 60);
        const sc = s % 60;
        rc.fillText(`${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')}`, x + 4, 4);
      }
    }
  }

  function renderTimeline() {
    const pps = state.zoom;
    const totalDur = Math.max(20, getTotalDuration() + 8);
    const widthPx = Math.max(dom.timelineScroll.clientWidth, Math.ceil(totalDur * pps));
    dom.timelineCanvas.style.width = `${widthPx}px`;
    renderRuler(widthPx);

    // 1. Video Track (V1)
    dom.trackVideo.innerHTML = '';
    const vLayout = getVideoTimelineLayout();
    vLayout.forEach(({ clip, start, duration }) => {
      const media = getMediaById(clip.mediaId);
      const el = document.createElement('div');
      el.className = `tl-clip tl-clip-video${state.selected?.type === 'video' && state.selected.id === clip.id ? ' selected' : ''}`;
      el.style.left = `${start * pps}px`;
      el.style.width = `${Math.max(24, duration * pps)}px`;

      if (media && media.thumbnail) {
        const thumb = document.createElement('div');
        thumb.className = 'tl-clip-video-thumb';
        thumb.style.backgroundImage = `url("${media.thumbnail}")`;
        el.appendChild(thumb);
      }

      const title = document.createElement('div');
      title.className = 'tl-clip-title';
      title.textContent = clip.name;
      el.appendChild(title);

      const meta = document.createElement('div');
      meta.className = 'tl-clip-meta';
      const tags = [`${duration.toFixed(1)}s`];
      if (Math.abs((clip.speed || 1) - 1) > 0.01) tags.push(`${clip.speed}x`);
      if (clip.filter && clip.filter.preset !== 'none') tags.push(clip.filter.preset);
      if (clip.mute) tags.push('🔇');
      meta.textContent = tags.join(' • ');
      el.appendChild(meta);

      const hLeft = document.createElement('div');
      hLeft.className = 'trim-handle left';
      const hRight = document.createElement('div');
      hRight.className = 'trim-handle right';
      el.appendChild(hLeft);
      el.appendChild(hRight);

      el.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        state.selected = { type: 'video', id: clip.id };
        switchInspectorTab('video');
        renderTimeline();
        renderInspector();
      });

      attachTrimDrag(hLeft, 'left', (dtSec) => {
        const speed = clip.speed || 1;
        const nextIn = Math.max(0, Math.min(clip.outPoint - 0.15, clip.inPoint + dtSec * speed));
        clip.inPoint = Number(nextIn.toFixed(3));
      });
      attachTrimDrag(hRight, 'right', (dtSec) => {
        const speed = clip.speed || 1;
        const nextOut = Math.max(clip.inPoint + 0.15, Math.min(clip.duration, clip.outPoint + dtSec * speed));
        clip.outPoint = Number(nextOut.toFixed(3));
      });

      dom.trackVideo.appendChild(el);
    });

    // 2. Text Track (T1)
    dom.trackText.innerHTML = '';
    state.textClips.forEach((tc) => {
      const dur = Math.max(0.2, tc.end - tc.start);
      const el = document.createElement('div');
      el.className = `tl-clip tl-clip-text${state.selected?.type === 'text' && state.selected.id === tc.id ? ' selected' : ''}`;
      el.style.left = `${tc.start * pps}px`;
      el.style.width = `${Math.max(26, dur * pps)}px`;
      el.innerHTML = `
        <div class="tl-clip-title">T: ${escapeHtml(tc.text)}</div>
        <div class="tl-clip-meta">${dur.toFixed(1)}s</div>
        <div class="trim-handle left"></div>
        <div class="trim-handle right"></div>
      `;

      el.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        state.selected = { type: 'text', id: tc.id };
        switchInspectorTab('text');
        renderTimeline();
        renderInspector();
        startHorizontalMoveDrag(e, (dtSec, orig) => {
          const nextStart = Math.max(0, orig.start + dtSec);
          tc.start = Number(nextStart.toFixed(2));
          tc.end = Number((nextStart + (orig.end - orig.start)).toFixed(2));
        }, { start: tc.start, end: tc.end });
      });

      attachTrimDrag(el.querySelector('.trim-handle.left'), 'left', (dtSec) => {
        tc.start = Number(Math.max(0, Math.min(tc.end - 0.2, tc.start + dtSec)).toFixed(2));
      });
      attachTrimDrag(el.querySelector('.trim-handle.right'), 'right', (dtSec) => {
        tc.end = Number(Math.max(tc.start + 0.2, tc.end + dtSec).toFixed(2));
      });

      dom.trackText.appendChild(el);
    });

    // 3. Audio Track (A1)
    dom.trackAudio.innerHTML = '';
    state.audioClips.forEach((ac) => {
      const media = getMediaById(ac.mediaId);
      const dur = Math.max(0.2, ac.outPoint - ac.inPoint);
      const el = document.createElement('div');
      el.className = `tl-clip tl-clip-audio${state.selected?.type === 'audio' && state.selected.id === ac.id ? ' selected' : ''}`;
      el.style.left = `${(ac.startTime || 0) * pps}px`;
      el.style.width = `${Math.max(26, dur * pps)}px`;

      const peaks = (media && media.waveform && media.waveform.length) ? media.waveform : [0.3, 0.7, 0.5, 0.8, 0.4, 0.6];
      const waveHtml = peaks.map((p) => `<span style="height:${Math.max(12, Math.round(p * 100))}%"></span>`).join('');

      el.innerHTML = `
        <div class="waveform-bars">${waveHtml}</div>
        <div class="tl-clip-title">♫ ${escapeHtml(ac.name)}</div>
        <div class="tl-clip-meta">${dur.toFixed(1)}s • ${ac.mute ? '🔇' : `${Math.round((ac.volume ?? 0.8) * 100)}%`}</div>
        <div class="trim-handle left"></div>
        <div class="trim-handle right"></div>
      `;

      el.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        state.selected = { type: 'audio', id: ac.id };
        switchInspectorTab('audio');
        renderTimeline();
        renderInspector();
        startHorizontalMoveDrag(e, (dtSec, orig) => {
          ac.startTime = Number(Math.max(0, orig.startTime + dtSec).toFixed(2));
        }, { startTime: ac.startTime || 0 });
      });

      attachTrimDrag(el.querySelector('.trim-handle.left'), 'left', (dtSec) => {
        const nextIn = Math.max(0, Math.min(ac.outPoint - 0.2, ac.inPoint + dtSec));
        const actualDelta = nextIn - ac.inPoint;
        ac.inPoint = Number(nextIn.toFixed(2));
        ac.startTime = Number(Math.max(0, (ac.startTime || 0) + actualDelta).toFixed(2));
      });
      attachTrimDrag(el.querySelector('.trim-handle.right'), 'right', (dtSec) => {
        ac.outPoint = Number(Math.max(ac.inPoint + 0.2, Math.min(ac.duration, ac.outPoint + dtSec)).toFixed(2));
      });

      dom.trackAudio.appendChild(el);
    });

    updatePlayheadUI();
  }

  function startHorizontalMoveDrag(startEvt, onDelta, origSnapshot) {
    const startX = startEvt.clientX;
    let pushed = false;
    const onMove = (e) => {
      const dx = e.clientX - startX;
      if (!pushed && Math.abs(dx) > 3) {
        pushHistory();
        pushed = true;
      }
      if (!pushed) return;
      onDelta(dx / state.zoom, origSnapshot);
      renderTimeline();
      renderInspector();
      renderPreviewFrame();
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function attachTrimDrag(handleEl, _side, onDeltaStep) {
    handleEl.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      pushHistory();
      let prevX = e.clientX;
      const onMove = (ev) => {
        const dx = ev.clientX - prevX;
        prevX = ev.clientX;
        onDeltaStep(dx / state.zoom);
        renderTimeline();
        renderInspector();
        renderPreviewFrame();
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  function updatePlayheadUI() {
    dom.playhead.style.left = `${state.playhead * state.zoom}px`;
    dom.timecodeCurrent.textContent = formatTime(state.playhead);
    dom.timecodeTotal.textContent = formatTime(getTotalDuration());
  }

  function renderAll() {
    renderMediaLibrary();
    renderTimeline();
    renderInspector();
    renderPreviewFrame();
  }

  // --- Drag Text Directly on Preview Canvas ---
  function setupCanvasTextDragging() {
    let draggingTextId = null;

    function getCanvasCoords(e) {
      const rect = dom.previewCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * dom.previewCanvas.width,
        y: ((e.clientY - rect.top) / rect.height) * dom.previewCanvas.height
      };
    }

    dom.previewCanvas.addEventListener('mousedown', (e) => {
      const pt = getCanvasCoords(e);
      for (let i = activeTextHitboxes.length - 1; i >= 0; i--) {
        const h = activeTextHitboxes[i];
        if (pt.x >= h.box.x && pt.x <= h.box.x + h.box.w && pt.y >= h.box.y && pt.y <= h.box.y + h.box.h) {
          draggingTextId = h.id;
          state.selected = { type: 'text', id: h.id };
          switchInspectorTab('text');
          pushHistory();
          renderTimeline();
          renderInspector();
          renderPreviewFrame();
          break;
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!draggingTextId) return;
      const tc = state.textClips.find((t) => t.id === draggingTextId);
      if (!tc) return;
      const pt = getCanvasCoords(e);
      tc.x = Math.max(5, Math.min(95, (pt.x / dom.previewCanvas.width) * 100));
      tc.y = Math.max(8, Math.min(92, (pt.y / dom.previewCanvas.height) * 100));
      renderInspector();
      renderPreviewFrame();
    });

    window.addEventListener('mouseup', () => { draggingTextId = null; });
  }

  // --- Pre-render Myanmar/English Text Overlays to Transparent PNG for FFmpeg ---
  function renderTextOverlayToPngBase64(item, outW, outH) {
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = outH;
    const cctx = c.getContext('2d');
    drawTextItemOnContext(cctx, item, outW, outH, null);
    return c.toDataURL('image/png');
  }

  // --- Export Workflow (Desktop FFmpeg + Browser WebM Fallback) ---
  function openExportModal() {
    if (!state.videoClips.length) {
      showToast('Export လုပ်ရန် Timeline မှာ ဗီဒီယို အနည်းဆုံး ၁ ခု ထည့်ပါ');
      return;
    }
    pausePlayback();
    dom.exportProgressBox.hidden = true;
    dom.exportDoneBox.hidden = true;
    dom.btnExportStart.disabled = false;

    const total = getTotalDuration();
    dom.exportSummary.innerHTML = `
      <div><strong>Project:</strong> ${escapeHtml(state.projectName)}</div>
      <div><strong>Timeline:</strong> ${state.videoClips.length} video clip(s), ${state.textClips.length} text overlay(s), ${state.audioClips.length} audio track(s)</div>
      <div><strong>Total Duration:</strong> ${formatTime(total)} (${total.toFixed(1)}s)</div>
      <div><strong>Engine:</strong> ${isDesktop ? 'Native FFmpeg (H.264 / VP9 / GIF)' : 'Browser MediaRecorder (WebM)'}</div>
    `;
    dom.exportModal.hidden = false;
  }

  async function startExportJob() {
    if (state.isExporting) return;
    const format = dom.expFormat.value;
    const [outW, outH] = dom.expRes.value.split('x').map(Number);
    const fps = Number(dom.expFps.value);
    const crf = Number(dom.expQuality.value);

    if (isDesktop) {
      const savePath = await api.chooseExportPath(format);
      if (!savePath) return;

      state.isExporting = true;
      dom.btnExportStart.disabled = true;
      dom.exportDoneBox.hidden = true;
      dom.exportProgressBox.hidden = false;
      dom.exportStatusText.textContent = 'Preparing overlays & FFmpeg...';
      dom.exportPctText.textContent = '0%';
      dom.exportProgressBar.style.width = '0%';

      try {
        const videoSpecs = state.videoClips.map((c) => {
          const media = getMediaById(c.mediaId);
          return {
            filePath: media.filePath,
            inPoint: c.inPoint,
            outPoint: c.outPoint,
            duration: c.duration,
            speed: c.speed,
            rotation: c.rotation,
            flipH: c.flipH,
            flipV: c.flipV,
            crop: c.crop,
            filter: c.filter,
            volume: c.volume,
            mute: c.mute,
            hasAudio: media.hasAudio
          };
        });

        const audioSpecs = state.audioClips.map((a) => {
          const media = getMediaById(a.mediaId);
          return {
            filePath: media.filePath,
            startTime: a.startTime,
            inPoint: a.inPoint,
            outPoint: a.outPoint,
            duration: a.duration,
            volume: a.volume,
            mute: a.mute,
            fadeIn: a.fadeIn,
            fadeOut: a.fadeOut
          };
        });

        const overlays = state.textClips
          .filter((t) => t.text && t.text.trim() && t.end > t.start)
          .map((t) => ({
            pngBase64: renderTextOverlayToPngBase64(t, outW, outH),
            start: t.start,
            end: t.end,
            fadeIn: t.fadeIn || 0,
            fadeOut: t.fadeOut || 0
          }));

        const unsub = api.onExportProgress((prog) => {
          dom.exportStatusText.textContent = `Rendering ${format.toUpperCase()}...`;
          dom.exportPctText.textContent = `${prog.percent}%`;
          dom.exportProgressBar.style.width = `${prog.percent}%`;
          dom.exportSpeedText.textContent = `${formatTime(prog.currentSeconds)} / ${formatTime(prog.totalSeconds)}${prog.speed ? ` • Speed ${prog.speed}` : ''}`;
        });

        try {
          const result = await api.startExport({
            videoClips: videoSpecs,
            audioClips: audioSpecs,
            overlays,
            output: { filePath: savePath, width: outW, height: outH, fps, format, crf }
          });
          state.lastExportPath = result.outputPath;
          dom.exportPctText.textContent = '100%';
          dom.exportProgressBar.style.width = '100%';
          dom.exportDoneMsg.textContent = `ပြီးဆုံးပါပြီ / Exported: ${result.outputPath.split(/[\\/]/).pop()}`;
          dom.exportDoneBox.hidden = false;
          showToast('ဗီဒီယို ထုတ်ယူပြီးပါပြီ / Video exported successfully!');
        } finally {
          unsub();
        }
      } catch (err) {
        showToast(`Export Error: ${err.message}`, 5000);
        dom.exportStatusText.textContent = err.message;
      } finally {
        state.isExporting = false;
        dom.btnExportStart.disabled = false;
      }
    } else {
      // Browser fallback using Canvas captureStream + MediaRecorder
      await runBrowserFallbackExport(fps);
    }
  }

  async function runBrowserFallbackExport(fps) {
    state.isExporting = true;
    dom.btnExportStart.disabled = true;
    dom.exportProgressBox.hidden = false;
    dom.exportStatusText.textContent = 'Recording Browser WebM...';

    try {
      const stream = dom.previewCanvas.captureStream(fps);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

      const donePromise = new Promise((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${state.projectName.replace(/\s+/g, '_')}.webm`;
          a.click();
          URL.revokeObjectURL(url);
          resolve();
        };
      });

      const total = getTotalDuration();
      seekTo(0);
      recorder.start();
      startPlayback();

      const poll = setInterval(() => {
        const pct = Math.min(99, Math.round((state.playhead / Math.max(0.1, total)) * 100));
        dom.exportPctText.textContent = `${pct}%`;
        dom.exportProgressBar.style.width = `${pct}%`;
        if (!state.playing) {
          clearInterval(poll);
          recorder.stop();
        }
      }, 150);

      await donePromise;
      dom.exportPctText.textContent = '100%';
      dom.exportProgressBar.style.width = '100%';
      dom.exportDoneMsg.textContent = 'WebM Download Complete!';
      dom.exportDoneBox.hidden = false;
    } catch (err) {
      showToast(`Export Error: ${err.message}`);
    } finally {
      state.isExporting = false;
      dom.btnExportStart.disabled = false;
    }
  }

  // --- Save / Open Project ---
  async function saveProject() {
    const payload = {
      version: 1,
      projectName: state.projectName,
      aspect: state.aspect,
      mediaLibrary: state.mediaLibrary,
      videoClips: state.videoClips,
      audioClips: state.audioClips,
      textClips: state.textClips
    };
    if (isDesktop) {
      const saved = await api.saveProjectDialog(payload);
      if (saved) showToast(`သိမ်းပြီးပါပြီ / Project saved`);
    } else {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${state.projectName.replace(/\s+/g, '_')}.mymcut`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Project downloaded (.mymcut)');
    }
  }

  async function openProject() {
    if (!isDesktop) {
      showToast('Open Project works in Desktop mode (Electron)');
      return;
    }
    const res = await api.openProjectDialog();
    if (!res || !res.data) return;
    const d = res.data;
    state.projectName = d.projectName || 'Loaded Project';
    dom.projectName.value = state.projectName;
    state.aspect = d.aspect || '16:9';
    dom.aspectSelect.value = state.aspect;
    state.mediaLibrary = d.mediaLibrary || [];
    state.videoClips = d.videoClips || [];
    state.audioClips = d.audioClips || [];
    state.textClips = d.textClips || [];
    state.selected = null;
    state.playhead = 0;
    applyCanvasDimensions();
    syncMediaPools();
    renderAll();
    showToast('ပရောဂျက် ဖွင့်ပြီးပါပြီ / Project loaded');
  }

  // --- SRT Import / Export ---
  async function importSrtFile() {
    if (isDesktop) {
      const res = await api.openSrtDialog();
      if (!res || !res.content) return;
      loadSrtContent(res.content);
    } else {
      dom.browserSrtInput.click();
    }
  }

  function loadSrtContent(content) {
    const items = parseSrt(content);
    if (!items.length) {
      showToast('SRT ဖိုင်ထဲမှာ စာတန်းမတွေ့ပါ / No valid subtitles found');
      return;
    }
    pushHistory();
    items.forEach((it) => {
      state.textClips.push({
        id: uid('tclip'),
        start: it.start,
        end: it.end,
        text: it.text,
        fontSize: 38,
        color: '#ffffff',
        strokeColor: '#000000',
        bgColor: '#000000',
        bgEnabled: true,
        bold: true,
        x: 50,
        y: 86,
        fadeIn: 0.1,
        fadeOut: 0.1
      });
    });
    renderAll();
    showToast(`SRT စာတန်း ${items.length} ခု ထည့်ပြီးပါပြီ / Imported ${items.length} subtitles`);
  }

  async function exportSrtFile() {
    if (!state.textClips.length) {
      showToast('သိမ်းစရာ စာသားမရှိသေးပါ / No text overlays to export');
      return;
    }
    const srt = serializeSrt(state.textClips);
    if (isDesktop) {
      const fp = await api.saveSrtDialog(srt);
      if (fp) showToast('SRT ဖိုင် သိမ်းပြီးပါပြီ / SRT saved');
    } else {
      const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'subtitles.srt';
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  // --- Event Wiring ---
  function bindEvents() {
    // Tabs
    $$('[data-left-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.leftTab;
        $$('[data-left-tab]').forEach((b) => b.classList.toggle('active', b === btn));
        $$('[id^="left-tab-"]').forEach((s) => s.classList.toggle('active', s.id === `left-tab-${t}`));
      });
    });

    $$('[data-inspector-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchInspectorTab(btn.dataset.inspectorTab));
    });

    // Header controls
    dom.projectName.addEventListener('input', (e) => { state.projectName = e.target.value; });
    dom.aspectSelect.addEventListener('change', (e) => {
      pushHistory();
      state.aspect = e.target.value;
      applyCanvasDimensions();
    });
    dom.langSelect.addEventListener('change', (e) => applyLanguage(e.target.value));
    dom.btnUndo.addEventListener('click', undo);
    dom.btnRedo.addEventListener('click', redo);
    dom.btnOpenProject.addEventListener('click', openProject);
    dom.btnSaveProject.addEventListener('click', saveProject);
    dom.btnExportOpen.addEventListener('click', openExportModal);
    dom.btnShortcuts.addEventListener('click', () => { dom.shortcutsModal.hidden = false; });
    dom.btnShortcutsClose.addEventListener('click', () => { dom.shortcutsModal.hidden = true; });

    // Import buttons & Dropzone
    dom.btnImportVideo.addEventListener('click', () => importMediaViaDialog('video'));
    dom.btnImportAudio.addEventListener('click', () => importMediaViaDialog('audio'));
    dom.browserFileInput.addEventListener('change', (e) => {
      ingestBrowserFiles(e.target.files);
      e.target.value = '';
    });

    ['dragenter', 'dragover'].forEach((ev) => {
      dom.dropzone.addEventListener(ev, (e) => { e.preventDefault(); dom.dropzone.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach((ev) => {
      dom.dropzone.addEventListener(ev, (e) => { e.preventDefault(); dom.dropzone.classList.remove('dragover'); });
    });
    dom.dropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer && e.dataTransfer.files.length) {
        ingestBrowserFiles(e.dataTransfer.files);
      }
    });

    // Text templates & SRT
    dom.btnAddTextTitle.addEventListener('click', () => addTextOverlay('title'));
    dom.btnAddTextSub.addEventListener('click', () => addTextOverlay('subtitle'));
    dom.btnAddTextLower.addEventListener('click', () => addTextOverlay('lower'));
    dom.btnQuickAddText.addEventListener('click', () => addTextOverlay('subtitle'));
    dom.btnImportSrt.addEventListener('click', importSrtFile);
    dom.btnExportSrt.addEventListener('click', exportSrtFile);
    dom.browserSrtInput.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (f) loadSrtContent(await f.text());
      e.target.value = '';
    });

    // Monitor & Transport
    dom.btnSafeGrid.addEventListener('click', () => {
      dom.safeGuides.hidden = !dom.safeGuides.hidden;
      dom.btnSafeGrid.classList.toggle('active-toggle', !dom.safeGuides.hidden);
    });
    dom.btnPlayPause.addEventListener('click', () => (state.playing ? pausePlayback() : startPlayback()));
    dom.btnJumpStart.addEventListener('click', () => seekTo(0));
    dom.btnJumpEnd.addEventListener('click', () => seekTo(getTotalDuration()));
    dom.btnPrevFrame.addEventListener('click', () => seekTo(state.playhead - 1 / 30));
    dom.btnNextFrame.addEventListener('click', () => seekTo(state.playhead + 1 / 30));
    dom.masterVolume.addEventListener('input', (e) => {
      state.masterVolume = Number(e.target.value) / 100;
      syncMediaElementsToPlayhead(false);
    });

    // Ruler & Playhead scrubbing
    const scrubFromClientX = (clientX) => {
      const rect = dom.timelineCanvas.getBoundingClientRect();
      const x = Math.max(0, clientX - rect.left);
      seekTo(x / state.zoom);
    };

    const startScrub = (e) => {
      pausePlayback();
      scrubFromClientX(e.clientX);
      const onMove = (ev) => scrubFromClientX(ev.clientX);
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    };
    dom.rulerCanvas.addEventListener('mousedown', startScrub);
    dom.playhead.querySelector('.playhead-cap').addEventListener('mousedown', startScrub);

    // Timeline toolbar
    dom.btnTlSplit.addEventListener('click', splitSelectedOrActiveVideo);
    dom.btnTlAddText.addEventListener('click', () => addTextOverlay('subtitle'));
    dom.btnTlDup.addEventListener('click', duplicateSelected);
    dom.btnTlMoveLeft.addEventListener('click', () => moveSelectedVideoClip(-1));
    dom.btnTlMoveRight.addEventListener('click', () => moveSelectedVideoClip(1));
    dom.btnTlDelete.addEventListener('click', deleteSelected);

    dom.timelineZoom.addEventListener('input', (e) => {
      state.zoom = Number(e.target.value);
      renderTimeline();
    });
    dom.btnZoomOut.addEventListener('click', () => {
      state.zoom = Math.max(15, state.zoom - 15);
      dom.timelineZoom.value = state.zoom;
      renderTimeline();
    });
    dom.btnZoomIn.addEventListener('click', () => {
      state.zoom = Math.min(180, state.zoom + 15);
      dom.timelineZoom.value = state.zoom;
      renderTimeline();
    });
    dom.btnZoomFit.addEventListener('click', () => {
      const dur = Math.max(5, getTotalDuration());
      const availW = Math.max(400, dom.timelineScroll.clientWidth - 40);
      state.zoom = Math.max(15, Math.min(180, Math.floor(availW / dur)));
      dom.timelineZoom.value = state.zoom;
      renderTimeline();
    });

    // Video Inspector Controls
    dom.inpTrimIn.addEventListener('change', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.inPoint = Math.max(0, Math.min(c.outPoint - 0.1, Number(e.target.value) || 0));
      renderAll();
    });
    dom.inpTrimOut.addEventListener('change', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.outPoint = Math.max(c.inPoint + 0.1, Math.min(c.duration, Number(e.target.value) || c.duration));
      renderAll();
    });
    dom.inpSpeed.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.speed = Number(e.target.value);
      dom.valSpeed.textContent = `${c.speed.toFixed(2)}x`;
      renderTimeline();
      renderInspector();
    });
    $$('#speed-presets .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const c = getSelectedVideoClip(); if (!c) return;
        pushHistory();
        c.speed = Number(ch.dataset.speed);
        renderAll();
      });
    });

    dom.btnRotCcw.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.rotation = ((c.rotation || 0) + 270) % 360;
      renderInspector(); renderPreviewFrame();
    });
    dom.btnRotCw.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.rotation = ((c.rotation || 0) + 90) % 360;
      renderInspector(); renderPreviewFrame();
    });
    dom.btnFlipH.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.flipH = !c.flipH;
      renderInspector(); renderPreviewFrame();
    });
    dom.btnFlipV.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.flipV = !c.flipV;
      renderInspector(); renderPreviewFrame();
    });

    [['top', dom.inpCropTop, dom.valCropTop],
     ['bottom', dom.inpCropBottom, dom.valCropBottom],
     ['left', dom.inpCropLeft, dom.valCropLeft],
     ['right', dom.inpCropRight, dom.valCropRight]].forEach(([side, inp, valEl]) => {
      inp.addEventListener('input', (e) => {
        const c = getSelectedVideoClip(); if (!c) return;
        c.crop = c.crop || { top: 0, bottom: 0, left: 0, right: 0 };
        c.crop[side] = Number(e.target.value);
        valEl.textContent = `${c.crop[side]}%`;
        renderPreviewFrame();
      });
    });
    dom.btnResetCrop.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.crop = { top: 0, bottom: 0, left: 0, right: 0 };
      renderInspector(); renderPreviewFrame();
    });

    dom.inpClipVol.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.volume = Number(e.target.value) / 100;
      dom.valClipVol.textContent = c.mute ? 'Muted' : `${e.target.value}%`;
      syncMediaElementsToPlayhead(false);
    });
    dom.btnClipMute.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.mute = !c.mute;
      renderAll();
      syncMediaElementsToPlayhead(false);
    });

    // Color Inspector Controls
    dom.inpBrightness.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.filter.brightness = Number(e.target.value);
      dom.valBrightness.textContent = e.target.value;
      renderPreviewFrame();
    });
    dom.inpContrast.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.filter.contrast = Number(e.target.value);
      dom.valContrast.textContent = e.target.value;
      renderPreviewFrame();
    });
    dom.inpSaturation.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.filter.saturation = Number(e.target.value);
      dom.valSaturation.textContent = `${e.target.value}%`;
      renderPreviewFrame();
    });
    dom.inpGamma.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.filter.gamma = Number(e.target.value);
      dom.valGamma.textContent = Number(e.target.value).toFixed(2);
      renderPreviewFrame();
    });
    dom.btnResetColor.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.filter = createDefaultFilter();
      renderInspector(); renderPreviewFrame();
    });
    dom.btnApplyColorAll.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      const cloned = JSON.stringify(c.filter);
      state.videoClips.forEach((vc) => { vc.filter = JSON.parse(cloned); });
      renderAll();
      showToast('အရောင်ချိန်ညှိမှုကို ဗီဒီယိုအားလုံးသို့ သုံးပြီးပါပြီ');
    });

    // Text Inspector Controls
    dom.inpTextContent.addEventListener('input', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.text = e.target.value;
      renderTimeline(); renderPreviewFrame();
    });
    dom.inpTextStart.addEventListener('change', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      pushHistory();
      t.start = Math.max(0, Math.min(t.end - 0.2, Number(e.target.value) || 0));
      renderAll();
    });
    dom.inpTextEnd.addEventListener('change', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      pushHistory();
      t.end = Math.max(t.start + 0.2, Number(e.target.value) || t.start + 1);
      renderAll();
    });
    dom.inpTextSize.addEventListener('input', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.fontSize = Number(e.target.value);
      dom.valTextSize.textContent = `${t.fontSize}px`;
      renderPreviewFrame();
    });
    dom.inpTextColor.addEventListener('input', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.color = e.target.value; renderPreviewFrame();
    });
    dom.inpTextStroke.addEventListener('input', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.strokeColor = e.target.value; renderPreviewFrame();
    });
    dom.inpTextBg.addEventListener('input', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.bgColor = e.target.value; renderPreviewFrame();
    });
    dom.inpTextBgOn.addEventListener('change', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.bgEnabled = e.target.checked; renderPreviewFrame();
    });
    dom.inpTextBold.addEventListener('change', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.bold = e.target.checked; renderPreviewFrame();
    });
    $$('#text-pos-presets .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const t = getSelectedTextClip(); if (!t) return;
        pushHistory();
        t.x = 50;
        t.y = ch.dataset.pos === 'top' ? 14 : ch.dataset.pos === 'center' ? 50 : 86;
        renderInspector(); renderPreviewFrame();
      });
    });
    dom.inpTextX.addEventListener('input', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.x = Number(e.target.value);
      dom.valTextX.textContent = `${t.x}%`;
      renderPreviewFrame();
    });
    dom.inpTextY.addEventListener('input', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.y = Number(e.target.value);
      dom.valTextY.textContent = `${t.y}%`;
      renderPreviewFrame();
    });
    dom.inpTextFadeIn.addEventListener('change', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.fadeIn = Math.max(0, Number(e.target.value) || 0);
    });
    dom.inpTextFadeOut.addEventListener('change', (e) => {
      const t = getSelectedTextClip(); if (!t) return;
      t.fadeOut = Math.max(0, Number(e.target.value) || 0);
    });

    // Audio Inspector Controls
    dom.inpAudioStart.addEventListener('change', (e) => {
      const a = getSelectedAudioClip(); if (!a) return;
      pushHistory();
      a.startTime = Math.max(0, Number(e.target.value) || 0);
      renderAll();
    });
    dom.inpAudioIn.addEventListener('change', (e) => {
      const a = getSelectedAudioClip(); if (!a) return;
      pushHistory();
      a.inPoint = Math.max(0, Math.min(a.outPoint - 0.2, Number(e.target.value) || 0));
      renderAll();
    });
    dom.inpAudioOut.addEventListener('change', (e) => {
      const a = getSelectedAudioClip(); if (!a) return;
      pushHistory();
      a.outPoint = Math.max(a.inPoint + 0.2, Math.min(a.duration, Number(e.target.value) || a.duration));
      renderAll();
    });
    dom.inpAudioVol.addEventListener('input', (e) => {
      const a = getSelectedAudioClip(); if (!a) return;
      a.volume = Number(e.target.value) / 100;
      dom.valAudioVol.textContent = a.mute ? 'Muted' : `${e.target.value}%`;
      renderTimeline();
      syncMediaElementsToPlayhead(false);
    });
    dom.btnAudioMute.addEventListener('click', () => {
      const a = getSelectedAudioClip(); if (!a) return;
      pushHistory();
      a.mute = !a.mute;
      renderAll();
      syncMediaElementsToPlayhead(false);
    });
    dom.inpAudioFadeIn.addEventListener('change', (e) => {
      const a = getSelectedAudioClip(); if (!a) return;
      a.fadeIn = Math.max(0, Number(e.target.value) || 0);
    });
    dom.inpAudioFadeOut.addEventListener('change', (e) => {
      const a = getSelectedAudioClip(); if (!a) return;
      a.fadeOut = Math.max(0, Number(e.target.value) || 0);
    });

    // Export Modal
    const closeExport = async () => {
      if (state.isExporting && isDesktop) {
        await api.cancelExport();
      }
      dom.exportModal.hidden = true;
    };
    dom.btnExportClose.addEventListener('click', closeExport);
    dom.btnExportCancel.addEventListener('click', closeExport);
    dom.btnExportStart.addEventListener('click', startExportJob);
    dom.btnRevealExport.addEventListener('click', () => {
      if (isDesktop && state.lastExportPath) api.revealFile(state.lastExportPath);
    });

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space') {
        e.preventDefault();
        state.playing ? pausePlayback() : startPlayback();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveProject();
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        splitSelectedOrActiveVideo();
      } else if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        addTextOverlay('subtitle');
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekTo(state.playhead - (e.shiftKey ? 1 : 1 / 30));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekTo(state.playhead + (e.shiftKey ? 1 : 1 / 30));
      } else if (e.key === 'Home') {
        seekTo(0);
      } else if (e.key === 'End') {
        seekTo(getTotalDuration());
      }
    });

    window.addEventListener('resize', () => renderTimeline());
  }

  // --- Boot ---
  async function init() {
    applyLanguage(state.lang);
    applyCanvasDimensions();
    bindEvents();
    setupCanvasTextDragging();
    renderAll();

    if (isDesktop) {
      const status = await api.checkFfmpeg();
      if (status && status.available) {
        dom.ffmpegBadge.textContent = 'FFmpeg Ready';
        dom.ffmpegBadge.classList.add('ok');
        dom.ffmpegBadge.title = status.version || 'FFmpeg Ready';
      } else {
        dom.ffmpegBadge.textContent = 'FFmpeg Missing';
        dom.ffmpegBadge.classList.add('warn');
        showToast('FFmpeg မတွေ့ပါ — npm install သို့မဟုတ် system FFmpeg ထည့်ပါ', 5000);
      }
    } else {
      dom.ffmpegBadge.textContent = 'Browser Mode';
      dom.ffmpegBadge.classList.add('warn');
    }
  }

  init();
})();
