'use strict';

(() => {
  const api = window.electronAPI || null;
  const isDesktop = Boolean(api && api.isDesktop);
  const AUTOSAVE_KEY = 'mymcut_autosave_v12';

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

  const state = {
    projectName: 'Untitled Project',
    aspect: '16:9',
    bgMode: 'black', // 'black' | 'blur'
    proxyMode: false,
    toolMode: 'select', // 'select' (V) | 'razor' (C)
    shuttleRate: 1,     // J/K/L shuttle multiplier (-2, -1, 1, 2, 4)
    workIn: null,       // Sequence Work Area In (sec)
    workOut: null,      // Sequence Work Area Out (sec)
    markers: [],        // [{ id, time, label }]
    tracks: {
      text: { visible: true, locked: false },
      overlay: { visible: true, locked: false },
      video: { visible: true, locked: false },
      audio1: { mute: false, solo: false, locked: false },
      audio2: { mute: false, solo: false, locked: false }
    },
    lang: 'both',
    zoom: 60,
    snapEnabled: true,
    playhead: 0,
    playing: false,
    masterVolume: 1.0,
    gpuInfo: { available: false, codec: 'libx264', label: 'CPU (libx264)' },
    mediaLibrary: [],
    videoClips: [],
    overlayClips: [],   // O1 (type: 'adjustment' | 'blur' | 'image' | 'chroma' | 'callout')
    audioClips: [],     // A1 (track: 1) & A2 (track: 2)
    textClips: [],      // T1
    selected: null,     // { type: 'video'|'overlay'|'audio'|'text', id }
    history: [],
    future: [],
    isExporting: false,
    lastExportPath: null
  };

  const lutCache = new Map(); // lutKey -> parsed 3D LUT object from MYM_PRO.parseCubeLut
  const videoPool = new Map();
  const audioPool = new Map();
  const imagePool = new Map();
  const chromaVideoPool = new Map();

  const fxCanvas = document.createElement('canvas');
  const fxCtx = fxCanvas.getContext('2d', { willReadFrequently: true });

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const dom = {
    projectName: $('#project-name'),
    aspectSelect: $('#aspect-select'),
    btnBgMode: $('#btn-bg-mode'),
    btnProxyMode: $('#btn-proxy-mode'),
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
    btnAddAdjustment: $('#btn-add-adjustment'),
    btnAddBlur: $('#btn-add-blur'),
    btnAddMosaic: $('#btn-add-mosaic'),
    btnAddLogoQuick: $('#btn-add-logo-quick'),
    btnAddGreenscreenQuick: $('#btn-add-greenscreen-quick'),
    btnAddSplitQuick: $('#btn-add-split-quick'),
    btnAddTextTitle: $('#btn-add-text-title'),
    btnAddTextSub: $('#btn-add-text-sub'),
    btnAddTextLower: $('#btn-add-text-lower'),
    btnImportSrt: $('#btn-import-srt'),
    btnExportSrt: $('#btn-export-srt'),
    browserSrtInput: $('#browser-srt-input'),

    previewCanvas: $('#preview-canvas'),
    safeGuides: $('#safe-guides'),
    shuttleBadge: $('#shuttle-badge'),
    btnSnapshot: $('#btn-snapshot'),
    btnSafeGrid: $('#btn-safe-grid'),
    monitorResLabel: $('#monitor-res-label'),
    emptyStageOverlay: $('#empty-stage-overlay'),
    timecodeCurrent: $('#timecode-current'),
    timecodeTotal: $('#timecode-total'),
    workAreaReadout: $('#work-area-readout'),
    btnMarkIn: $('#btn-mark-in'),
    btnMarkOut: $('#btn-mark-out'),
    btnPlayPause: $('#btn-play-pause'),
    btnJumpStart: $('#btn-jump-start'),
    btnJumpEnd: $('#btn-jump-end'),
    btnPrevFrame: $('#btn-prev-frame'),
    btnNextFrame: $('#btn-next-frame'),
    vuBarL: $('#vu-bar-l'),
    vuBarR: $('#vu-bar-r'),
    masterVolume: $('#master-volume'),

    // Video Inspector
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
    btnClipDetach: $('#btn-clip-detach'),
    inpKbOn: $('#inp-kb-on'),
    kbSliders: $('#kb-sliders'),
    inpKbSz: $('#inp-kb-sz'),
    valKbSz: $('#val-kb-sz'),
    inpKbEz: $('#inp-kb-ez'),
    valKbEz: $('#val-kb-ez'),
    inpKbEx: $('#inp-kb-ex'),
    valKbEx: $('#val-kb-ex'),
    inpKbEy: $('#inp-kb-ey'),
    valKbEy: $('#val-kb-ey'),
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
    inpClipVfx: $('#inp-clip-vfx'),
    inpClipEq: $('#inp-clip-eq'),

    // Lumetri Pro Color Inspector
    colorScopeCanvas: $('#color-scope-canvas'),
    colorTargetLabel: $('#color-target-label'),
    inspColorEmpty: $('#insp-color-empty'),
    inspColorControls: $('#insp-color-controls'),
    inspFilterGrid: $('#insp-filter-grid'),
    btnResetColor: $('#btn-reset-color'),
    btnImportLut: $('#btn-import-lut'),
    btnClearLut: $('#btn-clear-lut'),
    browserLutInput: $('#browser-lut-input'),
    lutFileName: $('#lut-file-name'),
    inpExposure: $('#inp-exposure'),
    valExposure: $('#val-exposure'),
    inpBrightness: $('#inp-brightness'),
    valBrightness: $('#val-brightness'),
    inpContrast: $('#inp-contrast'),
    valContrast: $('#val-contrast'),
    inpHighlights: $('#inp-highlights'),
    valHighlights: $('#val-highlights'),
    inpShadows: $('#inp-shadows'),
    valShadows: $('#val-shadows'),
    inpTemperature: $('#inp-temperature'),
    valTemperature: $('#val-temperature'),
    inpTint: $('#inp-tint'),
    valTint: $('#val-tint'),
    inpSaturation: $('#inp-saturation'),
    valSaturation: $('#val-saturation'),
    inpGamma: $('#inp-gamma'),
    valGamma: $('#val-gamma'),
    btnApplyColorAll: $('#btn-apply-color-all'),

    // Overlay Inspector
    inspOvEmpty: $('#insp-ov-empty'),
    inspOvControls: $('#insp-ov-controls'),
    btnOvQuickAdj: $('#btn-ov-quick-adj'),
    btnOvQuickArrow: $('#btn-ov-quick-arrow'),
    btnOvQuickBlur: $('#btn-ov-quick-blur'),
    inspOvTypeBadge: $('#insp-ov-type-badge'),
    inspOvName: $('#insp-ov-name'),
    inpOvStart: $('#inp-ov-start'),
    inpOvEnd: $('#inp-ov-end'),
    ovSecAdjustment: $('#ov-sec-adjustment'),
    btnAdjOpenColor: $('#btn-adj-open-color'),
    ovSecPos: $('#ov-sec-pos'),
    inpOvX: $('#inp-ov-x'),
    valOvX: $('#val-ov-x'),
    inpOvY: $('#inp-ov-y'),
    valOvY: $('#val-ov-y'),
    ovSecCallout: $('#ov-sec-callout'),
    inpOvShape: $('#inp-ov-shape'),
    inpOvCcolor: $('#inp-ov-ccolor'),
    inpOvCsize: $('#inp-ov-csize'),
    valOvCsize: $('#val-ov-csize'),
    inpOvCrot: $('#inp-ov-crot'),
    valOvCrot: $('#val-ov-crot'),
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
    inpOvLayout: $('#inp-ov-layout'),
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

    // Text Inspector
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

    // Audio Inspector (Pro Mixer)
    inspAudioEmpty: $('#insp-audio-empty'),
    inspAudioControls: $('#insp-audio-controls'),
    inpAudioTrack: $('#inp-audio-track'),
    inspAudioName: $('#insp-audio-name'),
    inpAudioStart: $('#inp-audio-start'),
    inpAudioIn: $('#inp-audio-in'),
    inpAudioOut: $('#inp-audio-out'),
    inpAudioVol: $('#inp-audio-vol'),
    valAudioVol: $('#val-audio-vol'),
    btnAudioMute: $('#btn-audio-mute'),
    inpAudioPan: $('#inp-audio-pan'),
    valAudioPan: $('#val-audio-pan'),
    inpAudioDuck: $('#inp-audio-duck'),
    btnResetEq3: $('#btn-reset-eq3'),
    inpEqBass: $('#inp-eq-bass'),
    valEqBass: $('#val-eq-bass'),
    inpEqMid: $('#inp-eq-mid'),
    valEqMid: $('#val-eq-mid'),
    inpEqTreble: $('#inp-eq-treble'),
    valEqTreble: $('#val-eq-treble'),
    inpAudioNr: $('#inp-audio-nr'),
    inpAudioVfx: $('#inp-audio-vfx'),
    inpAudioEq: $('#inp-audio-eq'),
    inpAudioFadeIn: $('#inp-audio-fade-in'),
    inpAudioFadeOut: $('#inp-audio-fade-out'),

    // Timeline (5 Tracks + Pro Tools)
    timelineScroll: $('#timeline-scroll'),
    timelineCanvas: $('#timeline-canvas'),
    rulerCanvas: $('#ruler-canvas'),
    workAreaBar: $('#work-area-bar'),
    rulerMarkers: $('#ruler-markers'),
    trackText: $('#track-text'),
    trackOverlay: $('#track-overlay'),
    trackVideo: $('#track-video'),
    trackAudio1: $('#track-audio-1'),
    trackAudio2: $('#track-audio-2'),
    playhead: $('#playhead'),
    timelineZoom: $('#timeline-zoom'),
    btnZoomOut: $('#btn-zoom-out'),
    btnZoomIn: $('#btn-zoom-in'),
    btnZoomFit: $('#btn-zoom-fit'),
    btnToolSelect: $('#btn-tool-select'),
    btnToolRazor: $('#btn-tool-razor'),
    btnTlSplit: $('#btn-tl-split'),
    btnTlFreeze: $('#btn-tl-freeze'),
    btnTlAddText: $('#btn-tl-add-text'),
    btnTlAddAdj: $('#btn-tl-add-adj'),
    btnTlAddCallout: $('#btn-tl-add-callout'),
    btnTlAddBlur: $('#btn-tl-add-blur'),
    btnTlMarker: $('#btn-tl-marker'),
    btnTlDup: $('#btn-tl-dup'),
    btnTlMoveLeft: $('#btn-tl-move-left'),
    btnTlMoveRight: $('#btn-tl-move-right'),
    btnTlRippleDel: $('#btn-tl-ripple-del'),
    btnTlDelete: $('#btn-tl-delete'),
    btnTlClearIo: $('#btn-tl-clear-io'),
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
    expBitrate: $('#exp-bitrate'),
    expRange: $('#exp-range'),
    expHwAccel: $('#exp-hwaccel'),
    exportSummary: $('#export-summary'),
    exportProgressBox: $('#export-progress-box'),
    exportStatusText: $('#export-status-text'),
    exportPctText: $('#export-pct-text'),
    exportProgressBar: $('#export-progress-bar'),
    exportSpeedText: $('#export-speed-text'),
    exportDoneBox: $('#export-done-box'),
    exportDoneMsg: $('#export-done-msg'),
    btnRevealExport: $('#btn-reveal-export'),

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
    getVideoTimelineLayout().forEach((it) => { if (it.clip.id !== excludeId) pts.push(it.start, it.end); });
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
      if (d < bestDist) { bestDist = d; best = pt; }
    }
    return Math.max(0, best);
  }

  // --- Auto-Save ---
  let autosaveTimer = null;
  function scheduleAutoSave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      try {
        const hasData = state.videoClips.length || state.textClips.length || state.overlayClips.length || state.audioClips.length;
        if (!hasData) return;
        const payload = {
          version: 12,
          savedAt: Date.now(),
          projectName: state.projectName,
          aspect: state.aspect,
          bgMode: state.bgMode,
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
          state.bgMode = saved.bgMode || 'black';
          updateBgModeBtn();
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

  function updateBgModeBtn() {
    dom.btnBgMode.textContent = state.bgMode === 'blur' ? 'BG: Blur 9:16' : 'BG: Black';
    dom.btnBgMode.classList.toggle('active-toggle', state.bgMode === 'blur');
  }

  // --- Undo / Redo ---
  function snapshotState() {
    return JSON.stringify({
      videoClips: state.videoClips,
      overlayClips: state.overlayClips,
      audioClips: state.audioClips,
      textClips: state.textClips,
      selected: state.selected,
      aspect: state.aspect,
      bgMode: state.bgMode,
      workIn: state.workIn,
      workOut: state.workOut,
      markers: state.markers,
      tracks: state.tracks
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
    if (parsed.aspect) { state.aspect = parsed.aspect; dom.aspectSelect.value = state.aspect; applyCanvasDimensions(); }
    if (parsed.bgMode) { state.bgMode = parsed.bgMode; updateBgModeBtn(); }
    state.workIn = parsed.workIn ?? null;
    state.workOut = parsed.workOut ?? null;
    state.markers = parsed.markers || [];
    if (parsed.tracks) state.tracks = parsed.tracks;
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

  function getPlaybackUrlForMedia(media) {
    if (!media) return null;
    if (state.proxyMode && media.proxyUrl) return media.proxyUrl;
    return media.fileUrl;
  }

  // --- Media Pool Sync ---
  function syncMediaPools() {
    const activeV = new Set(state.videoClips.map((c) => c.id));
    for (const [cid, el] of videoPool.entries()) {
      if (!activeV.has(cid)) { el.pause(); el.removeAttribute('src'); el.load(); videoPool.delete(cid); }
    }
    state.videoClips.forEach((clip) => {
      const media = getMediaById(clip.mediaId);
      const desiredUrl = getPlaybackUrlForMedia(media);
      if (!videoPool.has(clip.id)) {
        if (desiredUrl) {
          const v = document.createElement('video');
          v.src = desiredUrl;
          v.dataset.srcUrl = desiredUrl;
          v.preload = 'auto';
          v.playsInline = true;
          v.crossOrigin = 'anonymous';
          v.addEventListener('loadeddata', () => { if (!state.playing) renderPreviewFrame(); });
          videoPool.set(clip.id, v);
        }
      } else if (desiredUrl) {
        const v = videoPool.get(clip.id);
        if (v.dataset.srcUrl !== desiredUrl) {
          v.src = desiredUrl;
          v.dataset.srcUrl = desiredUrl;
          v.load();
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

    const activeImg = new Set(state.overlayClips.filter((o) => o.type === 'image').map((o) => o.id));
    for (const [oid] of imagePool.entries()) { if (!activeImg.has(oid)) imagePool.delete(oid); }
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

  // --- Built-in Offline Sound Effects (Desktop WAV + Browser Synth Fallback) ---
  function generateBrowserWavBlobUrl(sfxId) {
    const sr = 22050;
    const dur = sfxId === 'click' ? 0.08 : sfxId === 'pop' ? 0.16 : sfxId === 'whoosh' ? 0.45 : 0.7;
    const n = Math.floor(sr * dur);
    const buf = new ArrayBuffer(44 + n * 2);
    const view = new DataView(buf);
    const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };
    writeStr(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); writeStr(8, 'WAVE');
    writeStr(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, sr, true); view.setUint32(28, sr * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    writeStr(36, 'data'); view.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      let s = 0;
      if (sfxId === 'click') s = Math.exp(-t * 85) * Math.sin(2 * Math.PI * 1800 * t);
      else if (sfxId === 'pop') s = Math.exp(-t * 22) * Math.sin(2 * Math.PI * (260 + 500 * Math.exp(-t * 22)) * t);
      else if (sfxId === 'whoosh') s = Math.sin((t / dur) * Math.PI) * (Math.random() * 2 - 1) * 0.45;
      else if (sfxId === 'ding') s = Math.exp(-t * 5) * Math.sin(2 * Math.PI * 1046.5 * t) * 0.7;
      else s = Math.exp(-t * 5) * Math.sin(2 * Math.PI * (t < 0.15 ? 523.25 : 783.99) * t) * 0.7;
      view.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, Math.round(s * 32767))), true);
    }
    return { url: URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })), duration: dur };
  }

  async function addBuiltInSfx(sfxId) {
    let asset;
    if (isDesktop && api.getSfxAsset) {
      const item = await api.getSfxAsset(sfxId);
      asset = { id: uid('media'), ...item };
    } else {
      const gen = generateBrowserWavBlobUrl(sfxId);
      asset = {
        id: uid('media'),
        type: 'audio',
        fileName: `SFX_${sfxId}.wav`,
        filePath: null,
        fileUrl: gen.url,
        duration: gen.duration,
        hasAudio: true,
        waveform: [0.3, 0.95, 0.75, 0.5, 0.35, 0.2, 0.15]
      };
    }
    state.mediaLibrary.push(asset);
    addAudioAssetAt(asset, state.playhead, 2, { noiseReduction: 'none', fadeIn: 0, fadeOut: 0.05 });
    showToast(`SFX (${sfxId}) ကို A2 track ထဲ ထည့်ပြီးပါပြီ!`);
  }

  // --- Capacitor Android Native Save & Share Helper ---
  const isMobileApp = Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const comma = res.indexOf(',');
        resolve(comma !== -1 ? res.slice(comma + 1) : res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function saveMobileFile(base64Data, fileName) {
    const capPlugins = window.Capacitor && window.Capacitor.Plugins;
    const Filesystem = capPlugins && capPlugins.Filesystem;
    const Share = capPlugins && capPlugins.Share;
    if (!Filesystem) return null;

    let writeRes = null;
    try {
      writeRes = await Filesystem.writeFile({
        path: `MYM_Cut_Studio/${fileName}`,
        data: base64Data,
        directory: 'DOCUMENTS',
        recursive: true
      });
    } catch (_) {
      writeRes = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: 'CACHE',
        recursive: true
      });
    }

    if (Share && writeRes && writeRes.uri) {
      try {
        await Share.share({
          title: fileName,
          text: 'Exported with MYM Cut Studio',
          url: writeRes.uri,
          dialogTitle: 'Save or Share File'
        });
      } catch (_) {
        // User dismissed share sheet; file is already saved
      }
    }
    return writeRes ? writeRes.uri : null;
  }

  // --- Thumbnail Snapshot ---
  async function saveThumbnailSnapshot() {
    renderPreviewFrame();
    const dataUrl = dom.previewCanvas.toDataURL('image/png');
    const defaultName = `${state.projectName.replace(/\s+/g, '_')}_thumb.png`;
    if (isDesktop && api.saveSnapshot) {
      const saved = await api.saveSnapshot({ base64: dataUrl, defaultName });
      if (saved) showToast('Thumbnail ပုံ သိမ်းပြီးပါပြီ / Snapshot saved!');
    } else if (isMobileApp) {
      const b64 = dataUrl.replace(/^data:image\/png;base64,/, '');
      const uri = await saveMobileFile(b64, defaultName);
      if (uri) showToast('Thumbnail ဖုန်းထဲ သိမ်းပြီးပါပြီ / Saved to Documents!');
    } else {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = defaultName;
      a.click();
      showToast('Thumbnail downloaded (PNG)');
    }
  }

  // --- Import Media ---
  let pendingQuickAction = null; // 'logo' | 'greenscreen' | 'split' | null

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
      if (item.error) { showToast(`Error: ${item.fileName} — ${item.error}`, 4000); continue; }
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
      if (pendingQuickAction === 'logo' && asset.type === 'image') addImageOverlay(asset.id);
      else if (pendingQuickAction === 'greenscreen' && asset.type === 'video') addChromaOverlay(asset.id, 'pip', true);
      else if (pendingQuickAction === 'split' && asset.type === 'video') addChromaOverlay(asset.id, 'split-lr', false);
      else if (asset.type === 'video' && state.videoClips.length === 0) addMediaToTimeline(asset.id);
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
      if (paths.length) { ingestDesktopMediaItems(await api.probeFiles(paths)); return; }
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
          if (pendingQuickAction === 'greenscreen' && asset.type === 'video') addChromaOverlay(asset.id, 'pip', true);
          else if (pendingQuickAction === 'split' && asset.type === 'video') addChromaOverlay(asset.id, 'split-lr', false);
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

  // --- Voice-Over Recorder -> A2 Track ---
  let voiceRecorder = null;
  let voiceStream = null;
  let voiceChunks = [];
  let voiceStartTs = 0;
  let voiceStartPlayhead = 0;
  let voiceTimer = null;

  async function toggleVoiceOverRecording() {
    if (voiceRecorder && voiceRecorder.state === 'recording') { voiceRecorder.stop(); return; }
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
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let bin = '';
          for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
          const item = await api.saveVoiceOver({ base64: btoa(bin), durationSec });
          const asset = {
            id: uid('media'), type: 'audio', fileName: item.fileName, filePath: item.filePath, fileUrl: item.fileUrl,
            duration: item.duration || durationSec, hasAudio: true,
            waveform: item.waveform && item.waveform.length ? item.waveform : Array.from({ length: 48 }, () => 0.5)
          };
          state.mediaLibrary.push(asset);
          addAudioAssetAt(asset, voiceStartPlayhead, 2, { noiseReduction: 'medium', audioEq: 'voice' });
        } else {
          const url = URL.createObjectURL(blob);
          const asset = {
            id: uid('media'), type: 'audio', fileName: `VoiceOver_${Date.now().toString().slice(-4)}.webm`,
            filePath: null, fileUrl: url, duration: durationSec, hasAudio: true,
            waveform: Array.from({ length: 48 }, (_, i) => 0.3 + 0.6 * Math.abs(Math.sin(i * 0.7)))
          };
          state.mediaLibrary.push(asset);
          addAudioAssetAt(asset, voiceStartPlayhead, 2, { noiseReduction: 'medium', audioEq: 'voice' });
        }
        showToast('အသံသွင်းပြီး A2 track ထဲ ထည့်ပြီးပါပြီ / Voice-Over added to A2!');
      };
      voiceRecorder.start();
      dom.btnVoiceover.classList.add('recording');
      voiceTimer = setInterval(() => {
        dom.voiceoverLabel.textContent = `⏹ Stop Recording (${((Date.now() - voiceStartTs) / 1000).toFixed(1)}s)`;
      }, 150);
    } catch (err) {
      showToast(`Mic Error: ${err.message}`, 4000);
    }
  }

  function addAudioAssetAt(media, startTime, trackNum = 1, opts = {}) {
    pushHistory();
    const ac = {
      id: uid('aclip'),
      track: trackNum,
      mediaId: media.id,
      name: media.fileName,
      startTime: Number(Math.max(0, startTime).toFixed(2)),
      inPoint: 0,
      outPoint: media.duration,
      duration: media.duration,
      volume: trackNum === 1 ? 0.75 : 1.0,
      mute: false,
      autoDuck: Boolean(opts.autoDuck ?? (trackNum === 1)),
      noiseReduction: opts.noiseReduction || 'none',
      voiceEffect: opts.voiceEffect || 'none',
      audioEq: opts.audioEq || 'none',
      fadeIn: opts.fadeIn ?? (trackNum === 1 ? 0.4 : 0.05),
      fadeOut: opts.fadeOut ?? (trackNum === 1 ? 0.6 : 0.1)
    };
    state.audioClips.push(ac);
    state.selected = { type: 'audio', id: ac.id };
    switchInspectorTab('audio');
    syncMediaPools();
    renderAll();
  }

  // --- Add Clips, Callouts, Adjustment Layers & Pro Tools ---
  function createDefaultFilter() {
    return {
      preset: 'none',
      exposure: 0,
      brightness: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      temperature: 0,
      tint: 0,
      saturation: 100,
      gamma: 1.0,
      lutPath: null,
      lutName: null
    };
  }

  function isTrackLocked(trackId) {
    return Boolean(state.tracks[trackId]?.locked);
  }

  function isAudioTrackEffectiveMuted(trackNum) {
    const a1 = state.tracks.audio1 || { mute: false, solo: false };
    const a2 = state.tracks.audio2 || { mute: false, solo: false };
    const anySolo = a1.solo || a2.solo;
    const t = trackNum === 2 ? a2 : a1;
    if (anySolo) return !t.solo;
    return Boolean(t.mute);
  }

  function setToolMode(mode) {
    state.toolMode = mode === 'razor' ? 'razor' : 'select';
    dom.btnToolSelect?.classList.toggle('active-toggle', state.toolMode === 'select');
    dom.btnToolRazor?.classList.toggle('active-toggle', state.toolMode === 'razor');
    dom.timelineCanvas?.classList.toggle('razor-mode', state.toolMode === 'razor');
  }

  function updateProxyModeBtn() {
    if (!dom.btnProxyMode) return;
    dom.btnProxyMode.textContent = state.proxyMode ? 'Proxy: 720p' : 'Proxy: Off';
    dom.btnProxyMode.classList.toggle('active-toggle', state.proxyMode);
  }

  async function generateProxyForMedia(mediaId) {
    const media = getMediaById(mediaId);
    if (!media || media.type !== 'video') return;
    if (!isDesktop) {
      return showToast('4K Proxy generation works on Desktop (Windows/Linux) FFmpeg engine.');
    }
    showToast(`720p Proxy ဖန်တီးနေပါသည်: ${media.fileName}...`, 4000);
    try {
      const res = await api.generateProxy(media.filePath);
      media.proxyPath = res.proxyPath;
      media.proxyUrl = res.proxyUrl;
      state.proxyMode = true;
      updateProxyModeBtn();
      syncMediaPools();
      renderMediaLibrary();
      showToast(`720p Proxy အဆင်သင့်ဖြစ်ပါပြီ: ${media.fileName}`);
    } catch (err) {
      showToast(`Proxy Error: ${err.message}`, 4500);
    }
  }

  function getColorTarget() {
    const vc = getSelectedVideoClip();
    if (vc) return { kind: 'video', item: vc, label: `V1: ${vc.name}` };
    const ov = getSelectedOverlayClip();
    if (ov && ov.type === 'adjustment') return { kind: 'adjustment', item: ov, label: `ADJ: ${ov.name}` };
    return null;
  }

  function applyLutContent(fileName, content, filePath = null) {
    const target = getColorTarget();
    if (!target) return showToast('LUT ထည့်ရန် ဗီဒီယိုကလစ် သို့မဟုတ် Adjustment Layer တစ်ခုကို အရင်ရွေးပါ');
    const parsed = window.MYM_PRO ? window.MYM_PRO.parseCubeLut(content, fileName) : null;
    if (!parsed) return showToast('Invalid .cube 3D LUT file');
    pushHistory();
    target.item.filter = target.item.filter || createDefaultFilter();
    const cacheKey = filePath || `mem:${fileName}`;
    lutCache.set(cacheKey, parsed);
    target.item.filter.lutPath = filePath || null;
    target.item.filter.lutKey = cacheKey;
    target.item.filter.lutName = fileName;
    renderInspector();
    renderPreviewFrame();
    showToast(`3D LUT ထည့်ပြီးပါပြီ: ${fileName}`);
  }

  async function importLutFile() {
    const target = getColorTarget();
    if (!target) return showToast('LUT ထည့်ရန် ဗီဒီယိုကလစ် သို့မဟုတ် Adjustment Layer တစ်ခုကို အရင်ရွေးပါ');
    if (isDesktop && api.openLutDialog) {
      const res = await api.openLutDialog();
      if (res && res.content) applyLutContent(res.fileName, res.content, res.filePath);
    } else if (dom.browserLutInput) {
      dom.browserLutInput.click();
    }
  }

  function addAdjustmentLayer() {
    if (isTrackLocked('overlay')) return showToast('O1 Track Lock ချထားပါသည်');
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const total = getTotalDuration();
    const end = Number(Math.max(start + 4.0, total > start + 1 ? total : start + 5.0).toFixed(2));
    const ov = {
      id: uid('ov'),
      type: 'adjustment',
      name: 'Adjustment Layer',
      start,
      end,
      filter: createDefaultFilter(),
      fx: { vignette: false, sharpen: false, grain: false, glitch: false }
    };
    state.overlayClips.push(ov);
    state.selected = { type: 'overlay', id: ov.id };
    switchInspectorTab('color');
    renderAll();
    showToast('Adjustment Layer ထည့်ပြီးပါပြီ — Lumetri Color ဖြင့် Global Grade ပြင်နိုင်ပါပြီ');
  }

  function markInPoint() {
    pushHistory();
    state.workIn = Number(state.playhead.toFixed(2));
    if (state.workOut !== null && state.workOut <= state.workIn + 0.1) state.workOut = null;
    renderTimeline();
    showToast(`Work Area In [ ${formatTime(state.workIn)}`);
  }

  function markOutPoint() {
    pushHistory();
    state.workOut = Number(state.playhead.toFixed(2));
    if (state.workIn !== null && state.workOut <= state.workIn + 0.1) state.workIn = 0;
    renderTimeline();
    showToast(`Work Area Out ] ${formatTime(state.workOut)}`);
  }

  function clearWorkArea() {
    if (state.workIn === null && state.workOut === null) return;
    pushHistory();
    state.workIn = null;
    state.workOut = null;
    renderTimeline();
    showToast('Work Area (I/O) ဖျက်ပြီးပါပြီ');
  }

  function addTimelineMarker() {
    pushHistory();
    const t = Number(state.playhead.toFixed(2));
    const idx = state.markers.length + 1;
    state.markers.push({ id: uid('mk'), time: t, label: `M${idx}` });
    renderTimeline();
    showToast(`⚑ Marker M${idx} @ ${formatTime(t)}`);
  }

  function addMediaToTimeline(mediaId) {
    const media = getMediaById(mediaId);
    if (!media) return;
    if (media.type === 'image') { addImageOverlay(media.id); return; }
    if (media.type === 'audio') { addAudioAssetAt(media, state.playhead, 1); return; }
    if (isTrackLocked('video')) return showToast('V1 Track Lock ချထားပါသည်');

    pushHistory();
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
      kenBurns: { enabled: false, startZoom: 1.0, endZoom: 1.35, startX: 50, startY: 50, endX: 50, endY: 50 },
      fx: { vignette: false, sharpen: false, grain: false, glitch: false, shake: false, stabilize: false },
      transition: { type: 'none', duration: 0.5 },
      rotation: 0,
      flipH: false,
      flipV: false,
      crop: { top: 0, bottom: 0, left: 0, right: 0 },
      volume: 1.0,
      mute: false,
      pan: 0,
      eq3: { bass: 0, mid: 0, treble: 0 },
      noiseReduction: 'none',
      voiceEffect: 'none',
      audioEq: 'none',
      filter: createDefaultFilter()
    };
    state.videoClips.push(clip);
    state.selected = { type: 'video', id: clip.id };
    switchInspectorTab('video');
    syncMediaPools();
    renderAll();
  }

  function addCalloutOverlay(shape = 'arrow') {
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((start + 3.5).toFixed(2));
    const defaults = {
      arrow: { name: 'Arrow မြှားပြ', color: '#e5a00d', size: 18, rotation: 0 },
      box: { name: 'Highlight Box', color: '#ef4444', size: 24, rotation: 0 },
      circle: { name: 'Circle Ring', color: '#22c55e', size: 20, rotation: 0 },
      subscribe: { name: 'Subscribe Badge', color: '#ef4444', size: 22, rotation: 0 },
      like: { name: 'Like Badge', color: '#38bdf8', size: 18, rotation: 0 }
    }[shape] || { name: 'Callout', color: '#e5a00d', size: 18, rotation: 0 };

    const ov = {
      id: uid('ov'),
      type: 'callout',
      shape,
      name: defaults.name,
      color: defaults.color,
      size: defaults.size,
      rotation: defaults.rotation,
      start,
      end,
      x: 50,
      y: 50
    };
    state.overlayClips.push(ov);
    state.selected = { type: 'overlay', id: ov.id };
    switchInspectorTab('overlay');
    renderAll();
    showToast(`${defaults.name} ထည့်ပြီးပါပြီ (Canvas မှာ ဆွဲရွှေ့နိုင်)`);
  }

  function addBlurOverlay(mode = 'blur') {
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((start + 4.0).toFixed(2));
    const ov = {
      id: uid('ov'), type: 'blur', name: mode === 'mosaic' ? 'Mosaic Box' : 'Blur Box',
      mode, strength: 18, start, end, x: 50, y: 50, width: 28, height: 18
    };
    state.overlayClips.push(ov);
    state.selected = { type: 'overlay', id: ov.id };
    switchInspectorTab('overlay');
    renderAll();
    showToast(mode === 'mosaic' ? 'Mosaic ဝါးကွက် ထည့်ပြီးပါပြီ' : 'Blur ဝါးကွက် ထည့်ပြီးပါပြီ');
  }

  function addImageOverlay(mediaId) {
    const media = getMediaById(mediaId);
    if (!media) return;
    pushHistory();
    const total = getTotalDuration();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((total > start + 1 ? total : start + 5.0).toFixed(2));
    const ov = {
      id: uid('ov'), type: 'image', mediaId: media.id, name: media.fileName,
      start, end, x: 88, y: 14, scale: 20, opacity: 0.92
    };
    state.overlayClips.push(ov);
    state.selected = { type: 'overlay', id: ov.id };
    switchInspectorTab('overlay');
    syncMediaPools();
    renderAll();
  }

  function addChromaOverlay(mediaId, layout = 'pip', chromaEnabled = true) {
    const media = getMediaById(mediaId);
    if (!media) return;
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((start + Math.min(media.duration || 5, 10)).toFixed(2));
    const prefix = layout.startsWith('split') ? 'Split' : 'GS';
    const ov = {
      id: uid('ov'), type: 'chroma', layout, mediaId: media.id, name: `${prefix}: ${media.fileName}`,
      inPoint: 0, start, end, x: 50, y: 78, scale: 48,
      chromaEnabled, keyColor: '#00ff00', similarity: 0.28, blend: 0.12, volume: 0.8, mute: false
    };
    state.overlayClips.push(ov);
    state.selected = { type: 'overlay', id: ov.id };
    switchInspectorTab('overlay');
    syncMediaPools();
    renderAll();
    showToast(layout.startsWith('split') ? 'Split Screen ကို O1 track ထဲ ထည့်ပြီးပါပြီ!' : 'Green Screen Overlay ကို O1 track ထဲ ထည့်ပြီးပါပြီ!');
  }

  function addTextOverlay(preset = 'subtitle') {
    pushHistory();
    const start = Number(state.playhead.toFixed(2));
    const end = Number((start + 4.0).toFixed(2));
    const templates = {
      title: {
        text: 'MYM Cut Studio', fontFamily: 'Poppins', animation: 'pop', fontSize: 64,
        color: '#ffffff', strokeColor: '#000000', bgColor: '#000000', bgEnabled: false, bold: true, shadow: true, x: 50, y: 48
      },
      subtitle: {
        text: 'မင်္ဂလာပါ — Subtitle Sample', fontFamily: 'Noto Sans Myanmar', animation: 'none', fontSize: 40,
        color: '#ffffff', strokeColor: '#000000', bgColor: '#000000', bgEnabled: true, bold: true, shadow: true, x: 50, y: 86
      },
      lower: {
        text: 'နည်းပညာ / Tech Review', fontFamily: 'Noto Sans Myanmar', animation: 'slideup', fontSize: 34,
        color: '#111111', strokeColor: '#000000', bgColor: '#e5a00d', bgEnabled: true, bold: true, shadow: false, x: 28, y: 84
      }
    };
    const t = templates[preset] || templates.subtitle;
    const item = { id: uid('tclip'), start, end, ...t, fadeIn: 0, fadeOut: 0 };
    state.textClips.push(item);
    state.selected = { type: 'text', id: item.id };
    switchInspectorTab('text');
    renderAll();
  }

  // --- Audio Detach (V1 -> A2) ---
  function detachSelectedVideoAudio() {
    const vc = getSelectedVideoClip();
    if (!vc || vc.isFreezeFrame) return showToast('အသံခွဲထုတ်ရန် V1 ဗီဒီယိုကလစ်တစ်ခုကို ရွေးပါ');
    const media = getMediaById(vc.mediaId);
    if (!media || media.hasAudio === false) return showToast('ဒီဗီဒီယိုမှာ အသံမပါပါ');

    const layout = getVideoTimelineLayout();
    const hit = layout.find((it) => it.clip.id === vc.id);
    const startAt = hit ? hit.start : 0;

    pushHistory();
    vc.mute = true;
    const ac = {
      id: uid('aclip'),
      track: 2,
      mediaId: media.id,
      name: `Audio (${vc.name})`,
      startTime: Number(startAt.toFixed(2)),
      inPoint: vc.inPoint,
      outPoint: vc.outPoint,
      duration: vc.duration,
      volume: vc.volume ?? 1.0,
      mute: false,
      autoDuck: false,
      noiseReduction: vc.noiseReduction || 'none',
      voiceEffect: vc.voiceEffect || 'none',
      audioEq: vc.audioEq || 'none',
      fadeIn: 0,
      fadeOut: 0
    };
    state.audioClips.push(ac);
    state.selected = { type: 'audio', id: ac.id };
    switchInspectorTab('audio');
    syncMediaPools();
    renderAll();
    showToast('ဗီဒီယိုအသံကို A2 track ပေါ် သီးသန့်ခွဲထုတ်ပြီးပါပြီ!');
  }

  // --- V1 Split, Razor Cut, Freeze, Duplicate, Move, Delete & Ripple Delete ---
  function splitVideoAtTime(t) {
    if (isTrackLocked('video')) return showToast('V1 Track Lock ချထားပါသည်');
    const layout = getVideoTimelineLayout();
    const hit = layout.find((item) => t > item.start + 0.1 && t < item.end - 0.1);
    if (!hit) return showToast('ဖြတ်ရန် Playhead သို့မဟုတ် Razor ကို ဗီဒီယိုကလစ် အလယ်မှာ ထားပါ');

    pushHistory();
    if (hit.clip.isFreezeFrame) {
      const d1 = Number((t - hit.start).toFixed(2));
      const d2 = Number((hit.end - t).toFixed(2));
      const a = { ...JSON.parse(JSON.stringify(hit.clip)), freezeDuration: d1 };
      const b = { ...JSON.parse(JSON.stringify(hit.clip)), id: uid('vclip'), freezeDuration: d2 };
      state.videoClips.splice(hit.index, 1, a, b);
      state.selected = { type: 'video', id: b.id };
    } else {
      const { clip, index, start } = hit;
      const splitSrc = clip.inPoint + (t - start) * (clip.speed || 1);
      const a = { ...JSON.parse(JSON.stringify(clip)), outPoint: Number(splitSrc.toFixed(3)), transition: { type: 'none', duration: 0.5 } };
      const b = { ...JSON.parse(JSON.stringify(clip)), id: uid('vclip'), inPoint: Number(splitSrc.toFixed(3)) };
      state.videoClips.splice(index, 1, a, b);
      state.selected = { type: 'video', id: b.id };
    }
    syncMediaPools();
    renderAll();
    showToast('ဗီဒီယို ဖြတ်ပြီးပါပြီ / Clip split');
  }

  function splitSelectedOrActiveVideo() {
    splitVideoAtTime(state.playhead);
  }

  function insertFreezeFrameAtPlayhead() {
    const layout = getVideoTimelineLayout();
    const t = state.playhead;
    const hit = layout.find((item) => t >= item.start && t <= item.end) || (layout.length ? layout[0] : null);
    if (!hit) return showToast('Freeze Frame ထည့်ရန် V1 မှာ ဗီဒီယို အရင်ထည့်ပါ');

    pushHistory();
    const { clip, index, start, end } = hit;
    const speed = clip.speed || 1;
    const sourceTime = clip.isFreezeFrame
      ? clip.freezeFrameAt
      : Number((clip.inPoint + Math.max(0, Math.min(end - start, t - start)) * speed).toFixed(3));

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
      const a = { ...JSON.parse(JSON.stringify(clip)), outPoint: sourceTime, transition: { type: 'none', duration: 0.5 } };
      const b = { ...JSON.parse(JSON.stringify(clip)), id: uid('vclip'), inPoint: sourceTime };
      state.videoClips.splice(index, 1, a, freezeClip, b);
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
    const { type, id } = state.selected;
    if (type === 'video' && isTrackLocked('video')) return showToast('V1 Track Lock ချထားပါသည်');
    if (type === 'overlay' && isTrackLocked('overlay')) return showToast('O1 Track Lock ချထားပါသည်');
    if (type === 'text' && isTrackLocked('text')) return showToast('T1 Track Lock ချထားပါသည်');
    if (type === 'audio') {
      const ac = state.audioClips.find((c) => c.id === id);
      const tid = ac?.track === 2 ? 'audio2' : 'audio1';
      if (isTrackLocked(tid)) return showToast(`${tid.toUpperCase()} Track Lock ချထားပါသည်`);
    }
    pushHistory();
    if (type === 'video') state.videoClips = state.videoClips.filter((c) => c.id !== id);
    else if (type === 'overlay') state.overlayClips = state.overlayClips.filter((c) => c.id !== id);
    else if (type === 'text') state.textClips = state.textClips.filter((c) => c.id !== id);
    else if (type === 'audio') state.audioClips = state.audioClips.filter((c) => c.id !== id);
    state.selected = null;
    syncMediaPools();
    renderAll();
  }

  /**
   * Premiere-style Ripple Delete: deletes the selected clip and shifts downstream
   * overlays, text, audio, and markers left by the deleted clip's duration.
   */
  function rippleDeleteSelected() {
    if (!state.selected) return;
    const { type, id } = state.selected;
    if (type !== 'video') {
      deleteSelected();
      return;
    }
    if (isTrackLocked('video')) return showToast('V1 Track Lock ချထားပါသည်');
    const layout = getVideoTimelineLayout();
    const target = layout.find((it) => it.clip.id === id);
    if (!target) return;

    pushHistory();
    const cutAt = target.start;
    const shift = target.duration;
    state.videoClips = state.videoClips.filter((c) => c.id !== id);

    // Ripple shift unlocked overlays, text, audio, and markers past the deleted clip
    if (!isTrackLocked('overlay')) {
      state.overlayClips.forEach((ov) => {
        if (ov.start >= cutAt + shift * 0.5) {
          ov.start = Number(Math.max(0, ov.start - shift).toFixed(2));
          ov.end = Number(Math.max(ov.start + 0.2, ov.end - shift).toFixed(2));
        }
      });
    }
    if (!isTrackLocked('text')) {
      state.textClips.forEach((tc) => {
        if (tc.start >= cutAt + shift * 0.5) {
          tc.start = Number(Math.max(0, tc.start - shift).toFixed(2));
          tc.end = Number(Math.max(tc.start + 0.2, tc.end - shift).toFixed(2));
        }
      });
    }
    state.audioClips.forEach((ac) => {
      const tid = ac.track === 2 ? 'audio2' : 'audio1';
      if (!isTrackLocked(tid) && ac.startTime >= cutAt + shift * 0.5) {
        ac.startTime = Number(Math.max(0, ac.startTime - shift).toFixed(2));
      }
    });
    state.markers.forEach((mk) => {
      if (mk.time >= cutAt + shift * 0.5) mk.time = Number(Math.max(0, mk.time - shift).toFixed(2));
    });

    state.selected = null;
    state.playhead = Math.min(state.playhead, getTotalDuration());
    syncMediaPools();
    renderAll();
    showToast(`⌫ Ripple Deleted (${shift.toFixed(1)}s ကွက်လပ်ပြန်ကပ်ပြီး)`);
  }

  // --- Preview Compositor (9:16 Blur BG, Keyframe Zoom/Pan, Lumetri + LUT, Adjustment Layer) ---
  function buildCssFilter(filterObj) {
    const f = filterObj || {};
    const parts = [];
    const preset = FILTER_PRESETS.find((p) => p.id === (f.preset || 'none'));
    if (preset && preset.css) parts.push(preset.css);

    const exp = Math.max(-2, Math.min(2, Number(f.exposure || 0)));
    const b = Number(f.brightness || 0);
    const c = Number(f.contrast || 0);
    const s = f.saturation !== undefined ? Number(f.saturation) : 100;
    const g = f.gamma !== undefined ? Number(f.gamma) : 1;

    const effB = Math.max(0.1, (1 + b / 100) * Math.pow(2, exp * 0.45) * Math.pow(g, 0.35));
    const effC = Math.max(0.1, 1 + c / 100);
    const effS = Math.max(0, s / 100);
    if (Math.abs(effB - 1) > 0.01) parts.push(`brightness(${effB.toFixed(2)})`);
    if (Math.abs(effC - 1) > 0.01) parts.push(`contrast(${effC.toFixed(2)})`);
    if (Math.abs(effS - 1) > 0.01) parts.push(`saturate(${effS.toFixed(2)})`);
    return parts.join(' ') || 'none';
  }

  function drawVideoClipFrame(targetCtx, item, cw, ch, offsetX = 0, zoomScale = 1, alpha = 1) {
    const clip = item.clip;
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

    // 9:16 Auto-Blur Background (cover)
    if (state.bgMode === 'blur') {
      const coverScale = Math.max(cw / effW, ch / effH);
      targetCtx.save();
      targetCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
      targetCtx.filter = 'blur(24px) brightness(0.68)';
      targetCtx.translate(cw / 2 + offsetX, ch / 2);
      targetCtx.rotate((rot * Math.PI) / 180);
      targetCtx.scale(clip.flipH ? -1 : 1, clip.flipV ? -1 : 1);
      targetCtx.drawImage(v, cL, cT, sw, sh, (-sw * coverScale) / 2, (-sh * coverScale) / 2, sw * coverScale, sh * coverScale);
      targetCtx.restore();
    }

    // Keyframe Zoom & Pan interpolation
    let kbZoom = 1;
    let kbShiftX = 0;
    let kbShiftY = 0;
    if (clip.kenBurns && clip.kenBurns.enabled) {
      const kb = clip.kenBurns;
      const p = Math.max(0, Math.min(1, (state.playhead - item.start) / Math.max(0.05, item.duration)));
      kbZoom = (kb.startZoom || 1) + ((kb.endZoom || 1.35) - (kb.startZoom || 1)) * p;
      const fx = ((kb.startX ?? 50) + ((kb.endX ?? 50) - (kb.startX ?? 50)) * p) / 100;
      const fy = ((kb.startY ?? 50) + ((kb.endY ?? 50) - (kb.startY ?? 50)) * p) / 100;
      kbShiftX = (0.5 - fx) * cw * (kbZoom - 1);
      kbShiftY = (0.5 - fy) * ch * (kbZoom - 1);
    }

    // Shake FX
    let shakeX = 0;
    let shakeY = 0;
    if (clip.fx?.shake && !clip.isFreezeFrame) {
      shakeX = Math.sin(state.playhead * 32) * 10;
      shakeY = Math.cos(state.playhead * 26) * 8;
    }

    const totalScale = Math.min(cw / effW, ch / effH) * zoomScale * kbZoom * (clip.fx?.shake ? 1.06 : 1);
    const drawW = sw * totalScale;
    const drawH = sh * totalScale;

    targetCtx.save();
    targetCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
    targetCtx.filter = buildCssFilter(clip.filter);
    targetCtx.translate(cw / 2 + offsetX + kbShiftX + shakeX, ch / 2 + kbShiftY + shakeY);
    targetCtx.rotate((rot * Math.PI) / 180);
    targetCtx.scale(clip.flipH ? -1 : 1, clip.flipV ? -1 : 1);
    targetCtx.drawImage(v, cL, cT, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);

    // Subtle RGB Glitch preview offset
    if (clip.fx?.glitch) {
      targetCtx.globalAlpha = 0.25;
      targetCtx.globalCompositeOperation = 'screen';
      targetCtx.drawImage(v, cL, cT, sw, sh, -drawW / 2 - 7, -drawH / 2, drawW, drawH);
    }
    targetCtx.restore();

    // Vignette preview overlay
    if (clip.fx?.vignette) {
      const grad = targetCtx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.28, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.68)');
      targetCtx.save();
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, cw, ch);
      targetCtx.restore();
    }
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

  /**
   * Draw crisp vector Callout / Sticker on a canvas (used for BOTH live preview and FFmpeg PNG export!).
   */
  function drawCalloutOnContext(targetCtx, ov, cw, ch) {
    const cx = (Number(ov.x ?? 50) / 100) * cw;
    const cy = (Number(ov.y ?? 50) / 100) * ch;
    const sz = Math.max(36, (Math.min(cw, ch) * (Number(ov.size || 18))) / 100);
    const color = ov.color || '#e5a00d';
    const rotRad = ((Number(ov.rotation || 0)) * Math.PI) / 180;

    targetCtx.save();
    targetCtx.translate(cx, cy);
    targetCtx.rotate(rotRad);
    targetCtx.shadowColor = 'rgba(0,0,0,0.55)';
    targetCtx.shadowBlur = Math.round(sz * 0.12);
    targetCtx.shadowOffsetY = Math.round(sz * 0.04);

    let boxW = sz * 1.4;
    let boxH = sz;

    if (ov.shape === 'arrow') {
      boxW = sz * 1.6;
      boxH = sz * 0.85;
      targetCtx.fillStyle = color;
      targetCtx.strokeStyle = '#111111';
      targetCtx.lineWidth = Math.max(2, sz * 0.045);
      targetCtx.beginPath();
      targetCtx.moveTo(-boxW * 0.5, -boxH * 0.22);
      targetCtx.lineTo(boxW * 0.08, -boxH * 0.22);
      targetCtx.lineTo(boxW * 0.08, -boxH * 0.5);
      targetCtx.lineTo(boxW * 0.5, 0);
      targetCtx.lineTo(boxW * 0.08, boxH * 0.5);
      targetCtx.lineTo(boxW * 0.08, boxH * 0.22);
      targetCtx.lineTo(-boxW * 0.5, boxH * 0.22);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
    } else if (ov.shape === 'box') {
      boxW = sz * 1.65;
      boxH = sz * 1.05;
      targetCtx.strokeStyle = color;
      targetCtx.lineWidth = Math.max(4, sz * 0.075);
      roundRect(targetCtx, -boxW / 2, -boxH / 2, boxW, boxH, Math.round(sz * 0.12));
      targetCtx.stroke();
    } else if (ov.shape === 'circle') {
      boxW = sz * 1.25;
      boxH = sz * 1.25;
      targetCtx.strokeStyle = color;
      targetCtx.lineWidth = Math.max(4, sz * 0.08);
      targetCtx.beginPath();
      targetCtx.arc(0, 0, sz * 0.56, 0, Math.PI * 2);
      targetCtx.stroke();
    } else if (ov.shape === 'subscribe' || ov.shape === 'like') {
      const label = ov.shape === 'subscribe' ? '🔔 SUBSCRIBE' : '👍 LIKE';
      boxW = sz * 2.15;
      boxH = sz * 0.72;
      targetCtx.fillStyle = color;
      roundRect(targetCtx, -boxW / 2, -boxH / 2, boxW, boxH, boxH * 0.45);
      targetCtx.fill();
      targetCtx.shadowBlur = 0;
      targetCtx.fillStyle = '#ffffff';
      targetCtx.font = `700 ${Math.round(boxH * 0.46)}px "Poppins", "Inter", sans-serif`;
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.fillText(label, 0, 1);
    }

    targetCtx.restore();
    return { x: cx - boxW / 2, y: cy - boxH / 2, w: boxW, h: boxH };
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
        const prog = Math.min(1, elapsed / Math.max(0.1, Math.min(1.6, dur * 0.65)));
        displayText = glyphs.slice(0, Math.max(1, Math.ceil(glyphs.length * prog))).join('');
      } else if (anim === 'fade') {
        alpha = Math.min(1, elapsed / Math.max(0.25, item.fadeIn || 0.35));
      } else if (anim === 'slideup') {
        const p = Math.min(1, elapsed / Math.max(0.1, Math.min(0.45, dur * 0.4)));
        alpha = p;
        yOffset = Math.round(canvasH * 0.07 * (1 - p));
      } else if (anim === 'pop') {
        const p = Math.min(1, elapsed / Math.max(0.1, Math.min(0.30, dur * 0.35)));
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
    lines.forEach((line) => { const w = targetCtx.measureText(line).width; if (w > maxLineW) maxLineW = w; });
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

  let activeHitboxes = [];

  function applyCanvasLumetriAndLut(targetCtx, filterObj, cw, ch) {
    if (!filterObj || !window.MYM_PRO) return;
    const f = filterObj;
    const parsedLut = f.lutKey ? lutCache.get(f.lutKey) : null;
    const needsPixel =
      Math.abs(Number(f.temperature || 0)) > 1 ||
      Math.abs(Number(f.tint || 0)) > 1 ||
      Math.abs(Number(f.highlights || 0)) > 1 ||
      Math.abs(Number(f.shadows || 0)) > 1 ||
      Boolean(parsedLut);
    if (!needsPixel) return;
    try {
      const imgData = targetCtx.getImageData(0, 0, cw, ch);
      window.MYM_PRO.applyProPixelGrade(imgData, f, parsedLut);
      targetCtx.putImageData(imgData, 0, 0);
    } catch (_) {
      // Ignore tainted canvas errors
    }
  }

  function applyAdjustmentLayerToCanvas(targetCtx, ov, cw, ch) {
    const css = buildCssFilter(ov.filter);
    if (css && css !== 'none') {
      fxCanvas.width = cw;
      fxCanvas.height = ch;
      fxCtx.save();
      fxCtx.filter = css;
      fxCtx.drawImage(dom.previewCanvas, 0, 0);
      fxCtx.restore();
      targetCtx.drawImage(fxCanvas, 0, 0);
    }
    applyCanvasLumetriAndLut(targetCtx, ov.filter, cw, ch);
    const fx = ov.fx || {};
    if (fx.vignette) {
      targetCtx.save();
      const grad = targetCtx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.28, cw / 2, ch / 2, Math.max(cw, ch) * 0.68);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.62)');
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, cw, ch);
      targetCtx.restore();
    }
    if (fx.glitch) {
      targetCtx.save();
      targetCtx.globalAlpha = 0.14;
      targetCtx.fillStyle = '#ff2244';
      targetCtx.fillRect(0, Math.floor((state.playhead * 190) % ch), cw, 6);
      targetCtx.fillStyle = '#00e5ff';
      targetCtx.fillRect(0, Math.floor((state.playhead * 310 + 80) % ch), cw, 4);
      targetCtx.restore();
    }
  }

  let scopeLastTs = 0;

  function renderPreviewFrame() {
    const cw = dom.previewCanvas.width;
    const ch = dom.previewCanvas.height;
    const t = state.playhead;

    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cw, ch);

    const hasAnything = state.videoClips.length || state.textClips.length || state.overlayClips.length;
    dom.emptyStageOverlay.style.display = hasAnything ? 'none' : 'flex';

    // 1. V1 Video + Transitions (respects track visibility toggle)
    const layout = getVideoTimelineLayout();
    const activeItems = state.tracks.video?.visible === false
      ? []
      : layout.filter((it) => t >= it.start && t < it.end);
    if (state.tracks.video?.visible !== false && activeItems.length === 0 && layout.length && Math.abs(t - layout[layout.length - 1].end) < 0.05) {
      activeItems.push(layout[layout.length - 1]);
    }

    if (activeItems.length === 1) {
      drawVideoClipFrame(ctx, activeItems[0], cw, ch);
      applyCanvasLumetriAndLut(ctx, activeItems[0].clip.filter, cw, ch);
    } else if (activeItems.length >= 2) {
      const outItem = activeItems[0];
      const inItem = activeItems[1];
      const tr = outItem.clip.transition || { type: 'fade', duration: 0.5 };
      const td = Math.max(0.08, inItem.overlapIn || tr.duration || 0.5);
      const p = Math.max(0, Math.min(1, (t - inItem.start) / td));
      if (tr.type === 'fadeblack') {
        if (p < 0.5) drawVideoClipFrame(ctx, outItem, cw, ch, 0, 1, 1 - p * 2);
        else drawVideoClipFrame(ctx, inItem, cw, ch, 0, 1, (p - 0.5) * 2);
      } else if (tr.type === 'slideleft') {
        drawVideoClipFrame(ctx, outItem, cw, ch, -cw * p, 1, 1);
        drawVideoClipFrame(ctx, inItem, cw, ch, cw * (1 - p), 1, 1);
      } else if (tr.type === 'slideright') {
        drawVideoClipFrame(ctx, outItem, cw, ch, cw * p, 1, 1);
        drawVideoClipFrame(ctx, inItem, cw, ch, -cw * (1 - p), 1, 1);
      } else if (tr.type === 'wipeleft') {
        drawVideoClipFrame(ctx, outItem, cw, ch);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cw * p, ch); ctx.clip();
        drawVideoClipFrame(ctx, inItem, cw, ch);
        ctx.restore();
      } else if (tr.type === 'zoomin') {
        drawVideoClipFrame(ctx, outItem, cw, ch, 0, 1 + p * 0.35, 1 - p);
        drawVideoClipFrame(ctx, inItem, cw, ch, 0, 1, p);
      } else {
        drawVideoClipFrame(ctx, outItem, cw, ch, 0, 1, 1);
        drawVideoClipFrame(ctx, inItem, cw, ch, 0, 1, p);
      }
      applyCanvasLumetriAndLut(ctx, inItem.clip.filter, cw, ch);
    }

    // 2. O1 Overlays (Adjustment Layers, Blur, Image, Split/Chroma, Callouts)
    activeHitboxes = [];
    if (state.tracks.overlay?.visible !== false) {
      state.overlayClips.forEach((ov) => {
        if (t < ov.start || t > ov.end) return;

        if (ov.type === 'adjustment') {
          applyAdjustmentLayerToCanvas(ctx, ov, cw, ch);
        } else if (ov.type === 'blur') {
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
            fxCanvas.width = sw; fxCanvas.height = sh;
            fxCtx.imageSmoothingEnabled = false;
            fxCtx.drawImage(dom.previewCanvas, bx, by, bw, bh, 0, 0, sw, sh);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(fxCanvas, 0, 0, sw, sh, bx, by, bw, bh);
          } else {
            ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
            ctx.filter = `blur(${Math.round(str * 0.7)}px)`;
            ctx.drawImage(dom.previewCanvas, 0, 0);
          }
          ctx.restore();

          const isSel = state.selected?.type === 'overlay' && state.selected.id === ov.id;
          ctx.save();
          ctx.strokeStyle = isSel ? '#e5a00d' : 'rgba(224, 122, 95, 0.55)';
          ctx.lineWidth = isSel ? 2.5 : 1.5;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(bx, by, bw, bh);
          ctx.restore();
          activeHitboxes.push({ type: 'overlay', id: ov.id, box: { x: bx, y: by, w: bw, h: bh } });
        } else if (ov.type === 'callout') {
          const box = drawCalloutOnContext(ctx, ov, cw, ch);
          if (state.selected?.type === 'overlay' && state.selected.id === ov.id) {
            ctx.save();
            ctx.strokeStyle = '#e5a00d'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
            ctx.strokeRect(box.x - 4, box.y - 4, box.w + 8, box.h + 8);
            ctx.restore();
          }
          activeHitboxes.push({ type: 'overlay', id: ov.id, box });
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
              ctx.save(); ctx.strokeStyle = '#e5a00d'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
              ctx.strokeRect(bx - 3, by - 3, drawW + 6, drawH + 6); ctx.restore();
            }
            activeHitboxes.push({ type: 'overlay', id: ov.id, box: { x: bx, y: by, w: drawW, h: drawH } });
          }
        } else if (ov.type === 'chroma') {
          const v = chromaVideoPool.get(ov.id);
          if (v && v.readyState >= 2) {
            const lay = ov.layout || 'pip';
            if (lay === 'split-lr' || lay === 'split-tb') {
              const dx = lay === 'split-lr' ? cw / 2 : 0;
              const dy = lay === 'split-tb' ? ch / 2 : 0;
              const dw = lay === 'split-lr' ? cw / 2 : cw;
              const dh = lay === 'split-tb' ? ch / 2 : ch;
              const vw = v.videoWidth || 1280;
              const vh = v.videoHeight || 720;
              const s = Math.max(dw / vw, dh / vh);
              const sw = dw / s;
              const sh = dh / s;
              ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, dx, dy, dw, dh);
              ctx.save();
              ctx.fillStyle = '#0d0f12';
              if (lay === 'split-lr') ctx.fillRect(cw / 2 - 2, 0, 4, ch);
              else ctx.fillRect(0, ch / 2 - 2, cw, 4);
              ctx.restore();
            } else {
              const drawW = Math.round((cw * (ov.scale || 48)) / 100);
              const drawH = Math.round(drawW * ((v.videoHeight || 720) / (v.videoWidth || 1280)));
              const bx = (cw * (ov.x ?? 50)) / 100 - drawW / 2;
              const by = (ch * (ov.y ?? 78)) / 100 - drawH / 2;

              if (ov.chromaEnabled !== false) {
                const pw = Math.min(360, drawW);
                const ph = Math.max(20, Math.round(pw * (drawH / drawW)));
                fxCanvas.width = pw; fxCanvas.height = ph;
                fxCtx.drawImage(v, 0, 0, pw, ph);
                const frame = fxCtx.getImageData(0, 0, pw, ph);
                const data = frame.data;
                const key = hexToRgb(ov.keyColor || '#00ff00');
                const simDist = (Number(ov.similarity ?? 0.28)) * 442;
                const blendDist = (Number(ov.blend ?? 0.12)) * 442;
                for (let i = 0; i < data.length; i += 4) {
                  const dist = Math.hypot(data[i] - key.r, data[i + 1] - key.g, data[i + 2] - key.b);
                  if (dist < simDist) data[i + 3] = 0;
                  else if (blendDist > 1 && dist < simDist + blendDist) data[i + 3] = Math.round(((dist - simDist) / blendDist) * 255);
                }
                fxCtx.putImageData(frame, 0, 0);
                ctx.drawImage(fxCanvas, 0, 0, pw, ph, bx, by, drawW, drawH);
              } else {
                ctx.drawImage(v, bx, by, drawW, drawH);
              }
              if (state.selected?.type === 'overlay' && state.selected.id === ov.id) {
                ctx.save(); ctx.strokeStyle = '#e5a00d'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
                ctx.strokeRect(bx - 3, by - 3, drawW + 6, drawH + 6); ctx.restore();
              }
              activeHitboxes.push({ type: 'overlay', id: ov.id, box: { x: bx, y: by, w: drawW, h: drawH } });
            }
          }
        }
      });
    }

    // 3. T1 Text / Subtitles (respects track visibility toggle)
    if (state.tracks.text?.visible !== false) {
      state.textClips.forEach((tc) => {
        if (t >= tc.start && t <= tc.end) {
          const box = drawTextItemOnContext(ctx, tc, cw, ch, t);
          if (box) {
            activeHitboxes.push({ type: 'text', id: tc.id, box });
            if (state.selected?.type === 'text' && state.selected.id === tc.id) {
              ctx.save(); ctx.strokeStyle = '#e5a00d'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
              ctx.strokeRect(box.x - 4, box.y - 4, box.w + 8, box.h + 8); ctx.restore();
            }
          }
        }
      });
    }

    ctx.restore();

    // 4. Live RGB Histogram Scope update (throttled to ~12fps during playback, instant while scrubbing)
    const nowTs = performance.now();
    if (window.MYM_PRO && dom.colorScopeCanvas && (!state.playing || nowTs - scopeLastTs > 85)) {
      scopeLastTs = nowTs;
      window.MYM_PRO.renderRgbHistogram(dom.previewCanvas, dom.colorScopeCanvas);
    }
  }

  // --- Playback Engine (with Premiere J/K/L Shuttle & Live VU Meter) ---
  let rafId = null;
  let lastFrameTs = 0;

  function updateShuttleBadge() {
    if (!dom.shuttleBadge) return;
    if (!state.playing || state.shuttleRate === 1) {
      dom.shuttleBadge.hidden = true;
    } else {
      dom.shuttleBadge.hidden = false;
      dom.shuttleBadge.textContent = state.shuttleRate < 0 ? `« ${Math.abs(state.shuttleRate)}x` : `» ${state.shuttleRate}x`;
    }
  }

  function updateVuMeter(levelL, levelR) {
    if (dom.vuBarL) dom.vuBarL.style.width = `${Math.max(0, Math.min(100, Math.round(levelL * 100)))}%`;
    if (dom.vuBarR) dom.vuBarR.style.width = `${Math.max(0, Math.min(100, Math.round(levelR * 100)))}%`;
  }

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
    const rate = state.shuttleRate || 1;
    let vuEnergyL = 0;
    let vuEnergyR = 0;

    for (const item of layout) {
      const v = videoPool.get(item.clip.id);
      if (!v) continue;
      if (t >= item.start && t < item.end) {
        const clip = item.clip;
        if (clip.isFreezeFrame) {
          if (!v.paused) v.pause();
          const target = clip.freezeFrameAt || 0;
          if (forceSeek || Math.abs(v.currentTime - target) > 0.15) { try { v.currentTime = target; } catch (_) {} }
          continue;
        }
        const speed = clip.speed || 1;
        const offsetSrc = (t - item.start) * speed;
        const targetSrc = clip.reverse ? Math.max(clip.inPoint, clip.outPoint - offsetSrc) : Math.min(clip.outPoint, clip.inPoint + offsetSrc);
        const effRate = Math.max(0.25, Math.min(4, speed * Math.abs(rate)));
        v.playbackRate = effRate;
        const isAudible = !clip.mute && !clip.reverse && rate > 0 && state.masterVolume > 0 && state.tracks.video?.visible !== false;
        v.muted = !isAudible;
        v.volume = Math.max(0, Math.min(1, (clip.volume ?? 1) * state.masterVolume));
        if (state.playing && isAudible) {
          const pulse = 0.45 + 0.35 * Math.abs(Math.sin(t * 14 + 0.7));
          vuEnergyL = Math.max(vuEnergyL, v.volume * pulse);
          vuEnergyR = Math.max(vuEnergyR, v.volume * (0.45 + 0.35 * Math.abs(Math.cos(t * 11))));
        }
        if (clip.reverse || rate < 0) {
          if (!v.paused) v.pause();
          try { v.currentTime = Math.max(0, targetSrc); } catch (_) {}
        } else {
          if (forceSeek || Math.abs(v.currentTime - targetSrc) > 0.25) {
            try { v.currentTime = Math.min(v.duration || targetSrc, Math.max(0, targetSrc)); } catch (_) {}
          }
          if (state.playing && v.paused) v.play().catch(() => {});
          else if (!state.playing && !v.paused) v.pause();
        }
      } else if (!v.paused) {
        v.pause();
      }
    }

    for (const ov of state.overlayClips) {
      if (ov.type !== 'chroma') continue;
      const v = chromaVideoPool.get(ov.id);
      if (!v) continue;
      if (t >= ov.start && t < ov.end && state.tracks.overlay?.visible !== false) {
        const target = (ov.inPoint || 0) + (t - ov.start);
        v.muted = Boolean(ov.mute) || rate < 0 || state.masterVolume === 0;
        v.volume = Math.max(0, Math.min(1, (ov.volume ?? 0.8) * state.masterVolume));
        if (forceSeek || Math.abs(v.currentTime - target) > 0.25) { try { v.currentTime = Math.min(v.duration || target, Math.max(0, target)); } catch (_) {} }
        if (state.playing && rate > 0 && v.paused) v.play().catch(() => {});
        else if ((!state.playing || rate < 0) && !v.paused) v.pause();
      } else if (!v.paused) {
        v.pause();
      }
    }

    for (const ac of state.audioClips) {
      const a = audioPool.get(ac.id);
      if (!a) continue;
      const clipDur = Math.max(0.1, ac.outPoint - ac.inPoint);
      const acStart = ac.startTime || 0;
      const trkMuted = isAudioTrackEffectiveMuted(ac.track || 1);
      if (t >= acStart && t < acStart + clipDur) {
        const localT = t - acStart;
        const targetSrc = ac.inPoint + localT;
        let fadeMult = 1;
        if (ac.fadeIn > 0.01 && localT < ac.fadeIn) fadeMult = Math.min(fadeMult, localT / ac.fadeIn);
        if (ac.fadeOut > 0.01 && clipDur - localT < ac.fadeOut) fadeMult = Math.min(fadeMult, (clipDur - localT) / ac.fadeOut);
        const isAudible = !ac.mute && !trkMuted && rate > 0 && state.masterVolume > 0;
        a.muted = !isAudible;
        a.playbackRate = Math.max(0.25, Math.min(4, Math.abs(rate)));
        a.volume = Math.max(0, Math.min(1, (ac.volume ?? 0.8) * state.masterVolume * Math.max(0, fadeMult)));
        if (state.playing && isAudible) {
          const panNorm = Math.max(-1, Math.min(1, (ac.pan || 0) / 100));
          const pL = panNorm > 0 ? 1 - panNorm * 0.85 : 1;
          const pR = panNorm < 0 ? 1 + panNorm * 0.85 : 1;
          const wv = 0.5 + 0.42 * Math.abs(Math.sin(t * 17 + acStart));
          vuEnergyL = Math.max(vuEnergyL, a.volume * pL * wv);
          vuEnergyR = Math.max(vuEnergyR, a.volume * pR * wv);
        }
        if (forceSeek || Math.abs(a.currentTime - targetSrc) > 0.25) { try { a.currentTime = Math.min(a.duration || targetSrc, Math.max(0, targetSrc)); } catch (_) {} }
        if (state.playing && rate > 0 && a.paused) a.play().catch(() => {});
        else if ((!state.playing || rate < 0) && !a.paused) a.pause();
      } else if (!a.paused) {
        a.pause();
      }
    }

    updateVuMeter(state.playing ? vuEnergyL : 0, state.playing ? vuEnergyR : 0);
  }

  function startPlayback(rate = 1) {
    const total = getTotalDuration();
    if (total <= 0) return showToast('Timeline မှာ ဗီဒီယို မရှိသေးပါ');
    state.shuttleRate = rate;
    if (rate > 0 && state.playhead >= total - 0.04) state.playhead = 0;
    if (rate < 0 && state.playhead <= 0.04) state.playhead = total;
    state.playing = true;
    dom.btnPlayPause.textContent = '⏸';
    updateShuttleBadge();
    lastFrameTs = performance.now();
    syncMediaElementsToPlayhead(true);
    if (!rafId) rafId = requestAnimationFrame(playbackLoop);
  }

  function pausePlayback() {
    state.playing = false;
    state.shuttleRate = 1;
    dom.btnPlayPause.textContent = '▶';
    updateShuttleBadge();
    updateVuMeter(0, 0);
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    for (const v of videoPool.values()) v.pause();
    for (const v of chromaVideoPool.values()) v.pause();
    for (const a of audioPool.values()) a.pause();
    renderPreviewFrame();
  }

  function shuttleJKL(key) {
    if (key === 'k') {
      pausePlayback();
      return;
    }
    if (key === 'l') {
      const next = !state.playing || state.shuttleRate < 0 ? 1 : state.shuttleRate === 1 ? 2 : 4;
      startPlayback(next);
    } else if (key === 'j') {
      const next = !state.playing || state.shuttleRate > 0 ? -1 : -2;
      startPlayback(next);
    }
  }

  function playbackLoop(now) {
    if (!state.playing) return;
    const dt = Math.min(0.1, (now - lastFrameTs) / 1000);
    lastFrameTs = now;
    const total = getTotalDuration();
    state.playhead += dt * (state.shuttleRate || 1);
    if (state.playhead >= total && state.shuttleRate > 0) {
      state.playhead = total;
      pausePlayback();
      updatePlayheadUI();
      renderPreviewFrame();
      return;
    }
    if (state.playhead <= 0 && state.shuttleRate < 0) {
      state.playhead = 0;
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
      const proxyBtnHtml = m.type === 'video' && isDesktop
        ? `<button class="media-add-btn prx" title="${m.proxyUrl ? '720p Proxy Ready' : 'Generate 720p Proxy for 4K Smooth Edit'}">${m.proxyUrl ? '✓P' : 'P'}</button>`
        : '';
      const gsBtnHtml = m.type === 'video' ? `<button class="media-add-btn gs" title="Add as Green Screen / Split (O1)">O1</button>` : '';
      const addTitle = m.type === 'image' ? 'Add Logo/Image (O1)' : m.type === 'audio' ? 'Add Audio (A1)' : 'Add Video (V1)';
      const proxyTag = m.proxyUrl ? ' <span class="proxy-pill">720p Proxy</span>' : '';
      row.innerHTML = `
        <div class="media-thumb">${m.thumbnail ? `<img src="${m.thumbnail}" alt="">` : (m.type === 'audio' ? '♫' : m.type === 'image' ? '🖼' : '🎬')}</div>
        <div class="media-info">
          <div class="media-name" title="${escapeHtml(m.fileName)}">${escapeHtml(m.fileName)}</div>
          <div class="media-meta">${m.type.toUpperCase()} • ${m.type === 'image' ? `${m.width}×${m.height}` : formatTime(m.duration)}${proxyTag}</div>
        </div>
        <div class="media-item-actions">
          ${proxyBtnHtml}
          ${gsBtnHtml}
          <button class="media-add-btn main-add" title="${addTitle}">+</button>
        </div>
      `;
      row.querySelector('.main-add').addEventListener('click', (e) => { e.stopPropagation(); addMediaToTimeline(m.id); });
      const gsBtn = row.querySelector('.gs');
      if (gsBtn) gsBtn.addEventListener('click', (e) => { e.stopPropagation(); addChromaOverlay(m.id, 'pip', true); });
      const prxBtn = row.querySelector('.prx');
      if (prxBtn) prxBtn.addEventListener('click', (e) => { e.stopPropagation(); generateProxyForMedia(m.id); });
      row.addEventListener('dblclick', () => addMediaToTimeline(m.id));
      dom.mediaList.appendChild(row);
    });
  }

  function renderFilterAndTransitionGrids() {
    const colorTarget = getColorTarget();
    const vc = getSelectedVideoClip();
    const activePreset = colorTarget ? (colorTarget.item.filter?.preset || 'none') : null;
    const activeTrans = vc ? (vc.transition?.type || 'none') : null;

    [dom.leftFilterGrid, dom.inspFilterGrid].forEach((container) => {
      container.innerHTML = '';
      FILTER_PRESETS.forEach((p) => {
        const btn = document.createElement('button');
        btn.className = `preset-btn${activePreset === p.id ? ' active' : ''}`;
        btn.innerHTML = `<span class="preset-swatch" style="background:${p.swatch}"></span><span>${p.name}</span>`;
        btn.addEventListener('click', () => {
          const target = getColorTarget();
          if (!target) return showToast('Timeline (V1) ဗီဒီယို သို့မဟုတ် Adjustment Layer တစ်ခုကို အရင်ရွေးပါ');
          pushHistory();
          target.item.filter = target.item.filter || createDefaultFilter();
          target.item.filter.preset = p.id;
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

  function getSelectedVideoClip() { return state.selected?.type === 'video' ? state.videoClips.find((c) => c.id === state.selected.id) || null : null; }
  function getSelectedOverlayClip() { return state.selected?.type === 'overlay' ? state.overlayClips.find((c) => c.id === state.selected.id) || null : null; }
  function getSelectedTextClip() { return state.selected?.type === 'text' ? state.textClips.find((c) => c.id === state.selected.id) || null : null; }
  function getSelectedAudioClip() { return state.selected?.type === 'audio' ? state.audioClips.find((c) => c.id === state.selected.id) || null : null; }

  function switchInspectorTab(tabName) {
    $$('[data-inspector-tab]').forEach((b) => b.classList.toggle('active', b.dataset.inspectorTab === tabName));
    $$('[id^="inspector-tab-"]').forEach((s) => s.classList.toggle('active', s.id === `inspector-tab-${tabName}`));
  }

  function renderInspector() {
    const vc = getSelectedVideoClip();
    const colorTarget = getColorTarget();
    dom.inspVideoEmpty.hidden = Boolean(vc);
    dom.inspVideoControls.hidden = !vc;
    dom.inspColorEmpty.hidden = Boolean(colorTarget);
    dom.inspColorControls.hidden = !colorTarget;
    if (dom.colorTargetLabel) {
      dom.colorTargetLabel.textContent = colorTarget ? colorTarget.label : 'No Target';
    }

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

      // Keyframe Zoom & Pan
      const kb = vc.kenBurns || { enabled: false, startZoom: 1, endZoom: 1.35, startX: 50, startY: 50, endX: 50, endY: 50 };
      dom.inpKbOn.checked = Boolean(kb.enabled);
      dom.kbSliders.hidden = !kb.enabled;
      dom.inpKbSz.value = Math.round((kb.startZoom || 1) * 100); dom.valKbSz.textContent = `${(kb.startZoom || 1).toFixed(2)}x`;
      dom.inpKbEz.value = Math.round((kb.endZoom || 1.35) * 100); dom.valKbEz.textContent = `${(kb.endZoom || 1.35).toFixed(2)}x`;
      dom.inpKbEx.value = Math.round(kb.endX ?? 50); dom.valKbEx.textContent = `${Math.round(kb.endX ?? 50)}%`;
      dom.inpKbEy.value = Math.round(kb.endY ?? 50); dom.valKbEy.textContent = `${Math.round(kb.endY ?? 50)}%`;

      // Video FX toggles
      const fx = vc.fx || {};
      $$('#video-fx-toggles .chip').forEach((ch) => ch.classList.toggle('active', Boolean(fx[ch.dataset.fx])));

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
      dom.inpClipVfx.value = vc.voiceEffect || 'none';
      dom.inpClipEq.value = vc.audioEq || 'none';
    }

    if (colorTarget) {
      const f = colorTarget.item.filter || createDefaultFilter();
      const exp = Number(f.exposure || 0);
      dom.inpExposure.value = Math.round(exp * 100); dom.valExposure.textContent = exp.toFixed(2);
      dom.inpBrightness.value = f.brightness || 0; dom.valBrightness.textContent = String(f.brightness || 0);
      dom.inpContrast.value = f.contrast || 0; dom.valContrast.textContent = String(f.contrast || 0);
      dom.inpHighlights.value = f.highlights || 0; dom.valHighlights.textContent = String(f.highlights || 0);
      dom.inpShadows.value = f.shadows || 0; dom.valShadows.textContent = String(f.shadows || 0);
      dom.inpTemperature.value = f.temperature || 0; dom.valTemperature.textContent = String(f.temperature || 0);
      dom.inpTint.value = f.tint || 0; dom.valTint.textContent = String(f.tint || 0);
      dom.inpSaturation.value = f.saturation ?? 100; dom.valSaturation.textContent = `${f.saturation ?? 100}%`;
      dom.inpGamma.value = f.gamma ?? 1; dom.valGamma.textContent = Number(f.gamma ?? 1).toFixed(2);
      dom.lutFileName.textContent = f.lutName ? `LUT: ${f.lutName}` : 'None (Built-in Grading)';
      dom.btnClearLut.hidden = !f.lutName;
    }
    renderFilterAndTransitionGrids();

    // O1 Overlay Inspector
    const ov = getSelectedOverlayClip();
    dom.inspOvEmpty.hidden = Boolean(ov);
    dom.inspOvControls.hidden = !ov;
    if (ov) {
      dom.inspOvTypeBadge.textContent = ov.type === 'adjustment' ? 'ADJ LAYER' : ov.type.toUpperCase();
      dom.inspOvName.textContent = ov.name;
      dom.inpOvStart.value = ov.start.toFixed(2);
      dom.inpOvEnd.value = ov.end.toFixed(2);
      dom.inpOvX.value = Math.round(ov.x ?? 50); dom.valOvX.textContent = `${Math.round(ov.x ?? 50)}%`;
      dom.inpOvY.value = Math.round(ov.y ?? 50); dom.valOvY.textContent = `${Math.round(ov.y ?? 50)}%`;
      dom.ovSecPos.hidden = ov.type === 'adjustment' || (ov.type === 'chroma' && (ov.layout === 'split-lr' || ov.layout === 'split-tb'));

      dom.ovSecAdjustment.hidden = ov.type !== 'adjustment';
      dom.ovSecCallout.hidden = ov.type !== 'callout';
      dom.ovSecBlur.hidden = ov.type !== 'blur';
      dom.ovSecImage.hidden = ov.type !== 'image';
      dom.ovSecChroma.hidden = ov.type !== 'chroma';

      if (ov.type === 'adjustment') {
        const afx = ov.fx || {};
        $$('#adj-fx-toggles .chip').forEach((ch) => ch.classList.toggle('active', Boolean(afx[ch.dataset.adjFx])));
      } else if (ov.type === 'callout') {
        dom.inpOvShape.value = ov.shape || 'arrow';
        dom.inpOvCcolor.value = ov.color || '#e5a00d';
        dom.inpOvCsize.value = ov.size || 18; dom.valOvCsize.textContent = `${ov.size || 18}%`;
        dom.inpOvCrot.value = ov.rotation || 0; dom.valOvCrot.textContent = `${ov.rotation || 0}°`;
      } else if (ov.type === 'blur') {
        dom.inpOvBlurMode.value = ov.mode || 'blur';
        dom.inpOvBlurStr.value = ov.strength || 18; dom.valOvBlurStr.textContent = String(ov.strength || 18);
        dom.inpOvBw.value = ov.width || 26; dom.valOvBw.textContent = `${ov.width || 26}%`;
        dom.inpOvBh.value = ov.height || 18; dom.valOvBh.textContent = `${ov.height || 18}%`;
      } else if (ov.type === 'image') {
        dom.inpOvScale.value = ov.scale || 20; dom.valOvScale.textContent = `${ov.scale || 20}%`;
        const opPct = Math.round((ov.opacity ?? 0.92) * 100);
        dom.inpOvOpacity.value = opPct; dom.valOvOpacity.textContent = `${opPct}%`;
      } else if (ov.type === 'chroma') {
        dom.inpOvLayout.value = ov.layout || 'pip';
        dom.inpOvChromaOn.checked = ov.chromaEnabled !== false;
        dom.inpOvCscale.value = ov.scale || 48; dom.valOvCscale.textContent = `${ov.scale || 48}%`;
        dom.inpOvKeycolor.value = ov.keyColor || '#00ff00';
        dom.inpOvSim.value = Math.round((ov.similarity ?? 0.28) * 100); dom.valOvSim.textContent = Number(ov.similarity ?? 0.28).toFixed(2);
        dom.inpOvBlend.value = Math.round((ov.blend ?? 0.12) * 100); dom.valOvBlend.textContent = Number(ov.blend ?? 0.12).toFixed(2);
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

    // Pro Audio Mixer Inspector (A1 / A2)
    const ac = getSelectedAudioClip();
    dom.inspAudioEmpty.hidden = Boolean(ac);
    dom.inspAudioControls.hidden = !ac;
    if (ac) {
      dom.inpAudioTrack.value = String(ac.track || 1);
      dom.inspAudioName.textContent = ac.name;
      dom.inpAudioStart.value = (ac.startTime || 0).toFixed(2);
      dom.inpAudioIn.value = (ac.inPoint || 0).toFixed(2);
      dom.inpAudioOut.value = (ac.outPoint || ac.duration).toFixed(2);
      const volPct = Math.round((ac.volume ?? 0.8) * 100);
      dom.inpAudioVol.value = volPct;
      dom.valAudioVol.textContent = ac.mute ? 'Muted' : `${volPct}%`;
      dom.btnAudioMute.textContent = ac.mute ? '🔇' : '🔊';
      dom.btnAudioMute.classList.toggle('active-toggle', Boolean(ac.mute));
      const pan = Math.round(ac.pan || 0);
      dom.inpAudioPan.value = pan;
      dom.valAudioPan.textContent = pan === 0 ? 'C' : pan < 0 ? `L${Math.abs(pan)}` : `R${pan}`;
      const eq3 = ac.eq3 || { bass: 0, mid: 0, treble: 0 };
      dom.inpEqBass.value = eq3.bass || 0; dom.valEqBass.textContent = `${eq3.bass > 0 ? '+' : ''}${eq3.bass || 0}dB`;
      dom.inpEqMid.value = eq3.mid || 0; dom.valEqMid.textContent = `${eq3.mid > 0 ? '+' : ''}${eq3.mid || 0}dB`;
      dom.inpEqTreble.value = eq3.treble || 0; dom.valEqTreble.textContent = `${eq3.treble > 0 ? '+' : ''}${eq3.treble || 0}dB`;
      dom.inpAudioDuck.checked = Boolean(ac.autoDuck);
      dom.inpAudioNr.value = ac.noiseReduction || 'none';
      dom.inpAudioVfx.value = ac.voiceEffect || 'none';
      dom.inpAudioEq.value = ac.audioEq || 'none';
      dom.inpAudioFadeIn.value = ac.fadeIn ?? 0.5;
      dom.inpAudioFadeOut.value = ac.fadeOut ?? 0.8;
    }
  }

  // --- 5-Track Timeline Rendering ---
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
      rc.beginPath(); rc.moveTo(x, isMajor ? 6 : 16); rc.lineTo(x, 24); rc.stroke();
      if (isMajor) rc.fillText(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`, x + 4, 3);
    }
  }

  function renderAudioTrackLane(laneEl, trackNum) {
    const pps = state.zoom;
    laneEl.innerHTML = '';
    state.audioClips.filter((a) => (a.track || 1) === trackNum).forEach((ac) => {
      const media = getMediaById(ac.mediaId);
      const dur = Math.max(0.15, ac.outPoint - ac.inPoint);
      const el = document.createElement('div');
      el.className = `tl-clip tl-clip-audio${state.selected?.type === 'audio' && state.selected.id === ac.id ? ' selected' : ''}`;
      el.style.left = `${(ac.startTime || 0) * pps}px`;
      el.style.width = `${Math.max(24, dur * pps)}px`;

      const peaks = (media && media.waveform && media.waveform.length) ? media.waveform : [0.3, 0.7, 0.5, 0.8, 0.4];
      const waveHtml = peaks.map((p) => `<span style="height:${Math.max(12, Math.round(p * 100))}%"></span>`).join('');
      const tags = [`${dur.toFixed(1)}s`, ac.mute ? '🔇' : `${Math.round((ac.volume ?? 0.8) * 100)}%`];
      if (ac.autoDuck) tags.push('DUCK');
      if (ac.voiceEffect && ac.voiceEffect !== 'none') tags.push(ac.voiceEffect);

      el.innerHTML = `
        <div class="waveform-bars">${waveHtml}</div>
        <div class="tl-clip-title">♫ ${escapeHtml(ac.name)}</div>
        <div class="tl-clip-meta">${tags.join(' • ')}</div>
        <div class="trim-handle left"></div>
        <div class="trim-handle right"></div>
      `;

      el.addEventListener('pointerdown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        state.selected = { type: 'audio', id: ac.id };
        switchInspectorTab('audio');
        renderTimeline(); renderInspector();
        startHorizontalMoveDrag(e, (dtSec, orig) => {
          ac.startTime = Number(snapTime(orig.startTime + dtSec, ac.id).toFixed(2));
        }, { startTime: ac.startTime || 0 });
      });

      attachTrimDrag(el.querySelector('.trim-handle.left'), (dtSec) => {
        const nextIn = Math.max(0, Math.min(ac.outPoint - 0.15, ac.inPoint + dtSec));
        ac.startTime = Number(Math.max(0, (ac.startTime || 0) + (nextIn - ac.inPoint)).toFixed(2));
        ac.inPoint = Number(nextIn.toFixed(2));
      });
      attachTrimDrag(el.querySelector('.trim-handle.right'), (dtSec) => {
        ac.outPoint = Number(Math.max(ac.inPoint + 0.15, Math.min(ac.duration, ac.outPoint + dtSec)).toFixed(2));
      });
      laneEl.appendChild(el);
    });
  }

  function renderTrackHeaderStates() {
    const laneMap = {
      text: dom.trackText,
      overlay: dom.trackOverlay,
      video: dom.trackVideo,
      audio1: dom.trackAudio1,
      audio2: dom.trackAudio2
    };
    Object.entries(state.tracks).forEach(([tid, cfg]) => {
      const lane = laneMap[tid];
      if (lane) {
        lane.classList.toggle('track-locked', Boolean(cfg.locked));
        const muted = tid === 'audio1' ? isAudioTrackEffectiveMuted(1) : tid === 'audio2' ? isAudioTrackEffectiveMuted(2) : cfg.visible === false;
        lane.classList.toggle('track-muted', Boolean(muted));
      }
      $$(`.trk-btn[data-trk="${tid}"]`).forEach((btn) => {
        const act = btn.dataset.trkAct;
        if (act === 'lock') {
          btn.textContent = cfg.locked ? '🔒' : '🔓';
          btn.classList.toggle('active-lock', Boolean(cfg.locked));
        } else if (act === 'vis') {
          btn.classList.toggle('active-hidden', cfg.visible === false);
        } else if (act === 'mute') {
          btn.classList.toggle('active-mute', Boolean(cfg.mute));
        } else if (act === 'solo') {
          btn.classList.toggle('active-solo', Boolean(cfg.solo));
        }
      });
    });
  }

  function renderWorkAreaAndMarkers() {
    const pps = state.zoom;
    const total = getTotalDuration();
    const hasIO = state.workIn !== null || state.workOut !== null;
    if (dom.btnTlClearIo) dom.btnTlClearIo.hidden = !hasIO;

    if (dom.workAreaBar) {
      if (hasIO) {
        const s = state.workIn ?? 0;
        const e = state.workOut ?? Math.max(s + 0.5, total);
        dom.workAreaBar.hidden = false;
        dom.workAreaBar.style.left = `${s * pps}px`;
        dom.workAreaBar.style.width = `${Math.max(8, (e - s) * pps)}px`;
        if (dom.workAreaReadout) {
          dom.workAreaReadout.hidden = false;
          dom.workAreaReadout.textContent = `[${formatTime(s)}–${formatTime(e)}]`;
        }
      } else {
        dom.workAreaBar.hidden = true;
        if (dom.workAreaReadout) dom.workAreaReadout.hidden = true;
      }
    }

    if (dom.rulerMarkers) {
      dom.rulerMarkers.innerHTML = '';
      state.markers.forEach((mk) => {
        const pin = document.createElement('div');
        pin.className = 'marker-pin';
        pin.style.left = `${mk.time * pps}px`;
        pin.title = `${mk.label} @ ${formatTime(mk.time)} (Click to jump, Right-click to delete)`;
        pin.addEventListener('click', (ev) => { ev.stopPropagation(); seekTo(mk.time); });
        pin.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          pushHistory();
          state.markers = state.markers.filter((m) => m.id !== mk.id);
          renderTimeline();
        });
        dom.rulerMarkers.appendChild(pin);
      });
    }
  }

  function renderTimeline() {
    const pps = state.zoom;
    const totalDur = Math.max(20, getTotalDuration() + 8);
    const widthPx = Math.max(dom.timelineScroll.clientWidth, Math.ceil(totalDur * pps));
    dom.timelineCanvas.style.width = `${widthPx}px`;
    renderRuler(widthPx);
    renderWorkAreaAndMarkers();
    renderTrackHeaderStates();

    // V1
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
      if (clip.kenBurns?.enabled) tags.push('KF');
      if (clip.filter?.lutName) tags.push('LUT');
      if (clip.isFreezeFrame) tags.push('❄');
      if (clip.reverse) tags.push('REV');
      if (Math.abs((clip.speed || 1) - 1) > 0.01) tags.push(`${clip.speed}x`);
      if (clip.mute && !clip.isFreezeFrame) tags.push('🔇');
      meta.textContent = tags.join(' • ');
      el.appendChild(meta);

      const hLeft = document.createElement('div'); hLeft.className = 'trim-handle left';
      const hRight = document.createElement('div'); hRight.className = 'trim-handle right';
      el.appendChild(hLeft); el.appendChild(hRight);

      el.addEventListener('pointerdown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        if (state.toolMode === 'razor') {
          e.stopPropagation();
          const rect = dom.trackVideo.getBoundingClientRect();
          const clickSec = Math.max(0, (e.clientX - rect.left) / state.zoom);
          seekTo(clickSec);
          splitVideoAtTime(clickSec);
          return;
        }
        state.selected = { type: 'video', id: clip.id };
        switchInspectorTab('video');
        renderTimeline(); renderInspector();

        if (!isTrackLocked('video') && state.videoClips.length > 1) {
          const startX = e.clientX;
          let moved = false;
          const onMove = (ev) => { if (!moved && Math.abs(ev.clientX - startX) > 14) { moved = true; el.classList.add('dragging-reorder'); } };
          const onUp = (ev) => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            el.classList.remove('dragging-reorder');
            if (!moved) return;
            const rect = dom.trackVideo.getBoundingClientRect();
            const dropSec = Math.max(0, (ev.clientX - rect.left) / state.zoom);
            const curLayout = getVideoTimelineLayout();
            let targetIdx = curLayout.length - 1;
            for (let k = 0; k < curLayout.length; k++) {
              if (dropSec < (curLayout[k].start + curLayout[k].end) / 2) { targetIdx = k; break; }
            }
            if (targetIdx !== index) {
              pushHistory();
              const [picked] = state.videoClips.splice(index, 1);
              state.videoClips.splice(targetIdx, 0, picked);
              renderAll();
            }
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onUp);
        }
      });

      attachTrimDrag(hLeft, (dtSec) => {
        if (isTrackLocked('video') || clip.isFreezeFrame) return;
        clip.inPoint = Number(Math.max(0, Math.min(clip.outPoint - 0.15, clip.inPoint + dtSec * (clip.speed || 1))).toFixed(3));
      });
      attachTrimDrag(hRight, (dtSec) => {
        if (isTrackLocked('video')) return;
        if (clip.isFreezeFrame) { clip.freezeDuration = Number(Math.max(0.3, Math.min(30, clip.freezeDuration + dtSec)).toFixed(2)); return; }
        clip.outPoint = Number(Math.max(clip.inPoint + 0.15, Math.min(clip.duration, clip.outPoint + dtSec * (clip.speed || 1))).toFixed(3));
      });

      dom.trackVideo.appendChild(el);
      if (index < vLayout.length - 1 && clip.transition && clip.transition.type && clip.transition.type !== 'none') {
        const badge = document.createElement('div');
        badge.className = 'tl-trans-badge';
        badge.style.left = `${(end - (vLayout[index + 1].overlapIn || 0) / 2) * pps}px`;
        badge.textContent = `⇄ ${Number(clip.transition.duration || 0.5).toFixed(1)}s`;
        dom.trackVideo.appendChild(badge);
      }
    });

    // O1 (Adjustment Layer, Blur, Callout, Image, Chroma)
    dom.trackOverlay.innerHTML = '';
    state.overlayClips.forEach((ov) => {
      const dur = Math.max(0.2, ov.end - ov.start);
      const el = document.createElement('div');
      const adjClass = ov.type === 'adjustment' ? ' clip-overlay clip-adjustment' : '';
      el.className = `tl-clip tl-clip-overlay${adjClass}${state.selected?.type === 'overlay' && state.selected.id === ov.id ? ' selected' : ''}`;
      el.style.left = `${ov.start * pps}px`;
      el.style.width = `${Math.max(26, dur * pps)}px`;
      const icon = ov.type === 'adjustment' ? '🎨' : ov.type === 'callout' ? '➔' : ov.type === 'blur' ? '◫' : ov.type === 'image' ? '🖼' : (ov.layout?.startsWith('split') ? '◧' : '🟩');
      const lutTag = ov.type === 'adjustment' && ov.filter?.lutName ? ' • LUT' : '';
      el.innerHTML = `<div class="tl-clip-title">${icon} ${escapeHtml(ov.name)}</div><div class="tl-clip-meta">${dur.toFixed(1)}s${lutTag}</div><div class="trim-handle left"></div><div class="trim-handle right"></div>`;

      el.addEventListener('pointerdown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        state.selected = { type: 'overlay', id: ov.id };
        switchInspectorTab(ov.type === 'adjustment' ? 'color' : 'overlay');
        renderTimeline(); renderInspector();
        if (!isTrackLocked('overlay')) {
          startHorizontalMoveDrag(e, (dtSec, orig) => {
            const snapped = snapTime(orig.start + dtSec, ov.id);
            ov.start = Number(snapped.toFixed(2));
            ov.end = Number((snapped + (orig.end - orig.start)).toFixed(2));
          }, { start: ov.start, end: ov.end });
        }
      });
      attachTrimDrag(el.querySelector('.trim-handle.left'), (dtSec) => { if (!isTrackLocked('overlay')) ov.start = Number(Math.max(0, Math.min(ov.end - 0.2, ov.start + dtSec)).toFixed(2)); });
      attachTrimDrag(el.querySelector('.trim-handle.right'), (dtSec) => { if (!isTrackLocked('overlay')) ov.end = Number(Math.max(ov.start + 0.2, ov.end + dtSec).toFixed(2)); });
      dom.trackOverlay.appendChild(el);
    });

    // T1
    dom.trackText.innerHTML = '';
    state.textClips.forEach((tc) => {
      const dur = Math.max(0.2, tc.end - tc.start);
      const el = document.createElement('div');
      el.className = `tl-clip tl-clip-text${state.selected?.type === 'text' && state.selected.id === tc.id ? ' selected' : ''}`;
      el.style.left = `${tc.start * pps}px`;
      el.style.width = `${Math.max(26, dur * pps)}px`;
      el.innerHTML = `<div class="tl-clip-title">T: ${escapeHtml(tc.text)}</div><div class="tl-clip-meta">${dur.toFixed(1)}s</div><div class="trim-handle left"></div><div class="trim-handle right"></div>`;
      el.addEventListener('pointerdown', (e) => {
        if (e.target.classList.contains('trim-handle')) return;
        state.selected = { type: 'text', id: tc.id };
        switchInspectorTab('text');
        renderTimeline(); renderInspector();
        if (!isTrackLocked('text')) {
          startHorizontalMoveDrag(e, (dtSec, orig) => {
            const snapped = snapTime(orig.start + dtSec, tc.id);
            tc.start = Number(snapped.toFixed(2));
            tc.end = Number((snapped + (orig.end - orig.start)).toFixed(2));
          }, { start: tc.start, end: tc.end });
        }
      });
      attachTrimDrag(el.querySelector('.trim-handle.left'), (dtSec) => { if (!isTrackLocked('text')) tc.start = Number(Math.max(0, Math.min(tc.end - 0.2, tc.start + dtSec)).toFixed(2)); });
      attachTrimDrag(el.querySelector('.trim-handle.right'), (dtSec) => { if (!isTrackLocked('text')) tc.end = Number(Math.max(tc.start + 0.2, tc.end + dtSec).toFixed(2)); });
      dom.trackText.appendChild(el);
    });

    // A1 & A2
    renderAudioTrackLane(dom.trackAudio1, 1);
    renderAudioTrackLane(dom.trackAudio2, 2);
    updatePlayheadUI();
  }

  function startHorizontalMoveDrag(startEvt, onDelta, origSnapshot) {
    const startX = startEvt.clientX;
    let pushed = false;
    const onMove = (e) => {
      const dx = e.clientX - startX;
      if (!pushed && Math.abs(dx) > 3) { pushHistory(); pushed = true; }
      if (!pushed) return;
      onDelta(dx / state.zoom, origSnapshot);
      renderTimeline(); renderInspector(); renderPreviewFrame();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (pushed) scheduleAutoSave();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function attachTrimDrag(handleEl, onDeltaStep) {
    handleEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      pushHistory();
      let prevX = e.clientX;
      const onMove = (ev) => {
        const dx = ev.clientX - prevX; prevX = ev.clientX;
        onDeltaStep(dx / state.zoom);
        renderTimeline(); renderInspector(); renderPreviewFrame();
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        scheduleAutoSave();
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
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

  // --- Drag Text & Overlays Directly on Preview Canvas (Touch + Mouse) ---
  function setupCanvasDragging() {
    let dragging = null;
    function getCanvasCoords(e) {
      const rect = dom.previewCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * dom.previewCanvas.width,
        y: ((e.clientY - rect.top) / rect.height) * dom.previewCanvas.height
      };
    }
    dom.previewCanvas.addEventListener('pointerdown', (e) => {
      const pt = getCanvasCoords(e);
      for (let i = activeHitboxes.length - 1; i >= 0; i--) {
        const h = activeHitboxes[i];
        if (pt.x >= h.box.x && pt.x <= h.box.x + h.box.w && pt.y >= h.box.y && pt.y <= h.box.y + h.box.h) {
          dragging = { type: h.type, id: h.id };
          state.selected = { type: h.type, id: h.id };
          switchInspectorTab(h.type === 'text' ? 'text' : 'overlay');
          pushHistory();
          renderTimeline(); renderInspector(); renderPreviewFrame();
          break;
        }
      }
    });
    window.addEventListener('pointermove', (e) => {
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
      renderInspector(); renderPreviewFrame();
    });
    const endDrag = () => { if (dragging) scheduleAutoSave(); dragging = null; };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  // --- Pre-render Callouts + Text Overlays to Transparent PNG for FFmpeg ---
  function renderCalloutToPngBase64(ov, outW, outH) {
    const c = document.createElement('canvas');
    c.width = outW; c.height = outH;
    drawCalloutOnContext(c.getContext('2d'), ov, outW, outH);
    return c.toDataURL('image/png');
  }

  function renderTextOverlayToPngBase64(item, outW, outH, overrideText = null) {
    const c = document.createElement('canvas');
    c.width = outW; c.height = outH;
    drawTextItemOnContext(c.getContext('2d'), item, outW, outH, null, overrideText);
    return c.toDataURL('image/png');
  }

  function buildExportPngOverlays(outW, outH) {
    const out = [];
    // 1. Callouts / Stickers from O1
    if (state.tracks.overlay?.visible !== false) {
      for (const ov of state.overlayClips) {
        if (ov.type === 'callout' && ov.end > ov.start) {
          out.push({
            pngBase64: renderCalloutToPngBase64(ov, outW, outH),
            start: ov.start,
            end: ov.end,
            animation: 'pop',
            fadeIn: 0.15,
            fadeOut: 0.15
          });
        }
      }
    }
    // 2. Text / Subtitles from T1
    if (state.tracks.text?.visible !== false) {
      for (const t of state.textClips) {
        if (!t.text || !t.text.trim() || t.end <= t.start) continue;
        if (t.animation === 'typewriter') {
          const glyphs = splitGraphemes(t.text);
          const revealDur = Math.min(1.6, (t.end - t.start) * 0.65);
          const steps = Math.min(glyphs.length, 10);
          const stepDur = revealDur / Math.max(1, steps);
          for (let k = 1; k <= steps; k++) {
            const sliceLen = Math.ceil((glyphs.length * k) / steps);
            out.push({
              pngBase64: renderTextOverlayToPngBase64(t, outW, outH, glyphs.slice(0, sliceLen).join('')),
              start: Number((t.start + (k - 1) * stepDur).toFixed(3)),
              end: Number((k === steps ? t.end : t.start + k * stepDur).toFixed(3)),
              animation: 'none', fadeIn: 0, fadeOut: k === steps ? (t.fadeOut || 0) : 0
            });
          }
        } else {
          out.push({
            pngBase64: renderTextOverlayToPngBase64(t, outW, outH),
            start: t.start, end: t.end, animation: t.animation || 'none',
            fadeIn: t.fadeIn || 0, fadeOut: t.fadeOut || 0
          });
        }
      }
    }
    return out;
  }

  // --- Pro Export Workflow ---
  function openExportModal() {
    if (!state.videoClips.length) return showToast('Export လုပ်ရန် Timeline မှာ ဗီဒီယို အနည်းဆုံး ၁ ခု ထည့်ပါ');
    pausePlayback();
    dom.exportProgressBox.hidden = true;
    dom.exportDoneBox.hidden = true;
    dom.btnExportStart.disabled = false;

    const total = getTotalDuration();
    const hasWorkArea = state.workIn !== null || state.workOut !== null;
    if (dom.expRange) {
      dom.expRange.value = hasWorkArea ? 'workarea' : 'full';
    }
    const workTxt = hasWorkArea
      ? ` • Work Area [${formatTime(state.workIn ?? 0)}–${formatTime(state.workOut ?? total)}]`
      : '';
    const gpuTxt = state.gpuInfo?.label || 'CPU (libx264)';
    dom.exportSummary.innerHTML = `
      <div><strong>Project:</strong> ${escapeHtml(state.projectName)} (${state.aspect}, BG: ${state.bgMode === 'blur' ? '9:16 Blur' : 'Black'}${state.proxyMode ? ', Export uses Original 4K Source' : ''})</div>
      <div><strong>Tracks:</strong> ${state.videoClips.length} V1 • ${state.overlayClips.length} O1 FX/Adj • ${state.textClips.length} T1 Text • ${state.audioClips.length} A1/A2 Audio</div>
      <div><strong>Total Duration:</strong> ${formatTime(total)} (${total.toFixed(1)}s)${workTxt}</div>
      <div><strong>Encoder Detected:</strong> ${isDesktop ? escapeHtml(gpuTxt) : 'Browser MediaRecorder (WebM)'}</div>
    `;
    dom.exportModal.hidden = false;
  }

  async function startExportJob() {
    if (state.isExporting) return;
    const rawFormat = dom.expFormat.value;
    const format = rawFormat === 'mp4-hevc' ? 'mp4' : rawFormat;
    const codec = rawFormat === 'mp4-hevc' ? 'hevc' : 'h264';
    const [outW, outH] = dom.expRes.value.split('x').map(Number);
    const fps = Number(dom.expFps.value);
    const crf = Number(dom.expQuality.value);
    const bitrateMbps = Number(dom.expBitrate?.value || 0);
    const hwAccel = dom.expHwAccel.value;
    const useWorkArea = dom.expRange?.value === 'workarea' && (state.workIn !== null || state.workOut !== null);
    const totalDur = getTotalDuration();
    const rangeStart = useWorkArea ? (state.workIn ?? 0) : null;
    const rangeEnd = useWorkArea ? (state.workOut ?? totalDur) : null;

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
            filePath: media.filePath, // Always export original full-res source (even in Proxy mode)
            inPoint: c.inPoint, outPoint: c.outPoint, duration: c.duration, speed: c.speed,
            reverse: Boolean(c.reverse), isFreezeFrame: Boolean(c.isFreezeFrame),
            freezeFrameAt: c.freezeFrameAt, freezeDuration: c.freezeDuration,
            kenBurns: c.kenBurns, fx: c.fx, transition: c.transition,
            rotation: c.rotation, flipH: c.flipH, flipV: c.flipV, crop: c.crop, filter: c.filter,
            volume: c.volume, mute: c.mute, pan: c.pan || 0, eq3: c.eq3 || null,
            noiseReduction: c.noiseReduction || 'none',
            voiceEffect: c.voiceEffect || 'none', audioEq: c.audioEq || 'none', hasAudio: media.hasAudio
          };
        });

        const visualOverlaySpecs = state.tracks.overlay?.visible === false
          ? []
          : state.overlayClips
              .filter((ov) => ov.type !== 'callout')
              .map((ov) => {
                const media = ov.mediaId ? getMediaById(ov.mediaId) : null;
                return { ...ov, filePath: media ? media.filePath : null, hasAudio: media ? media.hasAudio : false };
              });

        const audioSpecs = state.audioClips.map((a) => {
          const media = getMediaById(a.mediaId);
          const trkMuted = isAudioTrackEffectiveMuted(a.track || 1);
          return {
            filePath: media.filePath, startTime: a.startTime, inPoint: a.inPoint, outPoint: a.outPoint,
            duration: a.duration, volume: a.volume, mute: Boolean(a.mute || trkMuted), autoDuck: Boolean(a.autoDuck),
            pan: a.pan || 0, eq3: a.eq3 || null,
            noiseReduction: a.noiseReduction || 'none', voiceEffect: a.voiceEffect || 'none',
            audioEq: a.audioEq || 'none', fadeIn: a.fadeIn, fadeOut: a.fadeOut
          };
        });

        const overlays = buildExportPngOverlays(outW, outH);
        const unsub = api.onExportProgress((prog) => {
          dom.exportStatusText.textContent = `Rendering ${format.toUpperCase()} (${prog.encoder || 'libx264'})...`;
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
            output: {
              filePath: savePath, width: outW, height: outH, fps, format, codec, crf,
              bitrateMbps, rangeStart, rangeEnd, bgMode: state.bgMode, hwAccel
            }
          });
          state.lastExportPath = result.outputPath;
          dom.exportPctText.textContent = '100%';
          dom.exportProgressBar.style.width = '100%';
          dom.exportDoneMsg.textContent = `ပြီးဆုံးပါပြီ / Exported (${result.encoder || 'libx264'}): ${result.outputPath.split(/[\\/]/).pop()}`;
          dom.exportDoneBox.hidden = false;
          showToast('ဖိုင် ထုတ်ယူပြီးပါပြီ / Pro Export completed!');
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

  // Shared Web Audio Mixer for Android Mobile & Browser Export (mixes V1 + O1 + A1 + A2!)
  let mobileAudioCtx = null;
  let mobileAudioDest = null;
  const hookedAudioElements = new WeakMap();

  function ensureMobileAudioMixer() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!mobileAudioCtx) {
      mobileAudioCtx = new AudioCtx();
      mobileAudioDest = mobileAudioCtx.createMediaStreamDestination();
    }
    if (mobileAudioCtx.state === 'suspended') {
      mobileAudioCtx.resume().catch(() => {});
    }
    const hookEl = (el) => {
      if (!el || hookedAudioElements.has(el)) return;
      try {
        const src = mobileAudioCtx.createMediaElementSource(el);
        src.connect(mobileAudioDest);
        src.connect(mobileAudioCtx.destination);
        hookedAudioElements.set(el, src);
      } catch (_) {}
    };
    for (const v of videoPool.values()) hookEl(v);
    for (const v of chromaVideoPool.values()) hookEl(v);
    for (const a of audioPool.values()) hookEl(a);
    return mobileAudioDest.stream;
  }

  function pickBestMobileMimeType() {
    const candidates = [
      { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
      { mime: 'video/mp4', ext: 'mp4' },
      { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' }
    ];
    for (const c of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) return c;
    }
    return { mime: 'video/webm', ext: 'webm' };
  }

  async function runBrowserFallbackExport(fps) {
    state.isExporting = true;
    dom.btnExportStart.disabled = true;
    dom.exportDoneBox.hidden = false;
    dom.exportDoneBox.hidden = true;
    dom.exportProgressBox.hidden = false;
    const picked = pickBestMobileMimeType();
    dom.exportStatusText.textContent = isMobileApp
      ? `Exporting Android ${picked.ext.toUpperCase()} (Video + Audio)...`
      : `Recording ${picked.ext.toUpperCase()} (Video + Audio)...`;

    try {
      const videoStream = dom.previewCanvas.captureStream(fps);
      const audioStream = ensureMobileAudioMixer();
      const tracks = [...videoStream.getVideoTracks()];
      if (audioStream) tracks.push(...audioStream.getAudioTracks());
      const combinedStream = new MediaStream(tracks);

      const recorder = new MediaRecorder(combinedStream, {
        mimeType: picked.mime,
        videoBitsPerSecond: 4500000
      });
      const chunks = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

      const fileName = `${state.projectName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'MYM_Cut'}_${Date.now().toString().slice(-4)}.${picked.ext}`;
      const donePromise = new Promise((resolve, reject) => {
        recorder.onstop = async () => {
          try {
            const blob = new Blob(chunks, { type: picked.mime });
            if (isMobileApp) {
              dom.exportStatusText.textContent = 'Saving to phone storage...';
              const b64 = await blobToBase64(blob);
              await saveMobileFile(b64, fileName);
            } else {
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url; a.download = fileName; a.click();
              URL.revokeObjectURL(url);
            }
            resolve();
          } catch (err) {
            reject(err);
          }
        };
      });

      const total = getTotalDuration();
      seekTo(0);
      recorder.start(250);
      startPlayback();

      const poll = setInterval(() => {
        const pct = Math.min(99, Math.round((state.playhead / Math.max(0.1, total)) * 100));
        dom.exportPctText.textContent = `${pct}%`;
        dom.exportProgressBar.style.width = `${pct}%`;
        if (!state.playing) {
          clearInterval(poll);
          if (recorder.state !== 'inactive') recorder.stop();
        }
      }, 150);

      await donePromise;
      dom.exportPctText.textContent = '100%';
      dom.exportProgressBar.style.width = '100%';
      dom.exportDoneMsg.textContent = isMobileApp
        ? `ဖုန်းထဲ သိမ်းပြီးပါပြီ (Documents/MYM_Cut_Studio/${fileName})`
        : `${picked.ext.toUpperCase()} Download Complete!`;
      dom.exportDoneBox.hidden = false;
      dom.btnRevealExport.hidden = !isDesktop;
      showToast('ဗီဒီယို ထုတ်ယူပြီးပါပြီ / Export complete!');
    } catch (err) {
      showToast(`Export Error: ${err.message}`, 5000);
      dom.exportStatusText.textContent = err.message;
    } finally {
      state.isExporting = false;
      dom.btnExportStart.disabled = false;
    }
  }

  // --- Save / Open Project & SRT ---
  async function saveProject() {
    const payload = {
      version: 12, projectName: state.projectName, aspect: state.aspect, bgMode: state.bgMode,
      mediaLibrary: state.mediaLibrary, videoClips: state.videoClips, overlayClips: state.overlayClips,
      audioClips: state.audioClips, textClips: state.textClips
    };
    if (isDesktop) {
      const saved = await api.saveProjectDialog(payload);
      if (saved) showToast('သိမ်းပြီးပါပြီ / Project saved');
    } else {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `${state.projectName.replace(/\s+/g, '_')}.mymcut`; a.click();
      URL.revokeObjectURL(url);
    }
  }

  async function openProject() {
    if (!isDesktop) return showToast('Open Project works in Desktop mode (Electron)');
    const res = await api.openProjectDialog();
    if (!res || !res.data) return;
    const d = res.data;
    state.projectName = d.projectName || 'Loaded Project'; dom.projectName.value = state.projectName;
    state.aspect = d.aspect || '16:9'; dom.aspectSelect.value = state.aspect;
    state.bgMode = d.bgMode || 'black'; updateBgModeBtn();
    state.mediaLibrary = d.mediaLibrary || []; state.videoClips = d.videoClips || [];
    state.overlayClips = d.overlayClips || []; state.audioClips = d.audioClips || []; state.textClips = d.textClips || [];
    state.selected = null; state.playhead = 0;
    applyCanvasDimensions(); syncMediaPools(); renderAll();
    showToast('ပရောဂျက် ဖွင့်ပြီးပါပြီ / Project loaded');
  }

  async function importSrtFile() {
    if (isDesktop) { const res = await api.openSrtDialog(); if (res?.content) loadSrtContent(res.content); }
    else dom.browserSrtInput.click();
  }

  function loadSrtContent(content) {
    const items = parseSrt(content);
    if (!items.length) return showToast('SRT ဖိုင်ထဲမှာ စာတန်းမတွေ့ပါ');
    pushHistory();
    items.forEach((it) => {
      state.textClips.push({
        id: uid('tclip'), start: it.start, end: it.end, text: it.text,
        fontFamily: 'Noto Sans Myanmar', animation: 'none', fontSize: 38,
        color: '#ffffff', strokeColor: '#000000', bgColor: '#000000', bgEnabled: true, bold: true, shadow: true,
        x: 50, y: 86, fadeIn: 0, fadeOut: 0
      });
    });
    renderAll();
    showToast(`SRT စာတန်း ${items.length} ခု ထည့်ပြီးပါပြီ`);
  }

  async function exportSrtFile() {
    if (!state.textClips.length) return showToast('သိမ်းစရာ စာသားမရှိသေးပါ');
    const srt = serializeSrt(state.textClips);
    if (isDesktop) { const fp = await api.saveSrtDialog(srt); if (fp) showToast('SRT ဖိုင် သိမ်းပြီးပါပြီ'); }
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([srt], { type: 'text/plain;charset=utf-8' }));
      a.download = 'subtitles.srt'; a.click();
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
    $$('[data-inspector-tab]').forEach((btn) => btn.addEventListener('click', () => switchInspectorTab(btn.dataset.inspectorTab)));

    // Header
    dom.projectName.addEventListener('input', (e) => { state.projectName = e.target.value; scheduleAutoSave(); });
    dom.aspectSelect.addEventListener('change', (e) => { pushHistory(); state.aspect = e.target.value; applyCanvasDimensions(); });
    dom.btnBgMode.addEventListener('click', () => {
      pushHistory();
      state.bgMode = state.bgMode === 'blur' ? 'black' : 'blur';
      updateBgModeBtn();
      renderPreviewFrame();
      showToast(state.bgMode === 'blur' ? '9:16 Blur Background: ON' : 'Background: Black');
    });
    dom.btnProxyMode?.addEventListener('click', () => {
      state.proxyMode = !state.proxyMode;
      updateProxyModeBtn();
      syncMediaPools();
      showToast(state.proxyMode ? 'Proxy Mode: 720p (4K Smooth Playback)' : 'Proxy Mode: Off (Original Resolution)');
    });
    dom.langSelect.addEventListener('change', (e) => applyLanguage(e.target.value));
    dom.btnUndo.addEventListener('click', undo);
    dom.btnRedo.addEventListener('click', redo);
    dom.btnOpenProject.addEventListener('click', openProject);
    dom.btnSaveProject.addEventListener('click', saveProject);
    dom.btnExportOpen.addEventListener('click', openExportModal);
    dom.btnShortcuts.addEventListener('click', () => { dom.shortcutsModal.hidden = false; });
    dom.btnShortcutsClose.addEventListener('click', () => { dom.shortcutsModal.hidden = true; });

    // Import, Voice-Over & SFX
    dom.btnImportVideo.addEventListener('click', () => importMediaViaDialog('video'));
    dom.btnImportAudio.addEventListener('click', () => importMediaViaDialog('audio'));
    dom.btnImportImage.addEventListener('click', () => importMediaViaDialog('image', 'logo'));
    dom.btnVoiceover.addEventListener('click', toggleVoiceOverRecording);
    dom.browserFileInput.addEventListener('change', (e) => { ingestBrowserFiles(e.target.files); e.target.value = ''; });
    $$('#sfx-buttons .chip').forEach((ch) => ch.addEventListener('click', () => addBuiltInSfx(ch.dataset.sfx)));

    ['dragenter', 'dragover'].forEach((ev) => dom.dropzone.addEventListener(ev, (e) => { e.preventDefault(); dom.dropzone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach((ev) => dom.dropzone.addEventListener(ev, (e) => { e.preventDefault(); dom.dropzone.classList.remove('dragover'); }));
    dom.dropzone.addEventListener('drop', (e) => { if (e.dataTransfer?.files.length) ingestBrowserFiles(e.dataTransfer.files); });

    // Callouts, Adjustment Layer, Effects, Split Screen
    $$('#callout-buttons .chip').forEach((ch) => ch.addEventListener('click', () => addCalloutOverlay(ch.dataset.callout)));
    dom.btnAddAdjustment?.addEventListener('click', addAdjustmentLayer);
    dom.btnAddBlur.addEventListener('click', () => addBlurOverlay('blur'));
    dom.btnAddMosaic.addEventListener('click', () => addBlurOverlay('mosaic'));
    dom.btnAddLogoQuick.addEventListener('click', () => importMediaViaDialog('image', 'logo'));
    dom.btnAddGreenscreenQuick.addEventListener('click', () => importMediaViaDialog('video', 'greenscreen'));
    dom.btnAddSplitQuick.addEventListener('click', () => importMediaViaDialog('video', 'split'));
    dom.btnOvQuickAdj?.addEventListener('click', addAdjustmentLayer);
    dom.btnOvQuickArrow.addEventListener('click', () => addCalloutOverlay('arrow'));
    dom.btnOvQuickBlur.addEventListener('click', () => addBlurOverlay('blur'));

    // Text & SRT
    dom.btnAddTextTitle.addEventListener('click', () => addTextOverlay('title'));
    dom.btnAddTextSub.addEventListener('click', () => addTextOverlay('subtitle'));
    dom.btnAddTextLower.addEventListener('click', () => addTextOverlay('lower'));
    dom.btnQuickAddText.addEventListener('click', () => addTextOverlay('subtitle'));
    dom.btnImportSrt.addEventListener('click', importSrtFile);
    dom.btnExportSrt.addEventListener('click', exportSrtFile);
    dom.browserSrtInput.addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) loadSrtContent(await f.text()); e.target.value = ''; });

    // Monitor & Transport
    dom.btnSnapshot.addEventListener('click', saveThumbnailSnapshot);
    dom.btnSafeGrid.addEventListener('click', () => { dom.safeGuides.hidden = !dom.safeGuides.hidden; dom.btnSafeGrid.classList.toggle('active-toggle', !dom.safeGuides.hidden); });
    dom.btnMarkIn?.addEventListener('click', markInPoint);
    dom.btnMarkOut?.addEventListener('click', markOutPoint);
    dom.btnPlayPause.addEventListener('click', () => (state.playing ? pausePlayback() : startPlayback(1)));
    dom.btnJumpStart.addEventListener('click', () => seekTo(0));
    dom.btnJumpEnd.addEventListener('click', () => seekTo(getTotalDuration()));
    dom.btnPrevFrame.addEventListener('click', () => seekTo(state.playhead - 1 / 30));
    dom.btnNextFrame.addEventListener('click', () => seekTo(state.playhead + 1 / 30));
    dom.masterVolume.addEventListener('input', (e) => { state.masterVolume = Number(e.target.value) / 100; syncMediaElementsToPlayhead(false); });

    // Mobile Bottom Navigation Bar (CapCut Mobile Drawer Switcher)
    const appShell = $('#app');
    function setMobilePane(pane) {
      appShell.dataset.mobilePane = pane;
      $$('[data-mob-pane]').forEach((b) => b.classList.toggle('active', b.dataset.mobPane === pane));
      if (pane === 'media' || pane === 'effects') {
        $$('[data-left-tab]').forEach((b) => b.classList.toggle('active', b.dataset.leftTab === pane));
        $$('[id^="left-tab-"]').forEach((s) => s.classList.toggle('active', s.id === `left-tab-${pane}`));
      } else if (['video', 'color', 'overlay', 'text', 'audio'].includes(pane)) {
        switchInspectorTab(pane);
      } else if (pane === 'timeline') {
        requestAnimationFrame(() => renderTimeline());
      }
    }
    $$('[data-mob-pane]').forEach((btn) => {
      btn.addEventListener('click', () => setMobilePane(btn.dataset.mobPane));
    });
    appShell.dataset.mobilePane = 'timeline';

    // Ruler & Playhead Scrub (Touch + Mouse Pointer Events)
    const scrubFromClientX = (clientX) => {
      const rect = dom.timelineCanvas.getBoundingClientRect();
      seekTo(snapTime(Math.max(0, (clientX - rect.left) / state.zoom)));
    };
    const startScrub = (e) => {
      pausePlayback(); scrubFromClientX(e.clientX);
      const onMove = (ev) => scrubFromClientX(ev.clientX);
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    };
    dom.rulerCanvas.addEventListener('pointerdown', startScrub);
    dom.playhead.querySelector('.playhead-cap').addEventListener('pointerdown', startScrub);

    // Track Header Lock / Visibility / Mute / Solo Controls
    $$('.trk-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.trk;
        const act = btn.dataset.trkAct;
        const cfg = state.tracks[tid];
        if (!cfg) return;
        pushHistory();
        if (act === 'lock') cfg.locked = !cfg.locked;
        else if (act === 'vis') cfg.visible = cfg.visible === false;
        else if (act === 'mute') cfg.mute = !cfg.mute;
        else if (act === 'solo') cfg.solo = !cfg.solo;
        renderTimeline();
        renderPreviewFrame();
        syncMediaElementsToPlayhead(false);
      });
    });

    // Timeline Toolbar (Premiere Pro Tools)
    dom.btnToolSelect?.addEventListener('click', () => { setToolMode('select'); showToast('Selection Tool (V)'); });
    dom.btnToolRazor?.addEventListener('click', () => { setToolMode('razor'); showToast('Razor Cut Tool (C) — V1 ကလစ်ပေါ် နှိပ်ပြီး ဖြတ်နိုင်'); });
    dom.btnTlSplit.addEventListener('click', splitSelectedOrActiveVideo);
    dom.btnTlFreeze.addEventListener('click', insertFreezeFrameAtPlayhead);
    dom.btnTlAddText.addEventListener('click', () => addTextOverlay('subtitle'));
    dom.btnTlAddAdj?.addEventListener('click', addAdjustmentLayer);
    dom.btnTlAddCallout.addEventListener('click', () => addCalloutOverlay('arrow'));
    dom.btnTlAddBlur.addEventListener('click', () => addBlurOverlay('blur'));
    dom.btnTlMarker?.addEventListener('click', addTimelineMarker);
    dom.btnTlDup.addEventListener('click', duplicateSelected);
    dom.btnTlMoveLeft.addEventListener('click', () => moveSelectedVideoClip(-1));
    dom.btnTlMoveRight.addEventListener('click', () => moveSelectedVideoClip(1));
    dom.btnTlRippleDel?.addEventListener('click', rippleDeleteSelected);
    dom.btnTlDelete.addEventListener('click', deleteSelected);
    dom.btnTlClearIo?.addEventListener('click', clearWorkArea);
    dom.btnTlSnap.addEventListener('click', () => {
      state.snapEnabled = !state.snapEnabled;
      dom.btnTlSnap.classList.toggle('active-toggle', state.snapEnabled);
    });
    dom.timelineZoom.addEventListener('input', (e) => { state.zoom = Number(e.target.value); renderTimeline(); });
    dom.btnZoomOut.addEventListener('click', () => { state.zoom = Math.max(15, state.zoom - 15); dom.timelineZoom.value = state.zoom; renderTimeline(); });
    dom.btnZoomIn.addEventListener('click', () => { state.zoom = Math.min(180, state.zoom + 15); dom.timelineZoom.value = state.zoom; renderTimeline(); });
    dom.btnZoomFit.addEventListener('click', () => {
      const availW = Math.max(400, dom.timelineScroll.clientWidth - 40);
      state.zoom = Math.max(15, Math.min(180, Math.floor(availW / Math.max(5, getTotalDuration()))));
      dom.timelineZoom.value = state.zoom; renderTimeline();
    });

    // Video Inspector
    dom.inpTrimIn.addEventListener('change', (e) => { const c = getSelectedVideoClip(); if (!c || c.isFreezeFrame) return; pushHistory(); c.inPoint = Math.max(0, Math.min(c.outPoint - 0.1, Number(e.target.value) || 0)); renderAll(); });
    dom.inpTrimOut.addEventListener('change', (e) => {
      const c = getSelectedVideoClip(); if (!c) return; pushHistory();
      if (c.isFreezeFrame) c.freezeDuration = Math.max(0.3, Math.min(30, Number(e.target.value) || 3));
      else c.outPoint = Math.max(c.inPoint + 0.1, Math.min(c.duration, Number(e.target.value) || c.duration));
      renderAll();
    });
    dom.inpSpeed.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.speed = Number(e.target.value); dom.valSpeed.textContent = `${c.speed.toFixed(2)}x`; renderTimeline(); renderInspector(); });
    $$('#speed-presets .chip').forEach((ch) => ch.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c || c.isFreezeFrame) return; pushHistory(); c.speed = Number(ch.dataset.speed); renderAll(); }));
    dom.btnClipReverse.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c || c.isFreezeFrame) return; pushHistory(); c.reverse = !c.reverse; renderAll(); });
    dom.btnClipFreeze.addEventListener('click', insertFreezeFrameAtPlayhead);
    dom.btnClipDetach.addEventListener('click', detachSelectedVideoAudio);

    // Keyframe Zoom & Pan
    dom.inpKbOn.addEventListener('change', (e) => {
      const c = getSelectedVideoClip(); if (!c) return;
      pushHistory();
      c.kenBurns = c.kenBurns || { enabled: false, startZoom: 1, endZoom: 1.35, startX: 50, startY: 50, endX: 50, endY: 50 };
      c.kenBurns.enabled = e.target.checked;
      renderAll();
    });
    $$('#kb-presets .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const c = getSelectedVideoClip(); if (!c) return;
        pushHistory();
        const m = ch.dataset.kb;
        c.kenBurns = m === 'zoomin'
          ? { enabled: true, startZoom: 1.0, endZoom: 1.4, startX: 50, startY: 50, endX: 50, endY: 50 }
          : m === 'zoomout'
          ? { enabled: true, startZoom: 1.4, endZoom: 1.0, startX: 50, startY: 50, endX: 50, endY: 50 }
          : m === 'panr'
          ? { enabled: true, startZoom: 1.25, endZoom: 1.25, startX: 25, startY: 50, endX: 75, endY: 50 }
          : { enabled: true, startZoom: 1.25, endZoom: 1.25, startX: 75, startY: 50, endX: 25, endY: 50 };
        renderAll();
      });
    });
    dom.inpKbSz.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.kenBurns.startZoom = Number(e.target.value) / 100; dom.valKbSz.textContent = `${c.kenBurns.startZoom.toFixed(2)}x`; renderPreviewFrame(); });
    dom.inpKbEz.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.kenBurns.endZoom = Number(e.target.value) / 100; dom.valKbEz.textContent = `${c.kenBurns.endZoom.toFixed(2)}x`; renderPreviewFrame(); });
    dom.inpKbEx.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.kenBurns.endX = Number(e.target.value); dom.valKbEx.textContent = `${e.target.value}%`; renderPreviewFrame(); });
    dom.inpKbEy.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.kenBurns.endY = Number(e.target.value); dom.valKbEy.textContent = `${e.target.value}%`; renderPreviewFrame(); });

    // Video FX Toggles
    $$('#video-fx-toggles .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const c = getSelectedVideoClip(); if (!c) return;
        pushHistory();
        c.fx = c.fx || {};
        c.fx[ch.dataset.fx] = !c.fx[ch.dataset.fx];
        renderInspector(); renderPreviewFrame();
      });
    });

    dom.inpTransType.addEventListener('change', (e) => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.transition = { type: e.target.value, duration: Number(dom.inpTransDur.value) || 0.5 }; renderAll(); });
    dom.inpTransDur.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.transition = c.transition || { type: 'fade', duration: 0.5 }; c.transition.duration = Number(e.target.value); dom.valTransDur.textContent = `${c.transition.duration.toFixed(1)}s`; renderTimeline(); });
    dom.btnRotCcw.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.rotation = ((c.rotation || 0) + 270) % 360; renderInspector(); renderPreviewFrame(); });
    dom.btnRotCw.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.rotation = ((c.rotation || 0) + 90) % 360; renderInspector(); renderPreviewFrame(); });
    dom.btnFlipH.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.flipH = !c.flipH; renderInspector(); renderPreviewFrame(); });
    dom.btnFlipV.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.flipV = !c.flipV; renderInspector(); renderPreviewFrame(); });

    [['top', dom.inpCropTop, dom.valCropTop], ['bottom', dom.inpCropBottom, dom.valCropBottom],
     ['left', dom.inpCropLeft, dom.valCropLeft], ['right', dom.inpCropRight, dom.valCropRight]].forEach(([side, inp, valEl]) => {
      inp.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.crop = c.crop || { top: 0, bottom: 0, left: 0, right: 0 }; c.crop[side] = Number(e.target.value); valEl.textContent = `${c.crop[side]}%`; renderPreviewFrame(); });
    });
    dom.btnResetCrop.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.crop = { top: 0, bottom: 0, left: 0, right: 0 }; renderInspector(); renderPreviewFrame(); });
    dom.inpClipVol.addEventListener('input', (e) => { const c = getSelectedVideoClip(); if (!c) return; c.volume = Number(e.target.value) / 100; dom.valClipVol.textContent = c.mute ? 'Muted' : `${e.target.value}%`; syncMediaElementsToPlayhead(false); });
    dom.btnClipMute.addEventListener('click', () => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.mute = !c.mute; renderAll(); syncMediaElementsToPlayhead(false); });
    dom.inpClipNr.addEventListener('change', (e) => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.noiseReduction = e.target.value; });
    dom.inpClipVfx.addEventListener('change', (e) => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.voiceEffect = e.target.value; });
    dom.inpClipEq.addEventListener('change', (e) => { const c = getSelectedVideoClip(); if (!c) return; pushHistory(); c.audioEq = e.target.value; });

    // Lumetri Pro Color Inspector (works for BOTH V1 video clips and O1 Adjustment Layers!)
    const setColorProp = (prop, val) => {
      const target = getColorTarget();
      if (!target) return;
      target.item.filter = target.item.filter || createDefaultFilter();
      target.item.filter[prop] = val;
      renderPreviewFrame();
    };
    dom.inpExposure?.addEventListener('input', (e) => { const v = Number(e.target.value) / 100; dom.valExposure.textContent = v.toFixed(2); setColorProp('exposure', v); });
    dom.inpBrightness.addEventListener('input', (e) => { dom.valBrightness.textContent = e.target.value; setColorProp('brightness', Number(e.target.value)); });
    dom.inpContrast.addEventListener('input', (e) => { dom.valContrast.textContent = e.target.value; setColorProp('contrast', Number(e.target.value)); });
    dom.inpHighlights?.addEventListener('input', (e) => { dom.valHighlights.textContent = e.target.value; setColorProp('highlights', Number(e.target.value)); });
    dom.inpShadows?.addEventListener('input', (e) => { dom.valShadows.textContent = e.target.value; setColorProp('shadows', Number(e.target.value)); });
    dom.inpTemperature?.addEventListener('input', (e) => { dom.valTemperature.textContent = e.target.value; setColorProp('temperature', Number(e.target.value)); });
    dom.inpTint?.addEventListener('input', (e) => { dom.valTint.textContent = e.target.value; setColorProp('tint', Number(e.target.value)); });
    dom.inpSaturation.addEventListener('input', (e) => { dom.valSaturation.textContent = `${e.target.value}%`; setColorProp('saturation', Number(e.target.value)); });
    dom.inpGamma.addEventListener('input', (e) => { dom.valGamma.textContent = Number(e.target.value).toFixed(2); setColorProp('gamma', Number(e.target.value)); });
    dom.btnImportLut?.addEventListener('click', importLutFile);
    dom.browserLutInput?.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (f) applyLutContent(f.name, await f.text(), null);
      e.target.value = '';
    });
    dom.btnClearLut?.addEventListener('click', () => {
      const target = getColorTarget();
      if (!target) return;
      pushHistory();
      target.item.filter.lutPath = null;
      target.item.filter.lutKey = null;
      target.item.filter.lutName = null;
      renderAll();
      showToast('LUT ဖယ်ရှားပြီးပါပြီ');
    });
    dom.btnResetColor.addEventListener('click', () => { const target = getColorTarget(); if (!target) return; pushHistory(); target.item.filter = createDefaultFilter(); renderInspector(); renderPreviewFrame(); });
    dom.btnApplyColorAll.addEventListener('click', () => { const target = getColorTarget(); if (!target) return; pushHistory(); const cl = JSON.stringify(target.item.filter); state.videoClips.forEach((v) => { v.filter = JSON.parse(cl); }); renderAll(); showToast('ဗီဒီယိုအားလုံးသို့ သုံးပြီးပါပြီ'); });

    // Overlay Inspector (including Adjustment Layer)
    dom.btnAdjOpenColor?.addEventListener('click', () => switchInspectorTab('color'));
    $$('#adj-fx-toggles .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const o = getSelectedOverlayClip();
        if (!o || o.type !== 'adjustment') return;
        pushHistory();
        o.fx = o.fx || {};
        o.fx[ch.dataset.adjFx] = !o.fx[ch.dataset.adjFx];
        renderInspector(); renderPreviewFrame();
      });
    });
    dom.inpOvStart.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; pushHistory(); o.start = Math.max(0, Math.min(o.end - 0.2, Number(e.target.value) || 0)); renderAll(); });
    dom.inpOvEnd.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; pushHistory(); o.end = Math.max(o.start + 0.2, Number(e.target.value) || o.start + 1); renderAll(); });
    dom.inpOvX.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.x = Number(e.target.value); dom.valOvX.textContent = `${o.x}%`; renderPreviewFrame(); });
    dom.inpOvY.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.y = Number(e.target.value); dom.valOvY.textContent = `${o.y}%`; renderPreviewFrame(); });

    dom.inpOvShape.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; pushHistory(); o.shape = e.target.value; o.name = e.target.options[e.target.selectedIndex].text; renderAll(); });
    dom.inpOvCcolor.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.color = e.target.value; renderPreviewFrame(); });
    dom.inpOvCsize.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.size = Number(e.target.value); dom.valOvCsize.textContent = `${o.size}%`; renderPreviewFrame(); });
    dom.inpOvCrot.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.rotation = Number(e.target.value); dom.valOvCrot.textContent = `${o.rotation}°`; renderPreviewFrame(); });

    dom.inpOvBlurMode.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; pushHistory(); o.mode = e.target.value; o.name = o.mode === 'mosaic' ? 'Mosaic Box' : 'Blur Box'; renderAll(); });
    dom.inpOvBlurStr.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.strength = Number(e.target.value); dom.valOvBlurStr.textContent = String(o.strength); renderPreviewFrame(); });
    dom.inpOvBw.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.width = Number(e.target.value); dom.valOvBw.textContent = `${o.width}%`; renderPreviewFrame(); });
    dom.inpOvBh.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.height = Number(e.target.value); dom.valOvBh.textContent = `${o.height}%`; renderPreviewFrame(); });

    dom.inpOvScale.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.scale = Number(e.target.value); dom.valOvScale.textContent = `${o.scale}%`; renderPreviewFrame(); });
    dom.inpOvOpacity.addEventListener('input', (e) => { const o = getSelectedOverlayClip(); if (!o) return; o.opacity = Number(e.target.value) / 100; dom.valOvOpacity.textContent = `${e.target.value}%`; renderPreviewFrame(); });
    $$('#ov-corner-presets .chip').forEach((ch) => ch.addEventListener('click', () => {
      const o = getSelectedOverlayClip(); if (!o) return; pushHistory();
      const pos = { tl: [12, 14], tr: [88, 14], c: [50, 50], bl: [12, 86], br: [88, 86] }[ch.dataset.corner] || [50, 50];
      o.x = pos[0]; o.y = pos[1]; renderInspector(); renderPreviewFrame();
    }));

    dom.inpOvLayout.addEventListener('change', (e) => { const o = getSelectedOverlayClip(); if (!o) return; pushHistory(); o.layout = e.target.value; renderAll(); });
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
    $$('#text-pos-presets .chip').forEach((ch) => ch.addEventListener('click', () => {
      const t = getSelectedTextClip(); if (!t) return; pushHistory(); t.x = 50;
      t.y = ch.dataset.pos === 'top' ? 14 : ch.dataset.pos === 'center' ? 50 : 86; renderInspector(); renderPreviewFrame();
    }));
    dom.inpTextX.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.x = Number(e.target.value); dom.valTextX.textContent = `${t.x}%`; renderPreviewFrame(); });
    dom.inpTextY.addEventListener('input', (e) => { const t = getSelectedTextClip(); if (!t) return; t.y = Number(e.target.value); dom.valTextY.textContent = `${t.y}%`; renderPreviewFrame(); });
    dom.inpTextFadeIn.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; t.fadeIn = Math.max(0, Number(e.target.value) || 0); });
    dom.inpTextFadeOut.addEventListener('change', (e) => { const t = getSelectedTextClip(); if (!t) return; t.fadeOut = Math.max(0, Number(e.target.value) || 0); });

    // Pro Audio Mixer Inspector (A1 / A2: Pan + 3-Band EQ)
    dom.inpAudioTrack.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.track = Number(e.target.value); renderAll(); });
    dom.inpAudioStart.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.startTime = Math.max(0, Number(e.target.value) || 0); renderAll(); });
    dom.inpAudioIn.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.inPoint = Math.max(0, Math.min(a.outPoint - 0.15, Number(e.target.value) || 0)); renderAll(); });
    dom.inpAudioOut.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.outPoint = Math.max(a.inPoint + 0.15, Math.min(a.duration, Number(e.target.value) || a.duration)); renderAll(); });
    dom.inpAudioVol.addEventListener('input', (e) => { const a = getSelectedAudioClip(); if (!a) return; a.volume = Number(e.target.value) / 100; dom.valAudioVol.textContent = a.mute ? 'Muted' : `${e.target.value}%`; renderTimeline(); syncMediaElementsToPlayhead(false); });
    dom.btnAudioMute.addEventListener('click', () => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.mute = !a.mute; renderAll(); syncMediaElementsToPlayhead(false); });
    dom.inpAudioPan?.addEventListener('input', (e) => {
      const a = getSelectedAudioClip(); if (!a) return;
      a.pan = Number(e.target.value);
      dom.valAudioPan.textContent = a.pan === 0 ? 'C' : a.pan < 0 ? `L${Math.abs(a.pan)}` : `R${a.pan}`;
    });
    [['bass', dom.inpEqBass, dom.valEqBass], ['mid', dom.inpEqMid, dom.valEqMid], ['treble', dom.inpEqTreble, dom.valEqTreble]].forEach(([band, inp, valEl]) => {
      inp?.addEventListener('input', (e) => {
        const a = getSelectedAudioClip(); if (!a) return;
        a.eq3 = a.eq3 || { bass: 0, mid: 0, treble: 0 };
        a.eq3[band] = Number(e.target.value);
        valEl.textContent = `${a.eq3[band] > 0 ? '+' : ''}${a.eq3[band]}dB`;
      });
    });
    dom.btnResetEq3?.addEventListener('click', () => {
      const a = getSelectedAudioClip(); if (!a) return;
      pushHistory();
      a.eq3 = { bass: 0, mid: 0, treble: 0 };
      renderInspector();
    });
    dom.inpAudioDuck.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.autoDuck = e.target.checked; renderTimeline(); });
    dom.inpAudioNr.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.noiseReduction = e.target.value; });
    dom.inpAudioVfx.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.voiceEffect = e.target.value; renderTimeline(); });
    dom.inpAudioEq.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; pushHistory(); a.audioEq = e.target.value; });
    dom.inpAudioFadeIn.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; a.fadeIn = Math.max(0, Number(e.target.value) || 0); });
    dom.inpAudioFadeOut.addEventListener('change', (e) => { const a = getSelectedAudioClip(); if (!a) return; a.fadeOut = Math.max(0, Number(e.target.value) || 0); });

    // Pro Export Modal & One-Click Media Encoder Presets
    $$('#export-platform-presets .chip').forEach((ch) => {
      ch.addEventListener('click', () => {
        const p = ch.dataset.preset;
        if (p === 'youtube4k') { dom.expFormat.value = 'mp4-hevc'; dom.expRes.value = '3840x2160'; dom.expFps.value = '60'; dom.expQuality.value = '18'; if (dom.expBitrate) dom.expBitrate.value = '45'; }
        else if (p === 'youtube') { dom.expFormat.value = 'mp4'; dom.expRes.value = '1920x1080'; dom.expFps.value = '60'; dom.expQuality.value = '18'; if (dom.expBitrate) dom.expBitrate.value = '12'; }
        else if (p === 'tiktok') {
          dom.expFormat.value = 'mp4'; dom.expRes.value = '1080x1920'; dom.expFps.value = '30'; dom.expQuality.value = '23'; if (dom.expBitrate) dom.expBitrate.value = '0';
          state.bgMode = 'blur'; updateBgModeBtn();
        } else if (p === 'prores') { dom.expFormat.value = 'mov'; dom.expRes.value = '1920x1080'; dom.expFps.value = '30'; dom.expQuality.value = '18'; if (dom.expBitrate) dom.expBitrate.value = '0'; }
        else if (p === 'audio') { dom.expFormat.value = 'mp3'; if (dom.expBitrate) dom.expBitrate.value = '0'; }
        $$('#export-platform-presets .chip').forEach((b) => b.classList.toggle('active', b === ch));
        showToast(`Preset Applied: ${ch.textContent}`);
      });
    });

    const closeExport = async () => { if (state.isExporting && isDesktop) await api.cancelExport(); dom.exportModal.hidden = true; };
    dom.btnExportClose.addEventListener('click', closeExport);
    dom.btnExportCancel.addEventListener('click', closeExport);
    dom.btnExportStart.addEventListener('click', startExportJob);
    dom.btnRevealExport.addEventListener('click', () => { if (isDesktop && state.lastExportPath) api.revealFile(state.lastExportPath); });

    // Global Premiere Pro Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const k = e.key.toLowerCase();
      if (e.code === 'Space') { e.preventDefault(); state.playing ? pausePlayback() : startPlayback(1); }
      else if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicateSelected(); }
      else if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); saveProject(); }
      else if (e.altKey && k === 'x') { e.preventDefault(); clearWorkArea(); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'v') { e.preventDefault(); setToolMode('select'); showToast('Selection Tool (V)'); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'c') { e.preventDefault(); setToolMode('razor'); showToast('Razor Cut Tool (C)'); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && (k === 'j' || k === 'k' || k === 'l')) { e.preventDefault(); shuttleJKL(k); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'i') { e.preventDefault(); markInPoint(); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'o') { e.preventDefault(); markOutPoint(); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'm') { e.preventDefault(); addTimelineMarker(); }
      else if (k === 's' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); splitSelectedOrActiveVideo(); }
      else if (k === 'f' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); insertFreezeFrameAtPlayhead(); }
      else if (k === 't' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); addTextOverlay('subtitle'); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && e.shiftKey) { e.preventDefault(); rippleDeleteSelected(); }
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
    updateBgModeBtn();
    updateProxyModeBtn();
    setToolMode('select');
    applyCanvasDimensions();
    bindEvents();
    setupCanvasDragging();
    renderAll();
    checkAutoSaveOnBoot();

    if (isDesktop) {
      const status = await api.checkFfmpeg();
      if (status && status.available) {
        state.gpuInfo = status.gpu || state.gpuInfo;
        dom.ffmpegBadge.textContent = state.gpuInfo.available ? `GPU Ready (${state.gpuInfo.codec})` : 'FFmpeg Ready';
        dom.ffmpegBadge.classList.add('ok');
        dom.ffmpegBadge.title = `${status.version || ''}\nEncoder: ${state.gpuInfo.label}`;
      } else {
        dom.ffmpegBadge.textContent = 'FFmpeg Missing';
        dom.ffmpegBadge.classList.add('warn');
      }
    } else if (isMobileApp) {
      dom.ffmpegBadge.textContent = 'Android Mobile';
      dom.ffmpegBadge.classList.add('ok');
    } else {
      dom.ffmpegBadge.textContent = 'Browser Mode';
      dom.ffmpegBadge.classList.add('warn');
    }
  }

  init();
})();
