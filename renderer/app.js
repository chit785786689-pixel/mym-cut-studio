'use strict';

(() => {
  const api = window.electronAPI || null;
  const isDesktop = Boolean(api && api.isDesktop);
  const AUTOSAVE_KEY = 'mymcut_autosave_v11';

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

  const TRANSITION_PRESETS = [
    { id: 'none', name: 'None / မသုံး' },
    { id: 'fade', name: 'Crossfade' },
    { id: 'fadeblack', name: 'Fade Black' },
    { id: 'dissolve', name: 'Dissolve' },
    { id: 'slideleft', name: 'Slide Left' },
    { id: 'slideright', name: 'Slide Right' },
    { id: 'wipeleft', name: 'Wipe Left' },
    { id: 'zoomin', name: 'Zoom In' }
  ];

  const ASPECT_DIMENSIONS = {
    '16:9': { w: 1280, h: 720 },
    '9:16': { w: 720, h: 1280 },
    '1:1': { w: 900, h: 900 },
    '4:3': { w: 960, h: 720 }
  };

  let idCounter = 1;
  const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${idCounter++}`;

  // Core Studio State
  const state = {
    projectName: 'Untitled Project',
    aspect: '16:9',
    lang: 'both',
    zoom: 60,
    snapEnabled: true,
    playhead: 0,
    playing: false,
    masterVolume: 1.0,
    mediaLibrary: [],
    videoClips: [],     // V1
    overlayClips: [],   // O1 (type: 'blur' | 'image' | 'chroma')
    audioClips: [],     // A1
    textClips: [],      // T1
    selected: null,     // { type: 'video'|'overlay'|'audio'|'text', id }
    history: [],
    future: [],
    isExporting: false,
    lastExportPath: null
  };

  // Runtime HTML media pools
  const videoPool = new Map();
  const audioPool = new Map();
  const imagePool = new Map();
  const chromaVideoPool = new Map();

  // Reusable offscreen canvas for blur/mosaic/chroma key rendering
  const fxCanvas = document.createElement('canvas');
  const fxCtx = fxCanvas.getContext('2d', { willReadFrequently: true });

  // DOM helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const dom = {
    projectName: $('#project-name'),
    aspectSelect: $('#aspect-select'),
    langSelect: $('#lang-select'),
    ffmpegBadge: $('#ffmpeg-badge'),
    autosaveStatus: $('#autosave-status'),
    btnUndo: $('#btn-undo'),
    btnRedo: $('#btn-redo'),
    btnOpenProject: $('#btn-open-project'),
    btnSaveProject: $('#btn-save-project'),
    btnShortcuts: $('#btn-shortcuts'),
    btnExportOpen: $('#btn-export-open'),

    dropzone: $('#dropzone'),
    btnImportVideo: $('#btn-import-video'),
    btnImportAudio: $('#btn-import-audio'),
    btnImportImage: $('#btn-import-image'),
    btnVoiceover: $('#btn-voiceover'),
    voiceoverLabel: $('#voiceover-label'),
    browserFileInput: $('#browser-file-input'),
    mediaList: $('#media-list'),
    mediaCount: $('#media-count'),
    leftFilterGrid: $('#left-filter-grid'),
    leftTransitionGrid: $('#left-transition-grid'),
    btnAddBlur: $('#btn-add-blur'),
    btnAddMosaic: $('#btn-add-mosaic'),
    btnAddLogoQuick: $('#btn-add-logo-quick'),
    btnAddGreenscreenQuick: $('#btn-add-greenscreen-quick'),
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
    btnClipReverse: $('#btn-clip-reverse'),
    btnClipFreeze: $('#btn-clip-freeze'),
    inpTransType: $('#inp-trans-type'),
    inpTransDur: $('#inp-trans-dur'),
    valTransDur: $('#val-trans-dur'),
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
    inpClipNr: $('#inp-clip-nr'),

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

    // Inspector Overlay (O1)
    inspOvEmpty: $('#insp-ov-empty'),
    inspOvControls: $('#insp-ov-controls'),
    btnOvQuickBlur: $('#btn-ov-quick-blur'),
    btnOvQuickLogo: $('#btn-ov-quick-logo'),
    inspOvTypeBadge: $('#insp-ov-type-badge'),
    inspOvName: $('#insp-ov-name'),
    inpOvStart: $('#inp-ov-start'),
    inpOvEnd: $('#inp-ov-end'),
    inpOvX: $('#inp-ov-x'),
    valOvX: $('#val-ov-x'),
    inpOvY: $('#inp-ov-y'),
    valOvY: $('#val-ov-y'),
    ovSecBlur: $('#ov-sec-blur'),
    inpOvBlurMode: $('#inp-ov-blur-mode'),
    inpOvBlurStr: $('#inp-ov-blur-str'),
    valOvBlurStr: $('#val-ov-blur-str'),
    inpOvBw: $('#inp-ov-bw'),
    valOvBw: $('#val-ov-bw'),
    inpOvBh: $('#inp-ov-bh'),
    valOvBh: $('#val-ov-bh'),
    ovSecImage: $('#ov-sec-image'),
    inpOvScale: $('#inp-ov-scale'),
    valOvScale: $('#val-ov-scale'),
    inpOvOpacity: $('#inp-ov-opacity'),
    valOvOpacity: $('#val-ov-opacity'),
    ovSecChroma: $('#ov-sec-chroma'),
    inpOvChromaOn: $('#inp-ov-chroma-on'),
    inpOvCscale: $('#inp-ov-cscale'),
    valOvCscale: $('#val-ov-cscale'),
    inpOvKeycolor: $('#inp-ov-keycolor'),
    btnKeyGreen: $('#btn-key-green'),
    btnKeyBlue: $('#btn-key-blue'),
    inpOvSim: $('#inp-ov-sim'),
    valOvSim: $('#val-ov-sim'),
    inpOvBlend: $('#inp-ov-blend'),
    valOvBlend: $('#val-ov-blend'),
    inpOvVol: $('#inp-ov-vol'),
    btnOvMute: $('#btn-ov-mute'),

    // Inspector Text
    inspTextEmpty: $('#insp-text-empty'),
    inspTextControls: $('#insp-text-controls'),
    btnQuickAddText: $('#btn-quick-add-text'),
    inpTextContent: $('#inp-text-content'),
    inpTextFont: $('#inp-text-font'),
    inpTextAnim: $('#inp-text-anim'),
    inpTextStart: $('#inp-text-start'),
    inpTextEnd: $('#inp-text-end'),
    inpTextSize: $('#inp-text-size'),
    valTextSize: $('#val-text-size'),
    inpTextColor: $('#inp-text-color'),
    inpTextStroke: $('#inp-text-stroke'),
    inpTextBg: $('#inp-text-bg'),
    inpTextBgOn: $('#inp-text-bg-on'),
    inpTextBold: $('#inp-text-bold'),
    inpTextShadow: $('#inp-text-shadow'),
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
    inpAudioNr: $('#inp-audio-nr'),
    inpAudioFadeIn: $('#inp-audio-fade-in'),
    inpAudioFadeOut: $('#inp-audio-fade-out'),

    // Timeline
    timelineScroll: $('#timeline-scroll'),
    timelineCanvas: $('#timeline-canvas'),
    rulerCanvas: $('#ruler-canvas'),
    trackText: $('#track-text'),
    trackOverlay: $('#track-overlay'),
    trackVideo: $('#track-video'),
    trackAudio: $('#track-audio'),
    playhead: $('#playhead'),
    timelineZoom: $('#timeline-zoom'),
    btnZoomOut: $('#btn-zoom-out'),
    btnZoomIn: $('#btn-zoom-in'),
    btnZoomFit: $('#btn-zoom-fit'),
    btnTlSplit: $('#btn-tl-split'),
    btnTlFreeze: $('#btn-tl-freeze'),
    btnTlAddText: $('#btn-tl-add-text'),
    btnTlAddBlur: $('#btn-tl-add-blur'),
    btnTlDup: $('#btn-tl-dup'),
    btnTlMoveLeft: $('#btn-tl-move-left'),
    btnTlMoveRight: $('#btn-tl-move-right'),
    btnTlDelete: $('#btn-tl-delete'),
    btnTlSnap: $('#btn-tl-snap'),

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

    // Restore Banner, Shortcuts, Toast
    restoreBanner: $('#restore-banner'),
    btnRestoreYes: $('#btn-restore-yes'),
    btnRestoreNo: $('#btn-restore-no'),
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

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
      if (content && end > start) items.push({ start, end, text: content });
    }
    return items;
  }

  function serializeSrt(textClips) {
    return [...textClips]
      .sort((a, b) => a.start - b.start)
      .map((t, idx) => `${idx + 1}\n${formatSrtTime(t.start)} --> ${formatSrtTime(t.end)}\n${t.text}\n`)
      .join('\n');
  }

  function splitGraphemes(text) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      const seg = new Intl.Segmenter('my', { granularity: 'grapheme' });
      return Array.from(seg.segment(text), (s) => s.segment);
    }
    return Array.from(text);
  }

  function getMediaById(mediaId) {
    return state.mediaLibrary.find((m) => m.id === mediaId) || null;
  }

  function getClipDuration(clip) {
    if (clip.isFreezeFrame) return Math.max(0.2, Number(clip.freezeDuration || 3.0));
    const raw = Math.max(0.1, (clip.outPoint || 1) - (clip.inPoint || 0));
    const speed = Math.max(0.25, Math.min(4, clip.speed || 1));
    return raw / speed;
  }

  /**
   * Compute exact V1 timeline layout accounting for xfade transition overlaps
   * so live preview timing matches FFmpeg xfade offsets 1:1.
   */
  function getVideoTimelineLayout() {
    const items = [];
    let cursor = 0;
    state.videoClips.forEach((clip, index) => {
      const dur = getClipDuration(clip);
      let overlapIn = 0;
      if (index > 0) {
        const prevItem = items[index - 1];
        const prevTr = prevItem.clip.transition;
        if (prevTr && prevTr.type && prevTr.type !== 'none' && Number(prevTr.duration || 0) > 0.05) {
          overlapIn = Math.max(0.08, Math.min(Number(prevTr.duration), prevItem.duration * 0.45, dur * 0.45));
        }
      }
      const start = Math.max(0, cursor - overlapIn);
      const end = start + dur;
      items.push({ clip, index, start, end, duration: dur, overlapIn });
      cursor = end;
    });
    return items;
  }

  function getTotalDuration() {
    const vLayout = getVideoTimelineLayout();
    let maxT = vLayout.length ? vLayout[vLayout.length - 1].end : 0;
    state.overlayClips.forEach((o) => { if (o.end > maxT) maxT = o.end; });
    state.audioClips.forEach((a) => {
      const end = (a.startTime || 0) + Math.max(0.1, (a.outPoint || 1) - (a.inPoint || 0));
      if (end > maxT) maxT = end;
    });
    state.textClips.forEach((t) => { if (t.end > maxT) maxT = t.end; });
    return maxT;
  }

  // --- Magnetic Snap ---
  function getSnapPoints(excludeId = null) {
    const pts = [0, state.playhead];
    getVideoTimelineLayout().forEach((it) => {
      if (it.clip.id !== excludeId) pts.push(it.start, it.end);
    });
    state.textClips.forEach((t) => { if (t.id !== excludeId) pts.push(t.start, t.end); });
    state.overlayClips.forEach((o) => { if (o.id !== excludeId) pts.push(o.start, o.end); });
    state.audioClips.forEach((a) => {
      if (a.id !== excludeId) {
        const s = a.startTime || 0;
        pts.push(s, s + (a.outPoint - a.inPoint));
      }
    });
    return pts;
  }

  function snapTime(rawSec, excludeId = null) {
    if (!state.snapEnabled) return Math.max(0, rawSec);
    const threshSec = 9 / state.zoom;
    let best = rawSec;
    let bestDist = threshSec;
    for (const pt of getSnapPoints(excludeId)) {
      const d = Math.abs(rawSec - pt);
      if (d < bestDist) {
        bestDist = d;
        best = pt;
      }
    }
    return Math.max(0, best);
  }

  // --- Auto-Save (localStorage) ---
  let autosaveTimer = null;
  function scheduleAutoSave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      try {
        const hasData = state.videoClips.length || state.textClips.length || state.overlayClips.length || state.audioClips.length;
        if (!hasData) return;
        const payload = {
          version: 11,
          savedAt: Date.now(),
          projectName: state.projectName,
          aspect: state.aspect,
          mediaLibrary: state.mediaLibrary.filter((m) => m.filePath || m.fileUrl?.startsWith('data:')),
          videoClips: state.videoClips,
          overlayClips: state.overlayClips,
          audioClips: state.audioClips,
          textClips: state.textClips
        };
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
        const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        dom.autosaveStatus.textContent = `Saved ${t}`;
      } catch (_) {}
    }, 1200);
  }

  function checkAutoSaveOnBoot() {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      const count = (saved.videoClips?.length || 0) + (saved.textClips?.length || 0) + (saved.overlayClips?.length || 0);
      if (count > 0) {
        dom.restoreBanner.hidden = false;
        dom.btnRestoreYes.onclick = () => {
          state.projectName = saved.projectName || 'Restored Project';
          dom.projectName.value = state.projectName;
          state.aspect = saved.aspect || '16:9';
          dom.aspectSelect.value = state.aspect;
          state.mediaLibrary = saved.mediaLibrary || [];
          state.videoClips = saved.videoClips || [];
          state.overlayClips = saved.overlayClips || [];
          state.audioClips = saved.audioClips || [];
          state.textClips = saved.textClips || [];
          dom.restoreBanner.hidden = true;
          applyCanvasDimensions();
          syncMediaPools();
          renderAll();
          showToast('Auto-save ပရောဂျက် ပြန်ဖွင့်ပြီးပါပြီ');
        };
        dom.btnRestoreNo.onclick = () => {
          localStorage.removeItem(AUTOSAVE_KEY);
          dom.restoreBanner.hidden = true;
        };
      }
    } catch (_) {}
  }

  // --- Undo / Redo ---
  function snapshotState() {
    return JSON.stringify({
      videoClips: state.videoClips,
      overlayClips: state.overlayClips,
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
    scheduleAutoSave();
  }

  function applySnapshot(snapStr) {
    const parsed = JSON.parse(snapStr);
    state.videoClips = parsed.videoClips || [];
    state.overlayClips = parsed.overlayClips || [];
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
      if (entry && entry[lang]) el.textContent = entry[lang];
    });
  }

  function applyCanvasDimensions() {
    const dim = ASPECT_DIMENSIONS[state.aspect] || ASPECT_DIMENSIONS['16:9'];
    dom.previewCanvas.width = dim.w;
    dom.previewCanvas.height = dim.h;
    dom.monitorResLabel.textContent = `${dim.w} × ${dim.h}`;
    renderPreviewFrame();
  }

  // --- Media Pool Sync ---
  function syncMediaPools() {
    const activeV = new Set(state.videoClips.map((c) => c.id));
    for (const [cid, el] of videoPool.entries()) {
      if (!activeV.has(cid)) { el.pause(); el.removeAttribute('src'); el.load(); videoPool.delete(cid); }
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
          v.addEventListener('loadeddata', () => { if (!state.playing) renderPreviewFrame(); });
          videoPool.set(clip.id, v);
        }
      }
    });

    const activeA = new Set(state.audioClips.map((c) => c.id));
    for (const [aid, el] of audioPool.entries()) {
      if (!activeA.has(aid)) { el.pause(); el.removeAttribute('src'); el.load(); audioPool.delete(aid); }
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

    // O1 Image & Chroma Video pools
    const activeImg = new Set(state.overlayClips.filter((o) => o.type === 'image').map((o) => o.id));
    for (const [oid] of imagePool.entries()) {
      if (!activeImg.has(oid)) imagePool.delete(oid);
    }
    const activeChr = new Set(state.overlayClips.filter((o) => o.type === 'chroma').map((o) => o.id));
    for (const [oid, el] of chromaVideoPool.entries()) {
      if (!activeChr.has(oid)) { el.pause(); el.removeAttribute('src'); el.load(); chromaVideoPool.delete(oid); }
    }

    state.overlayClips.forEach((ov) => {
      const media = ov.mediaId ? getMediaById(ov.mediaId) : null;
      if (ov.type === 'image' && media && media.fileUrl && !imagePool.has(ov.id)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => renderPreviewFrame();
        img.src = media.fileUrl;
        imagePool.set(ov.id, img);
      } else if (ov.type === 'chroma' && media && media.fileUrl && !chromaVideoPool.has(ov.id)) {
        const v = document.createElement('video');
        v.src = media.fileUrl;
        v.preload = 'auto';
        v.playsInline = true;
        v.crossOrigin = 'anonymous';
        v.addEventListener('loadeddata', () => { if (!state.playing) renderPreviewFrame(); });
        chromaVideoPool.set(ov.id, v);
      }
    });
  }

  // --- Import Media ---
  let pendingQuickAction = null; // 'logo' | 'greenscreen' | null

  async function importMediaViaDialog(kind, quickAction = null) {
    pendingQuickAction = quickAction;
    if (isDesktop) {
      showToast('ဖိုင်စစ်ဆေးနေပါတယ် / Probing media...');
      const items = await api.openMediaDialog(kind);
      ingestDesktopMediaItems(items);
    } else {
      dom.browserFileInput.accept = kind === 'audio' ? 'audio/*' : kind === 'image' ? 'image/*' : kind === 'video' ? 'video/*' : 'video/*,audio/*,image/*';
      dom.browserFileInput.click();
    }
  }

  function ingestDesktopMediaItems(items) {
    if (!items || !items.length) { pendingQuickAction = null; return; }
    let addedCount = 0;
    for (const item of items) {
      if (item.error) {
        showToast(`Error: ${item.fileName} — ${item.error}`, 4000);
        continue;
      }
      const asset = {
        id: uid('media'),
        type: item.type || (item.isImage ? 'image' : item.hasVideo ? 'video' : 'audio'),
        fileName: item.fileName,
        filePath: item.filePath,
        fileUrl: item.fileUrl,
        duration: item.duration || 5,
        width: item.width || 1280,
        height: item.height || 720,
        fps: item.fps || 30,
        hasAudio: Boolean(item.hasAudio),
        thumbnail: item.thumbnail || null,
        waveform: item.waveform || []
      };
      state.mediaLibrary.push(asset);
      addedCount++;
      if (pendingQuickAction === 'logo' && asset.type === 'image') {
        addImageOverlay(asset.id);
      } else if (pendingQuickAction === 'greenscreen' && asset.type === 'video') {
        addChromaOverlay(asset.id);
      } else if (asset.type === 'video' && state.videoClips.length === 0) {
        addMediaToTimeline(asset.id);
      }
    }
    pendingQuickAction = null;
    renderMediaLibrary();
    if (addedCount > 0) showToast(`${addedCount} ဖိုင် ထည့်ပြီးပါပြီ / Imported ${addedCount} file(s)`);
  }

  async function ingestBrowserFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (isDesktop) {
      const paths = files.map((f) => api.getPathForFile(f)).filter(Boolean);
      if (paths.length) {
        const items = await api.probeFiles(paths);
        ingestDesktopMediaItems(items);
        return;
      }
    }
    for (const file of files) {
      const isImg = file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(file.name);
      const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name);
      const url = URL.createObjectURL(file);
      try {
        if (isImg) {
          const asset = {
            id: uid('media'), type: 'image', fileName: file.name, filePath: null, fileUrl: url,
            duration: 5, width: 640, height: 640, fps: 30, hasAudio: false, thumbnail: url, waveform: []
          };
          state.mediaLibrary.push(asset);
          if (pendingQuickAction === 'logo') addImageOverlay(asset.id);
        } else {
          const meta = await probeBrowserMedia(url, isAudio);
          const asset = {
            id: uid('media'), type: isAudio ? 'audio' : 'video', fileName: file.name, filePath: null, fileUrl: url,
            duration: meta.duration || 5, width: meta.width || 1280, height: meta.height || 720, fps: 30,
            hasAudio: true, thumbnail: meta.thumbnail,
            waveform: Array.from({ length: 48 }, (_, i) => 0.25 + 0.65 * Math.abs(Math.sin(i * 0.55)))
          };
          state.mediaLibrary.push(asset);
          if (pendingQuickAction === 'greenscreen' && asset.type === 'video') addChromaOverlay(asset.id);
          else if (asset.type === 'video' && state.videoClips.length === 0) addMediaToTimeline(asset.id);
        }
      } catch (_) {
        showToast(`Could not load ${file.name}`);
      }
    }
    pendingQuickAction = null;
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
        if (isAudio) return resolve({ duration, width: 0, height: 0, thumbnail: null });
        el.currentTime = Math.min(0.4, duration * 0.2);
      };
      el.onseeked = () => {
        if (isAudio) return;
        const c = document.createElement('canvas');
        c.width = 200;
        c.height = Math.max(80, Math.round((el.videoHeight / (el.videoWidth || 1)) * 200));
        c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
        resolve({
          duration: el.duration || 5, width: el.videoWidth || 1280, height: el.videoHeight || 720,
          thumbnail: c.toDataURL('image/jpeg', 0.72)
        });
      };
      el.onerror = reject;
    });
  }

  // --- Voice-Over Recorder (PC Microphone -> A1 Track) ---
  let voiceRecorder = null;
  let voiceStream = null;
  let voiceChunks = [];
  let voiceStartTs = 0;
  let voiceStartPlayhead = 0;
  let voiceTimer = null;

  async function toggleVoiceOverRecording() {
    if (voiceRecorder && voiceRecorder.state === 'recording') {
      voiceRecorder.stop();
      return;
    }
    try {
      voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceChunks = [];
      voiceStartPlayhead = state.playhead;
      voiceStartTs = Date.now();

      voiceRecorder = new MediaRecorder(voiceStream);
      voiceRecorder.ondataavailable = (e) => { if (e.data.size > 0) voiceChunks.push(e.data); };
      voiceRecorder.onstop = async () => {
        clearInterval(voiceTimer);
        dom.btnVoiceover.classList.remove('recording');
        dom.voiceoverLabel.textContent = window.MYM_I18N.voiceOverBtn[state.lang] || '🎙 Record Voice-Over';
        if (voiceStream) voiceStream.getTracks().forEach((t) => t.stop());

        const durationSec = Math.max(0.5, (Date.now() - voiceStartTs) / 1000);
        const blob = new Blob(voiceChunks, { type: 'audio/webm' });

        if (isDesktop && api.saveVoiceOver) {
          const arrBuf = await blob.arrayBuffer();
          const bytes = new Uint8Array(arrBuf);
          let bin = '';
          for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
          const base64 = btoa(bin);
          const item = await api.saveVoiceOver({ base64, durationSec });
          const asset = {
            id: uid('media'),
            type: 'audio',
            fileName: item.fileName,
            filePath: item.filePath,
            fileUrl: item.fileUrl,
            duration: item.duration || durationSec,
            hasAudio: true,
            waveform: item.waveform && item.waveform.length ? item.waveform : Array.from({ length: 48 }, () => 0.5)
          };
          state.mediaLibrary.push(asset);
          addAudioAssetAt(asset, voiceStartPlayhead);
        } else {
          const url = URL.createObjectURL(blob);
          const asset = {
            id: uid('media'),
            type: 'audio',
            fileName: `VoiceOver_${new Date().toLocaleTimeString().replace(/[:\s]/g, '_')}.webm`,
            filePath: null,
            fileUrl: url,
            duration: durationSec,
            hasAudio: true,
            waveform: Array.from({ length: 48 }, (_, i) => 0.3 + 0.6 * Math.abs(Math.sin(i * 0.7)))
          };
          state.mediaLibrary.push(asset);
          addAudioAssetAt(asset, voiceStartPlayhead);
        }
        showToast('အသံသွင်းပြီး A1 track ထဲ ထည့်ပြီးပါပြီ / Voice-Over added to A1!');
      };

      voiceRecorder.start();
      dom.btnVoiceover.classList.add('recording');
      voiceTimer = setInterval(() => {
        const sec = ((Date.now() - voiceStartTs) / 1000).toFixed(1);
        dom.voiceoverLabel.textContent = `⏹ Stop Recording (${sec}s)`;
      }, 150);
    } catch (err) {
      showToast(`Mic Error: ${err.message}`, 4000);
    }
  }

  function addAudioAssetAt(media, startTime) {
    pushHistory();
    const ac = {
      id: uid('aclip'),
      mediaId: media.id,
      name: media.fileName,
      startTime: Number(Math.max(0, startTime).toFixed(2)),
      inPoint: 0,
      outPoint: media.duration,
      duration: media.duration,
      volume: 1.0,
      mute: false,
      noiseReduction: 'medium',
      fadeIn: 0.1,
      fadeOut: 0.2
    };
    state.audioClips.push(ac);
    state.selected = { type: 'audio', id: ac.id };
    switchInspectorTab('audio');
    syncMediaPools();
    renderAll();
  }

  // --- Add Clips & Overlays ---
  function createDefaultFilter() {
    return { preset: 'none', brightness: 0, contrast: 0, saturation: 100, gamma: 1.0 };
  }

  function addMediaToTimeline(mediaId) {
    const media = getMediaById(mediaId);
    if (!media) return;
    if (media.type === 'image') {
      addImageOverlay(media.id);
      return;
    }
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
        reverse: false,
        isFreezeFrame: false,
        freezeFrameAt: 0,
        freezeDuration: 3.0,
        transition: { type: 'none', duration: 0.5 },
        rotation: 0,
        flipH: false,
        flipV: false,
        crop: { top: 0, bottom: 0, left: 0, right: 0 },
        volume: 1.0,
        mute: false,
        noiseReduction: 'none',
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
        noiseReduction: 'none',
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

  function addBlurOverlay(mode = 'blur') {
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((start + 4.0).toFixed(2));
    const ov = {
      id: uid('ov'),
      type: 'blur',
      name: mode === 'mosaic' ? 'Mosaic Box' : 'Blur Box',
      mode,
      strength: 18,
      start,
      end,
      x: 50,
      y: 50,
      width: 28,
      height: 18
    };
    state.overlayClips.push(ov);
    state.selected = { type: 'overlay', id: ov.id };
    switchInspectorTab('overlay');
    renderAll();
    showToast(mode === 'mosaic' ? 'Mosaic ဝါးကွက် ထည့်ပြီးပါပြီ (Canvas မှာ ဆွဲရွှေ့နိုင်)' : 'Blur ဝါးကွက် ထည့်ပြီးပါပြီ (Canvas မှာ ဆွဲရွှေ့နိုင်)');
  }

  function addImageOverlay(mediaId) {
    const media = getMediaById(mediaId);
    if (!media) return;
    pushHistory();
    const total = getTotalDuration();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((total > start + 1 ? total : start + 5.0).toFixed(2));
    const ov = {
      id: uid('ov'),
      type: 'image',
      mediaId: media.id,
      name: media.fileName,
      start,
      end,
      x: 88,
      y: 14,
      scale: 20,
      opacity: 0.92
    };
    state.overlayClips.push(ov);
    state.selected = { type: 'overlay', id: ov.id };
    switchInspectorTab('overlay');
    syncMediaPools();
    renderAll();
  }

  function addChromaOverlay(mediaId) {
    const media = getMediaById(mediaId);
    if (!media) return;
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((start + Math.min(media.duration || 5, 10)).toFixed(2));
    const ov = {
      id: uid('ov'),
      type: 'chroma',
      mediaId: media.id,
      name: `GS: ${media.fileName}`,
      inPoint: 0,
      start,
      end,
      x: 50,
      y: 78,
      scale: 48,
      chromaEnabled: true,
      keyColor: '#00ff00',
      similarity: 0.28,
      blend: 0.12,
      volume: 0.8,
      mute: false
    };
    state.overlayClips.push(ov);
    state.selected = { type: 'overlay', id: ov.id };
    switchInspectorTab('overlay');
    syncMediaPools();
    renderAll();
    showToast('Green Screen Overlay ကို O1 track ထဲ ထည့်ပြီးပါပြီ!');
  }

  function addTextOverlay(preset = 'subtitle') {
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((start + 4.0).toFixed(2));
    const templates = {
      title: {
        text: 'MYM Cut Studio',
        fontFamily: 'Poppins',
        animation: 'pop',
        fontSize: 64,
        color: '#ffffff',
        strokeColor: '#000000',
        bgColor: '#000000',
        bgEnabled: false,
        bold: true,
        shadow: true,
        x: 50,
        y: 48
      },
      subtitle: {
        text: 'မင်္ဂလာပါ — Subtitle Sample',
        fontFamily: 'Noto Sans Myanmar',
        animation: 'none',
        fontSize: 40,
        color: '#ffffff',
        strokeColor: '#000000',
        bgColor: '#000000',
        bgEnabled: true,
        bold: true,
        shadow: true,
        x: 50,
        y: 86
      },
      lower: {
        text: 'နည်းပညာ / Tech Review',
        fontFamily: 'Noto Sans Myanmar',
        animation: 'slideup',
        fontSize: 34,
        color: '#111111',
        strokeColor: '#000000',
        bgColor: '#e5a00d',
        bgEnabled: true,
        bold: true,
        shadow: false,
        x: 28,
        y: 84
      }
    };
    const t = templates[preset] || templates.subtitle;
    const item = {
      id: uid('tclip'),
      start,
      end,
      ...t,
      fadeIn: 0,
      fadeOut: 0
    };
    state.textClips.push(item);
    state.selected = { type: 'text', id: item.id };
    switchInspectorTab('text');
    renderAll();
  }

  // --- V1 Operations: Split, Freeze Frame, Duplicate, Move, Delete ---
  function splitSelectedOrActiveVideo() {
    const layout = getVideoTimelineLayout();
    const t = state.playhead;
    const hit = layout.find((item) => t > item.start + 0.1 && t < item.end - 0.1);
    if (!hit) {
      showToast('ဖြတ်ရန် Playhead ကို ဗီဒီယိုကလစ် အလယ်မှာ ထားပါ / Move playhead inside a clip');
      return;
    }
    if (hit.clip.isFreezeFrame) {
      pushHistory();
      const firstDur = Number((t - hit.start).toFixed(2));
      const secondDur = Number((hit.end - t).toFixed(2));
      const firstHalf = { ...JSON.parse(JSON.stringify(hit.clip)), freezeDuration: firstDur };
      const secondHalf = { ...JSON.parse(JSON.stringify(hit.clip)), id: uid('vclip'), freezeDuration: secondDur };
      state.videoClips.splice(hit.index, 1, firstHalf, secondHalf);
      state.selected = { type: 'video', id: secondHalf.id };
      syncMediaPools();
      renderAll();
      return;
    }

    pushHistory();
    const { clip, index, start } = hit;
    const speed = clip.speed || 1;
    const splitSrc = clip.inPoint + (t - start) * speed;
    const firstHalf = {
      ...JSON.parse(JSON.stringify(clip)),
      outPoint: Number(splitSrc.toFixed(3)),
      transition: { type: 'none', duration: 0.5 }
    };
    const secondHalf = {
      ...JSON.parse(JSON.stringify(clip)),
      id: uid('vclip'),
      inPoint: Number(splitSrc.toFixed(3))
    };
    state.videoClips.splice(index, 1, firstHalf, secondHalf);
    state.selected = { type: 'video', id: secondHalf.id };
    syncMediaPools();
    renderAll();
    showToast('ဗီဒီယို ဖြတ်ပြီးပါပြီ / Clip split');
  }

  function insertFreezeFrameAtPlayhead() {
    const layout = getVideoTimelineLayout();
    const t = state.playhead;
    const hit = layout.find((item) => t >= item.start && t <= item.end) || (layout.length ? layout[0] : null);
    if (!hit) {
      showToast('Freeze Frame ထည့်ရန် V1 မှာ ဗီဒီယို အရင်ထည့်ပါ');
      return;
    }
    pushHistory();
    const { clip, index, start, end } = hit;
    const speed = clip.speed || 1;
    const clampedLocal = Math.max(0, Math.min(end - start, t - start));
    const sourceTime = clip.isFreezeFrame
      ? clip.freezeFrameAt
      : Number((clip.inPoint + clampedLocal * speed).toFixed(3));

    const freezeClip = {
      ...JSON.parse(JSON.stringify(clip)),
      id: uid('vclip'),
      name: `❄ Freeze (${clip.name})`,
      isFreezeFrame: true,
      freezeFrameAt: sourceTime,
      freezeDuration: 3.0,
      speed: 1.0,
      reverse: false,
      mute: true,
      transition: { type: 'none', duration: 0.5 }
    };

    if (!clip.isFreezeFrame && t > start + 0.15 && t < end - 0.15) {
      const firstHalf = { ...JSON.parse(JSON.stringify(clip)), outPoint: sourceTime, transition: { type: 'none', duration: 0.5 } };
      const secondHalf = { ...JSON.parse(JSON.stringify(clip)), id: uid('vclip'), inPoint: sourceTime };
      state.videoClips.splice(index, 1, firstHalf, freezeClip, secondHalf);
    } else {
      state.videoClips.splice(index + 1, 0, freezeClip);
    }

    state.selected = { type: 'video', id: freezeClip.id };
    syncMediaPools();
    renderAll();
    showToast('3s Freeze Frame ထည့်ပြီးပါပြီ!');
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
    } else if (type === 'overlay') {
      const orig = state.overlayClips.find((c) => c.id === id);
      if (!orig) return;
      const dur = orig.end - orig.start;
      const copy = { ...JSON.parse(JSON.stringify(orig)), id: uid('ov'), start: orig.end + 0.1, end: orig.end + 0.1 + dur };
      state.overlayClips.push(copy);
      state.selected = { type: 'overlay', id: copy.id };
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
    if (type === 'video') state.videoClips = state.videoClips.filter((c) => c.id !== id);
    else if (type === 'overlay') state.overlayClips = state.overlayClips.filter((c) => c.id !== id);
    else if (type === 'text') state.textClips = state.textClips.filter((c) => c.id !== id);
    else if (type === 'audio') state.audioClips = state.audioClips.filter((c) => c.id !== id);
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

  function drawVideoClipFrame(targetCtx, clip, cw, ch, offsetX = 0, zoomScale = 1, alpha = 1) {
    const v = videoPool.get(clip.id);
    if (!v || v.readyState < 2) return;
    const vw = v.videoWidth || 1280;
    const vh = v.videoHeight || 720;
    const crop = clip.crop || {};
    const cL = ((crop.left || 0) / 100) * vw;
    const cR = ((crop.right || 0) / 100) * vw;
    const cT = ((crop.top || 0) / 100) * vh;
    const cB = ((crop.bottom || 0) / 100) * vh;
    const sw = Math.max(10, vw - cL - cR);
    const sh = Math.max(10, vh - cT - cB);

    const rot = ((clip.rotation || 0) % 360 + 360) % 360;
    const swapped = rot === 90 || rot === 270;
    const effW = swapped ? sh : sw;
    const effH = swapped ? sw : sh;
    const scale = Math.min(cw / effW, ch / effH) * zoomScale;
    const drawW = sw * scale;
    const drawH = sh * scale;

    targetCtx.save();
    targetCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
    targetCtx.filter = buildCssFilter(clip.filter);
    targetCtx.translate(cw / 2 + offsetX, ch / 2);
    targetCtx.rotate((rot * Math.PI) / 180);
    targetCtx.scale(clip.flipH ? -1 : 1, clip.flipV ? -1 : 1);
    targetCtx.drawImage(v, cL, cT, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
    targetCtx.restore();
  }

  function hexToRgb(hex) {
    const clean = (hex || '#00ff00').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
    const num = parseInt(full, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function hexToRgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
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

  function drawTextItemOnContext(targetCtx, item, canvasW, canvasH, currentTime, overrideText = null) {
    const fullText = overrideText !== null ? overrideText : String(item.text || '');
    let displayText = fullText;
    let alpha = 1;
    let yOffset = 0;
    let scaleAnim = 1;

    if (currentTime !== null) {
      const elapsed = Math.max(0, currentTime - item.start);
      const dur = Math.max(0.1, item.end - item.start);
      const anim = item.animation || 'none';

      if (anim === 'typewriter') {
        const glyphs = splitGraphemes(fullText);
        const revealDur = Math.min(1.6, dur * 0.65);
        const prog = Math.min(1, elapsed / Math.max(0.1, revealDur));
        const count = Math.max(1, Math.ceil(glyphs.length * prog));
        displayText = glyphs.slice(0, count).join('');
      } else if (anim === 'fade') {
        alpha = Math.min(1, elapsed / Math.max(0.25, item.fadeIn || 0.35));
      } else if (anim === 'slideup') {
        const d = Math.min(0.45, dur * 0.4);
        const p = Math.min(1, elapsed / Math.max(0.1, d));
        alpha = p;
        yOffset = Math.round(canvasH * 0.07 * (1 - p));
      } else if (anim === 'pop') {
        const d = Math.min(0.30, dur * 0.35);
        const p = Math.min(1, elapsed / Math.max(0.1, d));
        alpha = p;
        scaleAnim = 0.72 + 0.28 * p + (p < 1 ? 0.08 * Math.sin(p * Math.PI) : 0);
      }

      const fi = Number(item.fadeIn || 0);
      const fo = Number(item.fadeOut || 0);
      if (fi > 0.01 && elapsed < fi) alpha = Math.min(alpha, elapsed / fi);
      if (fo > 0.01 && item.end - currentTime < fo) alpha = Math.min(alpha, Math.max(0, (item.end - currentTime) / fo));
    }

    const lines = displayText.split('\n');
    if (!lines.length || !displayText.trim()) return null;

    const scale = canvasH / 720;
    const fontSize = Math.round((item.fontSize || 40) * scale);
    const lineHeight = Math.round(fontSize * 1.38);
    const cx = (Number(item.x ?? 50) / 100) * canvasW;
    const cy = (Number(item.y ?? 86) / 100) * canvasH + yOffset;
    const fontFamily = item.fontFamily || 'Noto Sans Myanmar';

    targetCtx.save();
    targetCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
    targetCtx.translate(cx, cy);
    targetCtx.scale(scaleAnim, scaleAnim);
    targetCtx.font = `${item.bold ? '700 ' : '500 '}${fontSize}px "${fontFamily}", "Noto Sans Myanmar", "Inter", sans-serif`;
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

    if (item.bgEnabled) {
      targetCtx.fillStyle = hexToRgba(item.bgColor || '#000000', 0.78);
      roundRect(targetCtx, -boxW / 2, -boxH / 2, boxW, boxH, Math.round(10 * scale));
      targetCtx.fill();
    }

    if (item.shadow) {
      targetCtx.shadowColor = 'rgba(0,0,0,0.65)';
      targetCtx.shadowBlur = Math.round(8 * scale);
      targetCtx.shadowOffsetY = Math.round(3 * scale);
    }

    targetCtx.lineJoin = 'round';
    targetCtx.lineWidth = Math.max(2, Math.round(fontSize * 0.1));
    targetCtx.strokeStyle = item.strokeColor || '#000000';
    targetCtx.fillStyle = item.color || '#ffffff';

    const firstY = -((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, idx) => {
      const ly = firstY + idx * lineHeight;
      if (!item.bgEnabled || item.strokeColor) targetCtx.strokeText(line, 0, ly);
      targetCtx.fillText(line, 0, ly);
    });

    targetCtx.restore();
    return { x: cx - boxW / 2, y: cy - boxH / 2, w: boxW, h: boxH };
  }

  let activeHitboxes = []; // { type: 'text'|'overlay', id, box }

  function renderPreviewFrame() {
    const cw = dom.previewCanvas.width;
    const ch = dom.previewCanvas.height;
    const t = state.playhead;

    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cw, ch);

    const hasAnything = state.videoClips.length || state.textClips.length || state.overlayClips.length;
    dom.emptyStageOverlay.style.display = hasAnything ? 'none' : 'flex';

    // 1. V1 Video Track + Live Transitions
    const layout = getVideoTimelineLayout();
    const activeItems = layout.filter((it) => t >= it.start && t < it.end);
    if (activeItems.length === 0 && layout.length && Math.abs(t - layout[layout.length - 1].end) < 0.05) {
      activeItems.push(layout[layout.length - 1]);
    }

    if (activeItems.length === 1) {
      drawVideoClipFrame(ctx, activeItems[0].clip, cw, ch);
    } else if (activeItems.length >= 2) {
      // Render Transition between outgoing (A) and incoming (B)
      const outItem = activeItems[0];
      const inItem = activeItems[1];
      const tr = outItem.clip.transition || { type: 'fade', duration: 0.5 };
      const td = Math.max(0.08, inItem.overlapIn || tr.duration || 0.5);
      const p = Math.max(0, Math.min(1, (t - inItem.start) / td));

      if (tr.type === 'fadeblack') {
        if (p < 0.5) drawVideoClipFrame(ctx, outItem.clip, cw, ch, 0, 1, 1 - p * 2);
        else drawVideoClipFrame(ctx, inItem.clip, cw, ch, 0, 1, (p - 0.5) * 2);
      } else if (tr.type === 'slideleft') {
        drawVideoClipFrame(ctx, outItem.clip, cw, ch, -cw * p, 1, 1);
        drawVideoClipFrame(ctx, inItem.clip, cw, ch, cw * (1 - p), 1, 1);
      } else if (tr.type === 'slideright') {
        drawVideoClipFrame(ctx, outItem.clip, cw, ch, cw * p, 1, 1);
        drawVideoClipFrame(ctx, inItem.clip, cw, ch, -cw * (1 - p), 1, 1);
      } else if (tr.type === 'wipeleft') {
        drawVideoClipFrame(ctx, outItem.clip, cw, ch);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, cw * p, ch);
        ctx.clip();
        drawVideoClipFrame(ctx, inItem.clip, cw, ch);
        ctx.restore();
      } else if (tr.type === 'zoomin') {
        drawVideoClipFrame(ctx, outItem.clip, cw, ch, 0, 1 + p * 0.35, 1 - p);
        drawVideoClipFrame(ctx, inItem.clip, cw, ch, 0, 1, p);
      } else {
        // fade / dissolve
        drawVideoClipFrame(ctx, outItem.clip, cw, ch, 0, 1, 1);
        drawVideoClipFrame(ctx, inItem.clip, cw, ch, 0, 1, p);
      }
    }

    // 2. O1 Visual Overlays (Blur/Mosaic, Image/Logo, Green Screen Chroma Key)
    activeHitboxes = [];
    state.overlayClips.forEach((ov) => {
      if (t < ov.start || t > ov.end) return;

      if (ov.type === 'blur') {
        const bw = Math.max(20, (cw * (ov.width || 26)) / 100);
        const bh = Math.max(20, (ch * (ov.height || 18)) / 100);
        const bx = Math.max(0, Math.min(cw - bw, (cw * (ov.x ?? 50)) / 100 - bw / 2));
        const by = Math.max(0, Math.min(ch - bh, (ch * (ov.y ?? 50)) / 100 - bh / 2));
        const str = Number(ov.strength || 18);

        ctx.save();
        if (ov.mode === 'mosaic') {
          const pxSize = Math.max(4, Math.round(str * 0.8));
          const sw = Math.max(2, Math.floor(bw / pxSize));
          const sh = Math.max(2, Math.floor(bh / pxSize));
          fxCanvas.width = sw;
          fxCanvas.height = sh;
          fxCtx.imageSmoothingEnabled = false;
          fxCtx.drawImage(dom.previewCanvas, bx, by, bw, bh, 0, 0, sw, sh);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(fxCanvas, 0, 0, sw, sh, bx, by, bw, bh);
        } else {
          ctx.beginPath();
          ctx.rect(bx, by, bw, bh);
          ctx.clip();
          ctx.filter = `blur(${Math.round(str * 0.7)}px)`;
          ctx.drawImage(dom.previewCanvas, 0, 0);
        }
        ctx.restore();

        // Subtle frame guide for blur box when selected or when stage is blank
        const isSel = state.selected?.type === 'overlay' && state.selected.id === ov.id;
        ctx.save();
        ctx.strokeStyle = isSel ? '#e5a00d' : 'rgba(224, 122, 95, 0.55)';
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.restore();
        activeHitboxes.push({ type: 'overlay', id: ov.id, box: { x: bx, y: by, w: bw, h: bh } });
      } else if (ov.type === 'image') {
        const img = imagePool.get(ov.id);
        if (img && img.complete && img.naturalWidth > 0) {
          const drawW = (cw * (ov.scale || 20)) / 100;
          const drawH = drawW * (img.naturalHeight / img.naturalWidth);
          const bx = (cw * (ov.x ?? 88)) / 100 - drawW / 2;
          const by = (ch * (ov.y ?? 14)) / 100 - drawH / 2;
          ctx.save();
          ctx.globalAlpha = Math.max(0.05, Math.min(1, Number(ov.opacity ?? 1)));
          ctx.drawImage(img, bx, by, drawW, drawH);
          ctx.restore();

          if (state.selected?.type === 'overlay' && state.selected.id === ov.id) {
            ctx.save();
            ctx.strokeStyle = '#e5a00d';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(bx - 3, by - 3, drawW + 6, drawH + 6);
            ctx.restore();
          }
          activeHitboxes.push({ type: 'overlay', id: ov.id, box: { x: bx, y: by, w: drawW, h: drawH } });
        }
      } else if (ov.type === 'chroma') {
        const v = chromaVideoPool.get(ov.id);
        if (v && v.readyState >= 2) {
          const drawW = Math.round((cw * (ov.scale || 48)) / 100);
          const drawH = Math.round(drawW * ((v.videoHeight || 720) / (v.videoWidth || 1280)));
          const bx = (cw * (ov.x ?? 50)) / 100 - drawW / 2;
          const by = (ch * (ov.y ?? 78)) / 100 - drawH / 2;

          if (ov.chromaEnabled !== false) {
            const pw = Math.min(360, drawW);
            const ph = Math.max(20, Math.round(pw * (drawH / drawW)));
            fxCanvas.width = pw;
            fxCanvas.height = ph;
            fxCtx.drawImage(v, 0, 0, pw, ph);
            const frame = fxCtx.getImageData(0, 0, pw, ph);
            const data = frame.data;
            const key = hexToRgb(ov.keyColor || '#00ff00');
            const simDist = (Number(ov.similarity ?? 0.28)) * 442;
            const blendDist = (Number(ov.blend ?? 0.12)) * 442;

            for (let i = 0; i < data.length; i += 4) {
              const dr = data[i] - key.r;
              const dg = data[i + 1] - key.g;
              const db = data[i + 2] - key.b;
              const dist = Math.sqrt(dr * dr + dg * dg + db * db);
              if (dist < simDist) {
                data[i + 3] = 0;
              } else if (blendDist > 1 && dist < simDist + blendDist) {
                data[i + 3] = Math.round(((dist - simDist) / blendDist) * 255);
              }
            }
            fxCtx.putImageData(frame, 0, 0);
            ctx.drawImage(fxCanvas, 0, 0, pw, ph, bx, by, drawW, drawH);
          } else {
            ctx.drawImage(v, bx, by, drawW, drawH);
          }

          if (state.selected?.type === 'overlay' && state.selected.id === ov.id) {
            ctx.save();
            ctx.strokeStyle = '#e5a00d';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(bx - 3, by - 3, drawW + 6, drawH + 6);
            ctx.restore();
          }
          activeHitboxes.push({ type: 'overlay', id: ov.id, box: { x: bx, y: by, w: drawW, h: drawH } });
        }
      }
    });

    // 3. T1 Text / Subtitle Overlays
    state.textClips.forEach((tc) => {
      if (t >= tc.start && t <= tc.end) {
        const box = drawTextItemOnContext(ctx, tc, cw, ch, t);
        if (box) {
          activeHitboxes.push({ type: 'text', id: tc.id, box });
          if (state.selected?.type === 'text' && state.selected.id === tc.id) {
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

    for (const item of layout) {
      const v = videoPool.get(item.clip.id);
      if (!v) continue;
      const isActive = t >= item.start && t < item.end;
      if (isActive) {
        const clip = item.clip;
        if (clip.isFreezeFrame) {
          if (!v.paused) v.pause();
          const target = clip.freezeFrameAt || 0;
          if (forceSeek || Math.abs(v.currentTime - target) > 0.15) {
            try { v.currentTime = target; } catch (_) {}
          }
          continue;
        }
        const speed = clip.speed || 1;
        const offsetSrc = (t - item.start) * speed;
        const targetSrc = clip.reverse
          ? Math.max(clip.inPoint, clip.outPoint - offsetSrc)
          : Math.min(clip.outPoint, clip.inPoint + offsetSrc);

        v.playbackRate = Math.max(0.25, Math.min(4, speed));
        v.muted = Boolean(clip.mute) || Boolean(clip.reverse) || state.masterVolume === 0;
        v.volume = Math.max(0, Math.min(1, (clip.volume ?? 1) * state.masterVolume));

        if (clip.reverse) {
          if (!v.paused) v.pause();
          try { v.currentTime = Math.max(0, targetSrc); } catch (_) {}
        } else {
          if (forceSeek || Math.abs(v.currentTime - targetSrc) > 0.25) {
            try { v.currentTime = Math.min(v.duration || targetSrc, Math.max(0, targetSrc)); } catch (_) {}
          }
          if (state.playing && v.paused) v.play().catch(() => {});
          else if (!state.playing && !v.paused) v.pause();
        }
      } else {
        if (!v.paused) v.pause();
      }
    }

    // Sync Chroma Video Overlays (O1)
    for (const ov of state.overlayClips) {
      if (ov.type !== 'chroma') continue;
      const v = chromaVideoPool.get(ov.id);
      if (!v) continue;
      if (t >= ov.start && t < ov.end) {
        const target = (ov.inPoint || 0) + (t - ov.start);
        v.muted = Boolean(ov.mute) || state.masterVolume === 0;
        v.volume = Math.max(0, Math.min(1, (ov.volume ?? 0.8) * state.masterVolume));
        if (forceSeek || Math.abs(v.currentTime - target) > 0.25) {
          try { v.currentTime = Math.min(v.duration || target, Math.max(0, target)); } catch (_) {}
        }
        if (state.playing && v.paused) v.play().catch(() => {});
        else if (!state.playing && !v.paused) v.pause();
      } else if (!v.paused) {
        v.pause();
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
        if (state.playing && a.paused) a.play().catch(() => {});
        else if (!state.playing && !a.paused) a.pause();
      } else if (!a.paused) {
        a.pause();
      }
    }
  }

  function startPlayback() {
    const total = getTotalDuration();
    if (total <= 0) {
      showToast('Timeline မှာ ဗီဒီယို မရှိသေးပါ / Timeline is empty');
      return;
    }
    if (state.playhead >= total - 0.04) state.playhead = 0;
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
    for (const v of chromaVideoPool.values()) v.pause();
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
      const gsBtnHtml = m.type === 'video' ? `<button class="media-add-btn gs" title="Add as Green Screen Overlay (O1)">GS</button>` : '';
      const addTitle = m.type === 'image' ? 'Add Logo/Image Overlay (O1)' : m.type === 'audio' ? 'Add to Audio Track (A1)' : 'Add to Video Track (V1)';

      row.innerHTML = `
        <div class="media-thumb">${m.thumbnail ? `<img src="${m.thumbnail}" alt="">` : (m.type === 'audio' ? '♫' : m.type === 'image' ? '🖼' : '🎬')}</div>
        <div class="media-info">
          <div class="media-name" title="${escapeHtml(m.fileName)}">${escapeHtml(m.fileName)}</div>
          <div class="media-meta">${m.type.toUpperCase()} • ${m.type === 'image' ? `${m.width}×${m.height}` : formatTime(m.duration)}</div>
        </div>
        <div class="media-item-actions">
          ${gsBtnHtml}
          <button class="media-add-btn main-add" title="${addTitle}">+</button>
        </div>
      `;
      row.querySelector('.main-add').addEventListener('click', (e) => {
        e.stopPropagation();
        addMediaToTimeline(m.id);
      });
      const gsBtn = row.querySelector('.gs');
      if (gsBtn) {
        gsBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          addChromaOverlay(m.id);
        });
      }
      row.addEventListener('dblclick', () => addMediaToTimeline(m.id));
      dom.mediaList.appendChild(row);
    });
  }

  function renderFilterAndTransitionGrids() {
    const vc = getSelectedVideoClip();
    const activePreset = vc ? (vc.filter?.preset || 'none') : null;
    const activeTrans = vc ? (vc.transition?.type || 'none') : null;

    [dom.leftFilterGrid, dom.inspFilterGrid].forEach((container) => {
      container.innerHTML = '';
      FILTER_PRESETS.forEach((p) => {
        const btn = document.createElement('button');
        btn.className = `preset-btn${activePreset === p.id ? ' active' : ''}`;
        btn.innerHTML = `<span class="preset-swatch" style="background:${p.swatch}"></span><span>${p.name}</span>`;
        btn.addEventListener('click', () => {
          const clip = getSelectedVideoClip();
          if (!clip) return showToast('Timeline (V1) ပေါ်က ဗီဒီယိုတစ်ခုကို အရင်ရွေးပါ');
          pushHistory();
          clip.filter = clip.filter || createDefaultFilter();
          clip.filter.preset = p.id;
          renderFilterAndTransitionGrids();
          renderPreviewFrame();
        });
        container.appendChild(btn);
      });
    });

    dom.leftTransitionGrid.innerHTML = '';
    TRANSITION_PRESETS.forEach((tr) => {
      const btn = document.createElement('button');
      btn.className = `preset-btn${activeTrans === tr.id ? ' active' : ''}`;
      btn.innerHTML = `<span>⇄ ${tr.name}</span>`;
      btn.addEventListener('click', () => {
        const clip = getSelectedVideoClip();
        if (!clip) return showToast('Transition ထည့်ရန် V1 ဗီဒီယိုတစ်ခုကို အရင်ရွေးပါ');
        pushHistory();
        clip.transition = { type: tr.id, duration: clip.transition?.duration || 0.5 };
        renderAll();
        showToast(`Transition: ${tr.name}`);
      });
      dom.leftTransitionGrid.appendChild(btn);
    });
  }

  function getSelectedVideoClip() {
    return state.selected?.type === 'video' ? state.videoClips.find((c) => c.id === state.selected.id) || null : null;
  }
  function getSelectedOverlayClip() {
    return state.selected?.type === 'overlay' ? state.overlayClips.find((c) => c.id === state.selected.id) || null : null;
  }
  function getSelectedTextClip() {
    return state.selected?.type === 'text' ? state.textClips.find((c) => c.id === state.selected.id) || null : null;
  }
  function getSelectedAudioClip() {
    return state.selected?.type === 'audio' ? state.audioClips.find((c) => c.id === state.selected.id) || null : null;
  }

  function switchInspectorTab(tabName) {
    $$('[data-inspector-tab]').forEach((b) => b.classList.toggle('active', b.dataset.inspectorTab === tabName));
    $$('[id^="inspector-tab-"]').forEach((s) => s.classList.toggle('active', s.id === `inspector-tab-${tabName}`));
  }

  function renderInspector() {
    // Video & Color
    const vc = getSelectedVideoClip();
    dom.inspVideoEmpty.hidden = Boolean(vc);
    dom.inspVideoControls.hidden = !vc;
    dom.inspColorEmpty.hidden = Boolean(vc);
    dom.inspColorControls.hidden = !vc;

    if (vc) {
      dom.inspClipName.textContent = vc.name;
      dom.inspClipDur.textContent = `${getClipDuration(vc).toFixed(2)}s`;
      dom.inpTrimIn.value = vc.isFreezeFrame ? '0.00' : vc.inPoint.toFixed(2);
      dom.inpTrimOut.value = vc.isFreezeFrame ? vc.freezeDuration.toFixed(2) : vc.outPoint.toFixed(2);
      dom.inpTrimIn.disabled = Boolean(vc.isFreezeFrame);
      dom.inpSpeed.value = vc.speed;
      dom.inpSpeed.disabled = Boolean(vc.isFreezeFrame);
      dom.valSpeed.textContent = `${Number(vc.speed).toFixed(2)}x`;
      $$('#speed-presets .chip').forEach((ch) => ch.classList.toggle('active', Math.abs(Number(ch.dataset.speed) - vc.speed) < 0.02));
      dom.btnClipReverse.classList.toggle('active-toggle', Boolean(vc.reverse));

      const tr = vc.transition || { type: 'none', duration: 0.5 };
      dom.inpTransType.value = tr.type || 'none';
      dom.inpTransDur.value = tr.duration || 0.5;
      dom.valTransDur.textContent = `${Number(tr.duration || 0.5).toFixed(1)}s`;

      dom.valRotation.textContent = `${vc.rotation || 0}°`;
      dom.btnFlipH.classList.toggle('active-toggle', Boolean(vc.flipH));
      dom.btnFlipV.classList.toggle('active-toggle', Boolean(vc.flipV));

      const crop = vc.crop || { top: 0, bottom: 0, left: 0, right: 0 };
      dom.inpCropTop.value = crop.top || 0; dom.valCropTop.textContent = `${crop.top || 0}%`;
      dom.inpCropBottom.value = crop.bottom || 0; dom.valCropBottom.textContent = `${crop.bottom || 0}%`;
      dom.inpCropLeft.value = crop.left || 0; dom.valCropLeft.textContent = `${crop.left || 0}%`;
      dom.inpCropRight.value = crop.right || 0; dom.valCropRight.textContent = `${crop.right || 0}%`;

      const volPct = Math.round((vc.volume ?? 1) * 100);
      dom.inpClipVol.value = volPct;
      dom.valClipVol.textContent = vc.mute ? 'Muted' : `${volPct}%`;
      dom.btnClipMute.textContent = vc.mute ? '🔇' : '🔊';
      dom.btnClipMute.classList.toggle('active-toggle', Boolean(vc.mute));
      dom.inpClipNr.value = vc.noiseReduction || 'none';

      const f = vc.filter || createDefaultFilter();
      dom.inpBrightness.value = f.brightness || 0; dom.valBrightness.textContent = String(f.brightness || 0);
      dom.inpContrast.value = f.contrast || 0; dom.valContrast.textContent = String(f.contrast || 0);
      dom.inpSaturation.value = f.saturation ?? 100; dom.valSaturation.textContent = `${f.saturation ?? 100}%`;
      dom.inpGamma.value = f.gamma ?? 1; dom.valGamma.textContent = Number(f.gamma ?? 1).toFixed(2);
    }
    renderFilterAndTransitionGrids();

    // O1 Overlay Inspector
    const ov = getSelectedOverlayClip();
    dom.inspOvEmpty.hidden = Boolean(ov);
    dom.inspOvControls.hidden = !ov;
    if (ov) {
      dom.inspOvTypeBadge.textContent = ov.type.toUpperCase();
      dom.inspOvName.textContent = ov.name;
      dom.inpOvStart.value = ov.start.toFixed(2);
      dom.inpOvEnd.value = ov.end.toFixed(2);
      dom.inpOvX.value = Math.round(ov.x ?? 50); dom.valOvX.textContent = `${Math.round(ov.x ?? 50)}%`;
      dom.inpOvY.value = Math.round(ov.y ?? 50); dom.valOvY.textContent = `${Math.round(ov.y ?? 50)}%`;

      dom.ovSecBlur.hidden = ov.type !== 'blur';
      dom.ovSecImage.hidden = ov.type !== 'image';
      dom.ovSecChroma.hidden = ov.type !== 'chroma';

      if (ov.type === 'blur') {
        dom.inpOvBlurMode.value = ov.mode || 'blur';
        dom.inpOvBlurStr.value = ov.strength || 18; dom.valOvBlurStr.textContent = String(ov.strength || 18);
        dom.inpOvBw.value = ov.width || 26; dom.valOvBw.textContent = `${ov.width || 26}%`;
        dom.inpOvBh.value = ov.height || 18; dom.valOvBh.textContent = `${ov.height || 18}%`;
      } else if (ov.type === 'image') {
        dom.inpOvScale.value = ov.scale || 20; dom.valOvScale.textContent = `${ov.scale || 20}%`;
        const opPct = Math.round((ov.opacity ?? 0.92) * 100);
        dom.inpOvOpacity.value = opPct; dom.valOvOpacity.textContent = `${opPct}%`;
      } else if (ov.type === 'chroma') {
        dom.inpOvChromaOn.checked = ov.chromaEnabled !== false;
        dom.inpOvCscale.value = ov.scale || 48; dom.valOvCscale.textContent = `${ov.scale || 48}%`;
        dom.inpOvKeycolor.value = ov.keyColor || '#00ff00';
        dom.inpOvSim.value = Math.round((ov.similarity ?? 0.28) * 100);
        dom.valOvSim.textContent = Number(ov.similarity ?? 0.28).toFixed(2);
        dom.inpOvBlend.value = Math.round((ov.blend ?? 0.12) * 100);
        dom.valOvBlend.textContent = Number(ov.blend ?? 0.12).toFixed(2);
        dom.inpOvVol.value = Math.round((ov.volume ?? 0.8) * 100);
        dom.btnOvMute.textContent = ov.mute ? '🔇' : '🔊';
      }
    }

    // Text Inspector
    const tc = getSelectedTextClip();
    dom.inspTextEmpty.hidden = Boolean(tc);
    dom.inspTextControls.hidden = !tc;
    if (tc) {
      dom.inpTextContent.value = tc.text;
      dom.inpTextFont.value = tc.fontFamily || 'Noto Sans Myanmar';
      dom.inpTextAnim.value = tc.animation || 'none';
      dom.inpTextStart.value = tc.start.toFixed(2);
      dom.inpTextEnd.value = tc.end.toFixed(2);
      dom.inpTextSize.value = tc.fontSize; dom.valTextSize.textContent = `${tc.fontSize}px`;
      dom.inpTextColor.value = tc.color;
      dom.inpTextStroke.value = tc.strokeColor;
      dom.inpTextBg.value = tc.bgColor;
      dom.inpTextBgOn.checked = Boolean(tc.bgEnabled);
      dom.inpTextBold.checked = Boolean(tc.bold);
      dom.inpTextShadow.checked = tc.shadow !== false;
      dom.inpTextX.value = Math.round(tc.x); dom.valTextX.textContent = `${Math.round(tc.x)}%`;
      dom.inpTextY.value = Math.round(tc.y); dom.valTextY.textContent = `${Math.round(tc.y)}%`;
      dom.inpTextFadeIn.value = tc.fadeIn ?? 0;
      dom.inpTextFadeOut.value = tc.fadeOut ?? 0;
    }

    // Audio Inspector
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
      dom.inpAudioNr.value = ac.noiseReduction || 'none';
      dom.inpAudioFadeIn.value = ac.fadeIn ?? 0.5;
      dom.inpAudioFadeOut.value = ac.fadeOut ?? 0.8;
    }
  }

  // --- Timeline Rendering (4 Tracks: T1, O1, V1, A1) ---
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
      rc.moveTo(x, isMajor ? 7 : 18);
      rc.lineTo(x, 26);
      rc.stroke();
      if (isMajor) {
        const m = Math.floor(s / 60);
        const sc = s % 60;
        rc.fillText(`${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')}`, x + 4, 3);
      }
    }
  }

  function renderTimeline() {
    const pps = state.zoom;
    const totalDur = Math.max(20, getTotalDuration() + 8);
    const widthPx = Math.max(dom.timelineScroll.clientWidth, Math.ceil(totalDur * pps));
    dom.timelineCanvas.style.width = `${widthPx}px`;
    renderRuler(widthPx);

    // 1. Video Track (V1) with Drag-to-Reorder + Transition Badges
    dom.trackVideo.innerHTML = '';
    const vLayout = getVideoTimelineLayout();
    vLayout.forEach(({ clip, index, start, end, duration }) => {
      const media = getMediaById(clip.mediaId);
      const el = document.createElement('div');
      el.className = `tl-clip tl-clip-video${clip.isFreezeFrame ? ' freeze' : ''}${state.selected?.type === 'video' && state.selected.id === clip.id ? ' selected' : ''}`;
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
      if (clip.isFreezeFrame) tags.push('❄');
      if (clip.reverse) tags.push('⇄REV');
      if (Math.abs((clip.speed || 1) - 1) > 0.01) tags.push(`${clip.speed}x`);
      if (clip.noiseReduction && clip.noiseReduction !== 'none') tags.push('NR');
      if (clip.mute && !clip.isFreezeFrame) tags.push('🔇');
      meta.textContent = tags.join(' • ');
      el.appendChild(meta);

      const hLeft = document.createElement('div');
      hLeft.className = 'trim-handle left';
      const hRight = document.createElement('div');
      hRight.className = 'trim-handle right';
      el.appendChild(hLeft);
      el.appendChild(hRight);

      // Click select + Drag to reorder V1 clips!
      el.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        state.selected = { type: 'video', id: clip.id };
        switchInspectorTab('video');
        renderTimeline();
        renderInspector();

        if (state.videoClips.length > 1) {
          const startX = e.clientX;
          let moved = false;
          const onMove = (ev) => {
            const dx = ev.clientX - startX;
            if (!moved && Math.abs(dx) > 14) {
              moved = true;
              el.classList.add('dragging-reorder');
            }
          };
          const onUp = (ev) => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            el.classList.remove('dragging-reorder');
            if (!moved) return;
            const rect = dom.trackVideo.getBoundingClientRect();
            const dropSec = Math.max(0, (ev.clientX - rect.left) / state.zoom);
            const curLayout = getVideoTimelineLayout();
            let targetIdx = curLayout.length - 1;
            for (let k = 0; k < curLayout.length; k++) {
              if (dropSec < (curLayout[k].start + curLayout[k].end) / 2) {
                targetIdx = k;
                break;
              }
            }
            if (targetIdx !== index) {
              pushHistory();
              const [picked] = state.videoClips.splice(index, 1);
              state.videoClips.splice(targetIdx, 0, picked);
              renderAll();
              showToast('ဗီဒီယိုကလစ် နေရာပြောင်းပြီးပါပြီ');
            }
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        }
      });

      attachTrimDrag(hLeft, (dtSec) => {
        if (clip.isFreezeFrame) return;
        const speed = clip.speed || 1;
        clip.inPoint = Number(Math.max(0, Math.min(clip.outPoint - 0.15, clip.inPoint + dtSec * speed)).toFixed(3));
      });
      attachTrimDrag(hRight, (dtSec) => {
        if (clip.isFreezeFrame) {
          clip.freezeDuration = Number(Math.max(0.3, Math.min(30, clip.freezeDuration + dtSec)).toFixed(2));
          return;
        }
        const speed = clip.speed || 1;
        clip.outPoint = Number(Math.max(clip.inPoint + 0.15, Math.min(clip.duration, clip.outPoint + dtSec * speed)).toFixed(3));
      });

      dom.trackVideo.appendChild(el);

      // Render Transition Badge at boundary to next clip
      if (index < vLayout.length - 1 && clip.transition && clip.transition.type && clip.transition.type !== 'none') {
        const badge = document.createElement('div');
        badge.className = 'tl-trans-badge';
        badge.style.left = `${(end - (vLayout[index + 1].overlapIn || 0) / 2) * pps}px`;
        badge.textContent = `⇄ ${Number(clip.transition.duration || 0.5).toFixed(1)}s`;
        dom.trackVideo.appendChild(badge);
      }
    });

    // 2. O1 Overlay Track (Blur / Image / Green Screen)
    dom.trackOverlay.innerHTML = '';
    state.overlayClips.forEach((ov) => {
      const dur = Math.max(0.2, ov.end - ov.start);
      const el = document.createElement('div');
      el.className = `tl-clip tl-clip-overlay${state.selected?.type === 'overlay' && state.selected.id === ov.id ? ' selected' : ''}`;
      el.style.left = `${ov.start * pps}px`;
      el.style.width = `${Math.max(26, dur * pps)}px`;
      const icon = ov.type === 'blur' ? '◫' : ov.type === 'image' ? '🖼' : '🟩';
      el.innerHTML = `
        <div class="tl-clip-title">${icon} ${escapeHtml(ov.name)}</div>
        <div class="tl-clip-meta">${dur.toFixed(1)}s</div>
        <div class="trim-handle left"></div>
        <div class="trim-handle right"></div>
      `;

      el.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        state.selected = { type: 'overlay', id: ov.id };
        switchInspectorTab('overlay');
        renderTimeline();
        renderInspector();
        startHorizontalMoveDrag(e, (dtSec, orig) => {
          const snapped = snapTime(orig.start + dtSec, ov.id);
          ov.start = Number(snapped.toFixed(2));
          ov.end = Number((snapped + (orig.end - orig.start)).toFixed(2));
        }, { start: ov.start, end: ov.end });
      });

      attachTrimDrag(el.querySelector('.trim-handle.left'), (dtSec) => {
        ov.start = Number(Math.max(0, Math.min(ov.end - 0.2, ov.start + dtSec)).toFixed(2));
      });
      attachTrimDrag(el.querySelector('.trim-handle.right'), (dtSec) => {
        ov.end = Number(Math.max(ov.start + 0.2, ov.end + dtSec).toFixed(2));
      });
      dom.trackOverlay.appendChild(el);
    });

    // 3. T1 Text Track
    dom.trackText.innerHTML = '';
    state.textClips.forEach((tc) => {
      const dur = Math.max(0.2, tc.end - tc.start);
      const el = document.createElement('div');
      el.className = `tl-clip tl-clip-text${state.selected?.type === 'text' && state.selected.id === tc.id ? ' selected' : ''}`;
      el.style.left = `${tc.start * pps}px`;
      el.style.width = `${Math.max(26, dur * pps)}px`;
      const animTag = tc.animation && tc.animation !== 'none' ? ` • ${tc.animation}` : '';
      el.innerHTML = `
        <div class="tl-clip-title">T: ${escapeHtml(tc.text)}</div>
        <div class="tl-clip-meta">${dur.toFixed(1)}s${animTag}</div>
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
          const snapped = snapTime(orig.start + dtSec, tc.id);
          tc.start = Number(snapped.toFixed(2));
          tc.end = Number((snapped + (orig.end - orig.start)).toFixed(2));
        }, { start: tc.start, end: tc.end });
      });

      attachTrimDrag(el.querySelector('.trim-handle.left'), (dtSec) => {
        tc.start = Number(Math.max(0, Math.min(tc.end - 0.2, tc.start + dtSec)).toFixed(2));
      });
      attachTrimDrag(el.querySelector('.trim-handle.right'), (dtSec) => {
        tc.end = Number(Math.max(tc.start + 0.2, tc.end + dtSec).toFixed(2));
      });
      dom.trackText.appendChild(el);
    });

    // 4. A1 Audio Track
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
      const nrTag = ac.noiseReduction && ac.noiseReduction !== 'none' ? ' • NR' : '';

      el.innerHTML = `
        <div class="waveform-bars">${waveHtml}</div>
        <div class="tl-clip-title">♫ ${escapeHtml(ac.name)}</div>
        <div class="tl-clip-meta">${dur.toFixed(1)}s • ${ac.mute ? '🔇' : `${Math.round((ac.volume ?? 0.8) * 100)}%`}${nrTag}</div>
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
          ac.startTime = Number(snapTime(orig.startTime + dtSec, ac.id).toFixed(2));
        }, { startTime: ac.startTime || 0 });
      });

      attachTrimDrag(el.querySelector('.trim-handle.left'), (dtSec) => {
        const nextIn = Math.max(0, Math.min(ac.outPoint - 0.2, ac.inPoint + dtSec));
        const actualDelta = nextIn - ac.inPoint;
        ac.inPoint = Number(nextIn.toFixed(2));
        ac.startTime = Number(Math.max(0, (ac.startTime || 0) + actualDelta).toFixed(2));
      });
      attachTrimDrag(el.querySelector('.trim-handle.right'), (dtSec) => {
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
      if (pushed) scheduleAutoSave();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function attachTrimDrag(handleEl, onDeltaStep) {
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
        scheduleAutoSave();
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

  // --- Drag Text & Overlays Directly on Preview Canvas ---
  function setupCanvasDragging() {
    let dragging = null;

    function getCanvasCoords(e) {
      const rect = dom.previewCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * dom.previewCanvas.width,
        y: ((e.clientY - rect.top) / rect.height) * dom.previewCanvas.height
      };
    }

    dom.previewCanvas.addEventListener('mousedown', (e) => {
      const pt = getCanvasCoords(e);
      for (let i = activeHitboxes.length - 1; i >= 0; i--) {
        const h = activeHitboxes[i];
        if (pt.x >= h.box.x && pt.x <= h.box.x + h.box.w && pt.y >= h.box.y && pt.y <= h.box.y + h.box.h) {
          dragging = { type: h.type, id: h.id };
          state.selected = { type: h.type, id: h.id };
          switchInspectorTab(h.type === 'text' ? 'text' : 'overlay');
          pushHistory();
          renderTimeline();
          renderInspector();
          renderPreviewFrame();
          break;
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const pt = getCanvasCoords(e);
      const nx = Math.max(4, Math.min(96, (pt.x / dom.previewCanvas.width) * 100));
      const ny = Math.max(4, Math.min(96, (pt.y / dom.previewCanvas.height) * 100));
      if (dragging.type === 'text') {
        const tc = state.textClips.find((t) => t.id === dragging.id);
        if (tc) { tc.x = nx; tc.y = ny; }
      } else {
        const ov = state.overlayClips.find((o) => o.id === dragging.id);
        if (ov) { ov.x = nx; ov.y = ny; }
      }
      renderInspector();
      renderPreviewFrame();
    });

    window.addEventListener('mouseup', () => {
      if (dragging) scheduleAutoSave();
      dragging = null;
    });
  }

  // --- Pre-render Text Overlays (including Burmese grapheme-safe Typewriter steps) ---
  function renderTextOverlayToPngBase64(item, outW, outH, overrideText = null) {
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = outH;
    const cctx = c.getContext('2d');
    drawTextItemOnContext(cctx, item, outW, outH, null, overrideText);
    return c.toDataURL('image/png');
  }

  function buildExportTextOverlays(outW, outH) {
    const out = [];
    for (const t of state.textClips) {
      if (!t.text || !t.text.trim() || t.end <= t.start) continue;
      if (t.animation === 'typewriter') {
        const glyphs = splitGraphemes(t.text);
        const totalDur = t.end - t.start;
        const revealDur = Math.min(1.6, totalDur * 0.65);
        const steps = Math.min(glyphs.length, 10);
        const stepDur = revealDur / Math.max(1, steps);
        for (let k = 1; k <= steps; k++) {
          const sliceLen = Math.ceil((glyphs.length * k) / steps);
          const segStart = t.start + (k - 1) * stepDur;
          const segEnd = k === steps ? t.end : t.start + k * stepDur;
          out.push({
            pngBase64: renderTextOverlayToPngBase64(t, outW, outH, glyphs.slice(0, sliceLen).join('')),
            start: Number(segStart.toFixed(3)),
            end: Number(segEnd.toFixed(3)),
            animation: 'none',
            fadeIn: 0,
            fadeOut: k === steps ? (t.fadeOut || 0) : 0
          });
        }
      } else {
        out.push({
          pngBase64: renderTextOverlayToPngBase64(t, outW, outH),
          start: t.start,
          end: t.end,
          animation: t.animation || 'none',
          fadeIn: t.fadeIn || 0,
          fadeOut: t.fadeOut || 0
        });
      }
    }
    return out;
  }

  // --- Export Workflow ---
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
      <div><strong>Tracks:</strong> ${state.videoClips.length} Video (V1) • ${state.overlayClips.length} Overlay/FX (O1) • ${state.textClips.length} Text (T1) • ${state.audioClips.length} Audio (A1)</div>
      <div><strong>Total Duration:</strong> ${formatTime(total)} (${total.toFixed(1)}s)</div>
      <div><strong>Engine:</strong> ${isDesktop ? 'Native FFmpeg v1.1 (Transitions, Blur, Chroma Key, Noise Reduction)' : 'Browser MediaRecorder (WebM)'}</div>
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
            reverse: Boolean(c.reverse),
            isFreezeFrame: Boolean(c.isFreezeFrame),
            freezeFrameAt: c.freezeFrameAt,
            freezeDuration: c.freezeDuration,
            transition: c.transition,
            rotation: c.rotation,
            flipH: c.flipH,
            flipV: c.flipV,
            crop: c.crop,
            filter: c.filter,
            volume: c.volume,
            mute: c.mute,
            noiseReduction: c.noiseReduction || 'none',
            hasAudio: media.hasAudio
          };
        });

        const visualOverlaySpecs = state.overlayClips.map((ov) => {
          const media = ov.mediaId ? getMediaById(ov.mediaId) : null;
          return {
            ...ov,
            filePath: media ? media.filePath : null,
            hasAudio: media ? media.hasAudio : false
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
            noiseReduction: a.noiseReduction || 'none',
            fadeIn: a.fadeIn,
            fadeOut: a.fadeOut
          };
        });

        const overlays = buildExportTextOverlays(outW, outH);

        const unsub = api.onExportProgress((prog) => {
          dom.exportStatusText.textContent = `Rendering ${format.toUpperCase()}...`;
          dom.exportPctText.textContent = `${prog.percent}%`;
          dom.exportProgressBar.style.width = `${prog.percent}%`;
          dom.exportSpeedText.textContent = `${formatTime(prog.currentSeconds)} / ${formatTime(prog.totalSeconds)}${prog.speed ? ` • Speed ${prog.speed}` : ''}`;
        });

        try {
          const result = await api.startExport({
            videoClips: videoSpecs,
            visualOverlays: visualOverlaySpecs,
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
        if (!state.playing) { clearInterval(poll); recorder.stop(); }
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

  // --- Save / Open Project & SRT ---
  async function saveProject() {
    const payload = {
      version: 11,
      projectName: state.projectName,
      aspect: state.aspect,
      mediaLibrary: state.mediaLibrary,
      videoClips: state.videoClips,
      overlayClips: state.overlayClips,
      audioClips: state.audioClips,
      textClips: state.textClips
    };
    if (isDesktop) {
      const saved = await api.saveProjectDialog(payload);
      if (saved) showToast('သိမ်းပြီးပါပြီ / Project saved');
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
    if (!isDesktop) return showToast('Open Project works in Desktop mode (Electron)');
    const res = await api.openProjectDialog();
    if (!res || !res.data) return;
    const d = res.data;
    state.projectName = d.projectName || 'Loaded Project';
    dom.projectName.value = state.projectName;
    state.aspect = d.aspect || '16:9';
    dom.aspectSelect.value = state.aspect;
    state.mediaLibrary = d.mediaLibrary || [];
    state.videoClips = d.videoClips || [];
    state.overlayClips = d.overlayClips || [];
    state.audioClips = d.audioClips || [];
    state.textClips = d.textClips || [];
    state.selected = null;
    state.playhead = 0;
    applyCanvasDimensions();
    syncMediaPools();
    renderAll();
    showToast('ပရောဂျက် ဖွင့်ပြီးပါပြီ / Project loaded');
  }

  async function importSrtFile() {
    if (isDesktop) {
      const res = await api.openSrtDialog();
      if (res && res.content) loadSrtContent(res.content);
    } else {
      dom.browserSrtInput.click();
    }
  }

  function loadSrtContent(content) {
    const items = parseSrt(content);
    if (!items.length) return showToast('SRT ဖိုင်ထဲမှာ စာတန်းမတွေ့ပါ');
    pushHistory();
    items.forEach((it) => {
      state.textClips.push({
        id: uid('tclip'),
        start: it.start,
        end: it.end,
        text: it.text,
        fontFamily: 'Noto Sans Myanmar',
        animation: 'none',
        fontSize: 38,
        color: '#ffffff',
        strokeColor: '#000000',
        bgColor: '#000000',
        bgEnabled: true,
        bold: true,
        shadow: true,
        x: 50,
        y: 86,
        fadeIn: 0,
        fadeOut: 0
      });
    });
    renderAll();
    showToast(`SRT စာတန်း ${items.length} ခု ထည့်ပြီးပါပြီ`);
  }

  async function exportSrtFile() {
    if (!state.textClips.length) return showToast('သိမ်းစရာ စာသားမရှိသေးပါ');
    const srt = serializeSrt(state.textClips);
    if (isDesktop) {
      const fp = await api.saveSrtDialog(srt);
      if (fp) showToast('SRT ဖိုင် သိမ်းပြီးပါပြီ');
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

    // Header
    dom.projectName.addEventListener('input', (e) => { state.projectName = e.target.value; scheduleAutoSave(); });
    dom.aspectSelect.addEventListener('change', (e) => { pushHistory(); state.aspect = e.target.value; applyCanvasDimensions(); });
    dom.langSelect.addEventListener('change', (e) => applyLanguage(e.target.value));
    dom.btnUndo.addEventListener('click', undo);
    dom.btnRedo.addEventListener('click', redo);
    dom.btnOpenProject.addEventListener('click', openProject);
    dom.btnSaveProject.addEventListener('click', saveProject);
    dom.btnExportOpen.addEventListener('click', openExportModal);
    dom.btnShortcuts.addEventListener('click', () => { dom.shortcutsModal.hidden = false; });
    dom.btnShortcutsClose.addEventListener('click', () => { dom.shortcutsModal.hidden = true; });

    // Import & Voice-Over
    dom.btnImportVideo.addEventListener('click', () => importMediaViaDialog('video'));
    dom.btnImportAudio.addEventListener('click', () => importMediaViaDialog('audio'));
    dom.btnImportImage.addEventListener('click', () => importMediaViaDialog('image', 'logo'));
    dom.btnVoiceover.addEventListener('click', toggleVoiceOverRecording);
    dom.browserFileInput.addEventListener('change', (e) => { ingestBrowserFiles(e.target.files); e.target.value = ''; });

    ['dragenter', 'dragover'].forEach((ev) => dom.dropzone.addEventListener(ev, (e) => { e.preventDefault(); dom.dropzone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach((ev) => dom.dropzone.addEventListener(ev, (e) => { e.preventDefault(); dom.dropzone.classList.remove('dragover'); }));
    dom.dropzone.addEventListener('drop', (e) => { if (e.dataTransfer?.files.length) ingestBrowserFiles(e.dataTransfer.files); });

    // Effects quick buttons
    dom.btnAddBlur.addEventListener('click', () => addBlurOverlay('blur'));
    dom.btnAddMosaic.addEventListener('click', () => addBlurOverlay('mosaic'));
    dom.btnAddLogoQuick.addEventListener('click', () => importMediaViaDialog('image', 'logo'));
    dom.btnAddGreenscreenQuick.addEventListener('click', () => importMediaViaDialog('video', 'greenscreen'));
    dom.btnOvQuickBlur.addEventListener('click', () => addBlurOverlay('blur'));
    dom.btnOvQuickLogo.addEventListener('click', () => importMediaViaDialog('image', 'logo'));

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

    // Ruler & Playhead Scrub (with magnetic snap)
    const scrubFromClientX = (clientX) => {
      const rect = dom.timelineCanvas.getBoundingClientRect();
      const rawSec = Math.max(0, (clientX - rect.left) / state.zoom);
      seekTo(snapTime(rawSec));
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

    // Timeline Toolbar
    dom.btnTlSplit.addEventListener('click', splitSelectedOrActiveVideo);
    dom.btnTlFreeze.addEventListener('click', insertFreezeFrameAtPlayhead);
    dom.btnTlAddText.addEventListener('click', () => addTextOverlay('subtitle'));
    dom.btnTlAddBlur.addEventListener('click', () => addBlurOverlay('blur'));
    dom.btnTlDup.addEventListener('click', duplicateSelected);
    dom.btnTlMoveLeft.addEventListener('click', () => moveSelectedVideoClip(-1));
    dom.btnTlMoveRight.addEventListener('click', () => moveSelectedVideoClip(1));
    dom.btnTlDelete.addEventListener('click', deleteSelected);
    dom.btnTlSnap.addEventListener('click', () => {
      state.snapEnabled = !state.snapEnabled;
      dom.btnTlSnap.classList.toggle('active-toggle', state.snapEnabled);
      showToast(state.snapEnabled ? '🧲 Magnetic Snap: ON' : 'Magnetic Snap: OFF');
    });

    dom.timelineZoom.addEventListener('input', (e) => { state.zoom = Number(e.target.value); renderTimeline(); });
    dom.btnZoomOut.addEventListener('click', () => { state.zoom = Math.max(15, state.zoom - 15); dom.timelineZoom.value = state.zoom; renderTimeline(); });
    dom.btnZoomIn.addEventListener('click', () => { state.zoom = Math.min(180, state.zoom + 15); dom.timelineZoom.value = state.zoom; renderTimeline(); });
    dom.btnZoomFit.addEventListener('click', () => {
      const dur = Math.max(5, getTotalDuration());
      const availW = Math.max(400, dom.timelineScroll.clientWidth - 40);
      state.zoom = Math.max(15, Math.min(180, Math.floor(availW / dur)));
      dom.timelineZoom.value = state.zoom;
      renderTimeline();
    });

    // Video Inspector
    dom.inpTrimIn.addEventListener('change', (e) => {
      const c = getSelectedVideoClip(); if (!c || c.isFreezeFrame) return;
      pushHistory();
      c.inPoint = Math.max(0, Math.min(c.outPoint - 0.1, Number(e.target.value) || 0));
      renderAll();
    });
    dom.inpTrimOut.addEventListener('change', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      if (c.isFreezeFrame) c.freezeDuration = Math.max(0.3, Math.min(30, Number(e.target.value) || 3));
      else c.outPoint = Math.max(c.inPoint + 0.1, Math.min(c.duration, Number(e.target.value) || c.duration));
      renderAll();
    });
    dom.inpSpeed.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.speed = Number(e.target.value);
      dom.valSpeed.textContent = `${c.speed.toFixed(2)}x`;
      renderTimeline(); renderInspector();
    });
    $$('#speed-presets .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const c = getSelectedVideoClip(); if (!c || c.isFreezeFrame) return;
        pushHistory(); c.speed = Number(ch.dataset.speed); renderAll();
      });
    });
    dom.btnClipReverse.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c || c.isFreezeFrame) return;
      pushHistory(); c.reverse = !c.reverse; renderAll();
      showToast(c.reverse ? 'Reverse: ON (နောက်ပြန်ပြေးမယ်)' : 'Reverse: OFF');
    });
    dom.btnClipFreeze.addEventListener('click', insertFreezeFrameAtPlayhead);
    dom.inpTransType.addEventListener('change', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.transition = { type: e.target.value, duration: Number(dom.inpTransDur.value) || 0.5 };
      renderAll();
    });
    dom.inpTransDur.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.transition = c.transition || { type: 'fade', duration: 0.5 };
      c.transition.duration = Number(e.target.value);
      dom.valTransDur.textContent = `${c.transition.duration.toFixed(1)}s`;
      renderTimeline();
    });
    dom.btnRotCcw.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.rotation = ((c.rotation || 0) + 270) % 360; renderInspector(); renderPreviewFrame(); });
    dom.btnRotCw.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.rotation = ((c.rotation || 0) + 90) % 360; renderInspector(); renderPreviewFrame(); });
    dom.btnFlipH.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.flipH = !c.flipH; renderInspector(); renderPreviewFrame(); });
    dom.btnFlipV.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.flipV = !c.flipV; renderInspector(); renderPreviewFrame(); });

    [['top', dom.inpCropTop, dom.valCropTop], ['bottom', dom.inpCropBottom, dom.valCropBottom],
     ['left', dom.inpCropLeft, dom.valCropLeft], ['right', dom.inpCropRight, dom.valCropRight]].forEach(([side, inp, valEl]) => {
      inp.addEventListener('input', (e) => {
        const c = getSelectedVideoClip(); if (!c) return;
        c.crop = c.crop || { top: 0, bottom: 0, left: 0, right: 0 };
        c.crop[side] = Number(e.target.value);
        valEl.textContent = `${c.crop[side]}%`;
        renderPreviewFrame();
      });
    });
    dom.btnResetCrop.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.crop = { top: 0, bottom: 0, left: 0, right: 0 }; renderInspector(); renderPreviewFrame(); });
    dom.inpClipVol.addEventListener('input', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      c.volume = Number(e.target.value) / 100;
      dom.valClipVol.textContent = c.mute ? 'Muted' : `${e.target.value}%`;
      syncMediaElementsToPlayhead(false);
    });
    dom.btnClipMute.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.mute = !c.mute; renderAll(); syncMediaElementsToPlayhead(false); });
    dom.inpClipNr.addEventListener('change', (e) => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.noiseReduction = e.target.value; renderTimeline(); });

    // Color Inspector
    dom.inpBrightness.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.filter.brightness = Number(e.target.value); dom.valBrightness.textContent = e.target.value; renderPreviewFrame(); });
    dom.inpContrast.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.filter.contrast = Number(e.target.value); dom.valContrast.textContent = e.target.value; renderPreviewFrame(); });
    dom.inpSaturation.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.filter.saturation = Number(e.target.value); dom.valSaturation.textContent = `${e.target.value}%`; renderPreviewFrame(); });
    dom.inpGamma.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.filter.gamma = Number(e.target.value); dom.valGamma.textContent = Number(e.target.value).toFixed(2); renderPreviewFrame(); });
    dom.btnResetColor.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.filter = createDefaultFilter(); renderInspector(); renderPreviewFrame(); });
    dom.btnApplyColorAll.addEventListener('click', () => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      const cloned = JSON.stringify(c.filter);
      state.videoClips.forEach((vc) => { vc.filter = JSON.parse(cloned); });
      renderAll();
      showToast('အရောင်ချိန်ညှိမှုကို ဗီဒီယိုအားလုံးသို့ သုံးပြီးပါပြီ');
    });

    // O1 Overlay Inspector
    dom.inpOvStart.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; pushHistory(); o.start = Math.max(0, Math.min(o.end - 0.2, Number(e.target.value) || 0)); renderAll(); });
    dom.inpOvEnd.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; pushHistory(); o.end = Math.max(o.start + 0.2, Number(e.target.value) || o.start + 1); renderAll(); });
    dom.inpOvX.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.x = Number(e.target.value); dom.valOvX.textContent = `${o.x}%`; renderPreviewFrame(); });
    dom.inpOvY.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.y = Number(e.target.value); dom.valOvY.textContent = `${o.y}%`; renderPreviewFrame(); });

    dom.inpOvBlurMode.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; pushHistory(); o.mode = e.target.value; o.name = o.mode === 'mosaic' ? 'Mosaic Box' : 'Blur Box'; renderAll(); });
    dom.inpOvBlurStr.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.strength = Number(e.target.value); dom.valOvBlurStr.textContent = String(o.strength); renderPreviewFrame(); });
    dom.inpOvBw.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.width = Number(e.target.value); dom.valOvBw.textContent = `${o.width}%`; renderPreviewFrame(); });
    dom.inpOvBh.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.height = Number(e.target.value); dom.valOvBh.textContent = `${o.height}%`; renderPreviewFrame(); });

    dom.inpOvScale.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.scale = Number(e.target.value); dom.valOvScale.textContent = `${o.scale}%`; renderPreviewFrame(); });
    dom.inpOvOpacity.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.opacity = Number(e.target.value) / 100; dom.valOvOpacity.textContent = `${e.target.value}%`; renderPreviewFrame(); });
    $$('#ov-corner-presets .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const o = getSelectedOverlayClip(); if (!o) return;
        pushHistory();
        const pos = { tl: [12, 14], tr: [88, 14], c: [50, 50], bl: [12, 86], br: [88, 86] }[ch.dataset.corner] || [50, 50];
        o.x = pos[0]; o.y = pos[1];
        renderInspector(); renderPreviewFrame();
      });
    });

    dom.inpOvChromaOn.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.chromaEnabled = e.target.checked; renderPreviewFrame(); });
    dom.inpOvCscale.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.scale = Number(e.target.value); dom.valOvCscale.textContent = `${o.scale}%`; renderPreviewFrame(); });
    dom.inpOvKeycolor.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.keyColor = e.target.value; renderPreviewFrame(); });
    dom.btnKeyGreen.addEventListener('click', () => { const o = getSelectedOverlayClip(); if (!o) return; o.keyColor = '#00ff00'; renderInspector(); renderPreviewFrame(); });
    dom.btnKeyBlue.addEventListener('click', () => { const o = getSelectedOverlayClip(); if (!o) return; o.keyColor = '#0000ff'; renderInspector(); renderPreviewFrame(); });
    dom.inpOvSim.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.similarity = Number(e.target.value) / 100; dom.valOvSim.textContent = o.similarity.toFixed(2); renderPreviewFrame(); });
    dom.inpOvBlend.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.blend = Number(e.target.value) / 100; dom.valOvBlend.textContent = o.blend.toFixed(2); renderPreviewFrame(); });
    dom.inpOvVol.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.volume = Number(e.target.value) / 100; syncMediaElementsToPlayhead(false); });
    dom.btnOvMute.addEventListener('click', () => { const o = getSelectedOverlayClip(); if (!o) return; o.mute = !o.mute; renderInspector(); syncMediaElementsToPlayhead(false); });

    // Text Inspector
    dom.inpTextContent.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.text = e.target.value; renderTimeline(); renderPreviewFrame(); scheduleAutoSave(); });
    dom.inpTextFont.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; pushHistory(); t.fontFamily = e.target.value; renderPreviewFrame(); });
    dom.inpTextAnim.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; pushHistory(); t.animation = e.target.value; renderTimeline(); renderPreviewFrame(); });
    dom.inpTextStart.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; pushHistory(); t.start = Math.max(0, Math.min(t.end - 0.2, Number(e.target.value) || 0)); renderAll(); });
    dom.inpTextEnd.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; pushHistory(); t.end = Math.max(t.start + 0.2, Number(e.target.value) || t.start + 1); renderAll(); });
    dom.inpTextSize.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.fontSize = Number(e.target.value); dom.valTextSize.textContent = `${t.fontSize}px`; renderPreviewFrame(); });
    dom.inpTextColor.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.color = e.target.value; renderPreviewFrame(); });
    dom.inpTextStroke.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.strokeColor = e.target.value; renderPreviewFrame(); });
    dom.inpTextBg.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.bgColor = e.target.value; renderPreviewFrame(); });
    dom.inpTextBgOn.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; t.bgEnabled = e.target.checked; renderPreviewFrame(); });
    dom.inpTextBold.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; t.bold = e.target.checked; renderPreviewFrame(); });
    dom.inpTextShadow.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; t.shadow = e.target.checked; renderPreviewFrame(); });
    $$('#text-pos-presets .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const t = getSelectedTextClip(); if (!t) return;
        pushHistory();
        t.x = 50;
        t.y = ch.dataset.pos === 'top' ? 14 : ch.dataset.pos === 'center' ? 50 : 86;
        renderInspector(); renderPreviewFrame();
      });
    });
    dom.inpTextX.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.x = Number(e.target.value); dom.valTextX.textContent = `${t.x}%`; renderPreviewFrame(); });
    dom.inpTextY.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.y = Number(e.target.value); dom.valTextY.textContent = `${t.y}%`; renderPreviewFrame(); });
    dom.inpTextFadeIn.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; t.fadeIn = Math.max(0, Number(e.target.value) || 0); });
    dom.inpTextFadeOut.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; t.fadeOut = Math.max(0, Number(e.target.value) || 0); });

    // Audio Inspector
    dom.inpAudioStart.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.startTime = Math.max(0, Number(e.target.value) || 0); renderAll(); });
    dom.inpAudioIn.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.inPoint = Math.max(0, Math.min(a.outPoint - 0.2, Number(e.target.value) || 0)); renderAll(); });
    dom.inpAudioOut.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.outPoint = Math.max(a.inPoint + 0.2, Math.min(a.duration, Number(e.target.value) || a.duration)); renderAll(); });
    dom.inpAudioVol.addEventListener('input', (e) => {
      const a = getSelectedAudioClip(); if (!a) return;
      a.volume = Number(e.target.value) / 100;
      dom.valAudioVol.textContent = a.mute ? 'Muted' : `${e.target.value}%`;
      renderTimeline(); syncMediaElementsToPlayhead(false);
    });
    dom.btnAudioMute.addEventListener('click', () => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.mute = !a.mute; renderAll(); syncMediaElementsToPlayhead(false); });
    dom.inpAudioNr.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.noiseReduction = e.target.value; renderTimeline(); });
    dom.inpAudioFadeIn.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; a.fadeIn = Math.max(0, Number(e.target.value) || 0); });
    dom.inpAudioFadeOut.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; a.fadeOut = Math.max(0, Number(e.target.value) || 0); });

    // Export Modal
    const closeExport = async () => {
      if (state.isExporting && isDesktop) await api.cancelExport();
      dom.exportModal.hidden = true;
    };
    dom.btnExportClose.addEventListener('click', closeExport);
    dom.btnExportCancel.addEventListener('click', closeExport);
    dom.btnExportStart.addEventListener('click', startExportJob);
    dom.btnRevealExport.addEventListener('click', () => { if (isDesktop && state.lastExportPath) api.revealFile(state.lastExportPath); });

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.code === 'Space') { e.preventDefault(); state.playing ? pausePlayback() : startPlayback(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject(); }
      else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); splitSelectedOrActiveVideo(); }
      else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); insertFreezeFrameAtPlayhead(); }
      else if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); addTextOverlay('subtitle'); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); seekTo(state.playhead - (e.shiftKey ? 1 : 1 / 30)); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); seekTo(state.playhead + (e.shiftKey ? 1 : 1 / 30)); }
      else if (e.key === 'Home') seekTo(0);
      else if (e.key === 'End') seekTo(getTotalDuration());
    });

    window.addEventListener('resize', () => renderTimeline());
  }

  // --- Boot ---
  async function init() {
    applyLanguage(state.lang);
    applyCanvasDimensions();
    bindEvents();
    setupCanvasDragging();
    renderAll();
    checkAutoSaveOnBoot();

    if (isDesktop) {
      const status = await api.checkFfmpeg();
      if (status && status.available) {
        dom.ffmpegBadge.textContent = 'FFmpeg Ready';
        dom.ffmpegBadge.classList.add('ok');
        dom.ffmpegBadge.title = status.version || 'FFmpeg Ready';
      } else {
        dom.ffmpegBadge.textContent = 'FFmpeg Missing';
        dom.ffmpegBadge.classList.add('warn');
      }
    } else {
      dom.ffmpegBadge.textContent = 'Browser Mode';
      dom.ffmpegBadge.classList.add('warn');
    }
  }

  init();
})();
