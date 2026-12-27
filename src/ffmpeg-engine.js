'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

/**
 * Resolve bundled ffmpeg-static / ffprobe-static binaries (handling Electron ASAR unpack)
 * with graceful fallback to system PATH binaries.
 */
function resolveBinary(pkgName, fallbackName) {
  try {
    const mod = require(pkgName);
    let binPath = typeof mod === 'string' ? mod : mod && mod.path;
    if (binPath) {
      if (binPath.includes('app.asar')) {
        binPath = binPath.replace('app.asar', 'app.asar.unpacked');
      }
      if (fs.existsSync(binPath)) {
        return binPath;
      }
    }
  } catch (_) {
    // Fall back to PATH
  }
  return fallbackName;
}

function getBinaryPaths() {
  return {
    ffmpeg: resolveBinary('ffmpeg-static', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'),
    ffprobe: resolveBinary('ffprobe-static', process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe')
  };
}

let cachedGpuInfo = null;

/**
 * Smoke-test whether a specific hardware H.264 encoder works on this machine.
 */
function testEncoderWorks(ffmpegBin, encoderName) {
  return new Promise((resolve) => {
    const proc = spawn(
      ffmpegBin,
      [
        '-hide_banner', '-loglevel', 'error',
        '-f', 'lavfi', '-i', 'color=c=black:s=256x144:d=0.1:r=25',
        '-pix_fmt', 'yuv420p',
        '-c:v', encoderName,
        '-f', 'null', '-'
      ],
      { windowsHide: true }
    );
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch (_) {}
      resolve(false);
    }, 3500);
    proc.on('error', () => { clearTimeout(timer); resolve(false); });
    proc.on('close', (code) => { clearTimeout(timer); resolve(code === 0); });
  });
}

/**
 * Detect available working GPU H.264 encoder (NVENC / QSV / AMF), defaulting to libx264 CPU.
 */
async function detectGpuEncoder() {
  if (cachedGpuInfo) return cachedGpuInfo;
  const { ffmpeg } = getBinaryPaths();
  const candidates = [
    { codec: 'h264_nvenc', label: 'NVIDIA NVENC (GPU)' },
    { codec: 'h264_qsv', label: 'Intel QuickSync (GPU)' },
    { codec: 'h264_amf', label: 'AMD AMF (GPU)' }
  ];

  // First read compiled encoders list
  const listed = await new Promise((resolve) => {
    const proc = spawn(ffmpeg, ['-hide_banner', '-encoders'], { windowsHide: true });
    let out = '';
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.on('error', () => resolve(''));
    proc.on('close', () => resolve(out));
  });

  for (const c of candidates) {
    if (listed.includes(c.codec)) {
      const ok = await testEncoderWorks(ffmpeg, c.codec);
      if (ok) {
        cachedGpuInfo = { available: true, codec: c.codec, label: c.label };
        return cachedGpuInfo;
      }
    }
  }
  cachedGpuInfo = { available: false, codec: 'libx264', label: 'CPU (libx264)' };
  return cachedGpuInfo;
}

/**
 * Check if ffmpeg and ffprobe are callable on this system.
 */
async function checkFfmpegAvailable() {
  const bins = getBinaryPaths();
  const base = await new Promise((resolve) => {
    const proc = spawn(bins.ffmpeg, ['-version'], { windowsHide: true });
    let out = '';
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.on('error', (err) => resolve({ available: false, error: err.message, bins }));
    proc.on('close', (code) => {
      const firstLine = out.split(/\r?\n/)[0] || '';
      resolve({ available: code === 0, version: firstLine, bins });
    });
  });
  if (base.available) {
    base.gpu = await detectGpuEncoder();
  }
  return base;
}

/**
 * Run ffprobe on a media file and extract normalized metadata.
 */
function probeMedia(filePath) {
  const { ffprobe } = getBinaryPaths();
  return new Promise((resolve, reject) => {
    const args = [
      '-v', 'quiet',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      filePath
    ];
    const proc = spawn(ffprobe, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (d) => { stdout += d.toString(); });
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('error', (err) => reject(new Error(`ffprobe error: ${err.message}`)));
    proc.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`ffprobe exited with code ${code}: ${stderr}`));
      }
      try {
        const data = JSON.parse(stdout);
        const streams = data.streams || [];
        const format = data.format || {};
        const vStream = streams.find((s) => s.codec_type === 'video' && s.disposition?.attached_pic !== 1);
        const aStream = streams.find((s) => s.codec_type === 'audio');

        let fps = 30;
        if (vStream && vStream.r_frame_rate) {
          const [num, den] = vStream.r_frame_rate.split('/').map(Number);
          if (num > 0 && den > 0) fps = Math.round((num / den) * 100) / 100;
        }

        const duration = parseFloat(format.duration || vStream?.duration || aStream?.duration || 0) || 0;
        const ext = path.extname(filePath).toLowerCase();
        const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'].includes(ext) && !aStream && duration < 0.2;

        resolve({
          filePath,
          fileName: path.basename(filePath),
          duration: isImage ? 5 : duration,
          size: parseInt(format.size || 0, 10) || 0,
          formatName: format.format_name || '',
          isImage,
          hasVideo: Boolean(vStream) && !isImage,
          width: vStream ? (vStream.width || 0) : 0,
          height: vStream ? (vStream.height || 0) : 0,
          fps,
          videoCodec: vStream ? vStream.codec_name : null,
          hasAudio: Boolean(aStream),
          sampleRate: aStream ? parseInt(aStream.sample_rate || 48000, 10) : 0,
          channels: aStream ? (aStream.channels || 2) : 0,
          audioCodec: aStream ? aStream.codec_name : null
        });
      } catch (parseErr) {
        reject(new Error(`Failed to parse ffprobe output: ${parseErr.message}`));
      }
    });
  });
}

function extractThumbnail(filePath, seekSec = 0.5) {
  const { ffmpeg } = getBinaryPaths();
  return new Promise((resolve) => {
    const args = [
      '-ss', String(Math.max(0, seekSec)),
      '-i', filePath,
      '-vframes', '1',
      '-vf', 'scale=240:-2',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      'pipe:1'
    ];
    const proc = spawn(ffmpeg, args, { windowsHide: true });
    const chunks = [];
    proc.stdout.on('data', (c) => chunks.push(c));
    proc.on('error', () => resolve(null));
    proc.on('close', (code) => {
      if (code === 0 && chunks.length > 0) {
        resolve(`data:image/png;base64,${Buffer.concat(chunks).toString('base64')}`);
      } else {
        resolve(null);
      }
    });
  });
}

function extractWaveformPeaks(filePath, barCount = 80) {
  const { ffmpeg } = getBinaryPaths();
  return new Promise((resolve) => {
    const args = ['-i', filePath, '-vn', '-ac', '1', '-ar', '800', '-f', 's16le', 'pipe:1'];
    const proc = spawn(ffmpeg, args, { windowsHide: true });
    const chunks = [];
    proc.stdout.on('data', (c) => chunks.push(c));
    proc.on('error', () => resolve([]));
    proc.on('close', (code) => {
      if (code !== 0 || chunks.length === 0) return resolve([]);
      const buf = Buffer.concat(chunks);
      const totalSamples = Math.floor(buf.length / 2);
      if (totalSamples === 0) return resolve([]);
      const step = Math.max(1, Math.floor(totalSamples / barCount));
      const peaks = [];
      let globalMax = 1;
      for (let i = 0; i < barCount; i++) {
        const start = i * step;
        const end = Math.min(totalSamples, start + step);
        let maxVal = 0;
        for (let s = start; s < end; s++) {
          const val = Math.abs(buf.readInt16LE(s * 2));
          if (val > maxVal) maxVal = val;
        }
        if (maxVal > globalMax) globalMax = maxVal;
        peaks.push(maxVal);
      }
      resolve(peaks.map((p) => Math.round((p / globalMax) * 100) / 100));
    });
  });
}

function buildAtempoChain(speed) {
  const clamped = Math.max(0.25, Math.min(4.0, Number(speed) || 1.0));
  if (Math.abs(clamped - 1.0) < 0.001) return null;
  const filters = [];
  let rem = clamped;
  while (rem > 2.0) { filters.push('atempo=2.0'); rem /= 2.0; }
  while (rem < 0.5) { filters.push('atempo=0.5'); rem /= 0.5; }
  if (Math.abs(rem - 1.0) >= 0.001) {
    filters.push(`atempo=${Number(rem.toFixed(4))}`);
  }
  return filters.join(',');
}

function buildNoiseReductionFilter(level) {
  if (!level || level === 'none') return null;
  if (level === 'low') return 'highpass=f=80,lowpass=f=13000,afftdn=nf=-20';
  if (level === 'high') return 'highpass=f=120,lowpass=f=9500,afftdn=nf=-30';
  return 'highpass=f=100,lowpass=f=11000,afftdn=nf=-25';
}

function buildVoiceEffectFilter(effect) {
  if (!effect || effect === 'none') return null;
  if (effect === 'deep') return 'asetrate=48000*0.78,aresample=48000,atempo=1.282';
  if (effect === 'chipmunk') return 'asetrate=48000*1.35,aresample=48000,atempo=0.7407';
  if (effect === 'robot') return 'aecho=0.8:0.88:12:0.6,vibrato=f=30:d=0.6';
  if (effect === 'echo') return 'aecho=0.8:0.75:180:0.45';
  return null;
}

function buildAudioEqFilter(eq) {
  if (!eq || eq === 'none') return null;
  if (eq === 'voice') return 'highpass=f=90,equalizer=f=3000:t=q:w=1.5:g=4,acompressor=threshold=-18dB:ratio=3';
  if (eq === 'bass') return 'equalizer=f=100:t=q:w=1.2:g=5';
  if (eq === 'loudnorm') return 'loudnorm=I=-16:TP=-1.5:LRA=11';
  return null;
}

/**
 * Custom 3-band parametric EQ (Bass 120Hz, Mid 1000Hz, Treble 8000Hz) in dB (-12..+12).
 */
function buildCustom3BandEqFilter(eq3) {
  if (!eq3) return null;
  const parts = [];
  const bass = Math.max(-12, Math.min(12, Number(eq3.bass || 0)));
  const mid = Math.max(-12, Math.min(12, Number(eq3.mid || 0)));
  const treble = Math.max(-12, Math.min(12, Number(eq3.treble || 0)));
  if (Math.abs(bass) >= 0.5) parts.push(`equalizer=f=120:t=q:w=1.0:g=${bass.toFixed(1)}`);
  if (Math.abs(mid) >= 0.5) parts.push(`equalizer=f=1000:t=q:w=1.2:g=${mid.toFixed(1)}`);
  if (Math.abs(treble) >= 0.5) parts.push(`equalizer=f=8000:t=q:w=1.0:g=${treble.toFixed(1)}`);
  return parts.length ? parts.join(',') : null;
}

/**
 * Stereo Pan (-100 left .. 0 center .. +100 right) using stereotools balance_out.
 */
function buildAudioPanFilter(panVal) {
  const p = Math.max(-100, Math.min(100, Number(panVal || 0)));
  if (Math.abs(p) < 1) return null;
  return `stereotools=balance_out=${(p / 100).toFixed(3)}`;
}

/**
 * Escape a filesystem path for FFmpeg filter option strings (Windows drive colons & backslashes).
 */
function escapeFilterPath(fp) {
  return String(fp || '')
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

const FILTER_PRESET_CHAINS = {
  none: [],
  cinematic: [
    'eq=contrast=1.14:saturation=0.86:brightness=-0.03',
    'colorbalance=rs=-0.04:gs=-0.01:bs=0.05:rh=0.05:gh=0.01:bh=-0.04'
  ],
  warm: [
    'colorbalance=rs=0.06:gs=0.02:bs=-0.06:rm=0.05:bm=-0.05',
    'eq=saturation=1.12'
  ],
  cool: [
    'colorbalance=rs=-0.06:gs=0.01:bs=0.08:rm=-0.04:bm=0.06',
    'eq=saturation=1.05'
  ],
  vintage: [
    'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131',
    'eq=contrast=0.95:brightness=0.02'
  ],
  bw: ['hue=s=0', 'eq=contrast=1.18'],
  vivid: ['eq=saturation=1.40:contrast=1.12'],
  fade: ['eq=contrast=0.85:brightness=0.06:saturation=0.85']
};

/**
 * Build Premiere/Lumetri-style color grading FFmpeg filter list from a filter object.
 * Supports presets, exposure, brightness, contrast, saturation, gamma,
 * temperature, tint, highlights, shadows, and external .cube 3D LUT files.
 */
function buildColorGradeFilters(f) {
  if (!f) return [];
  const filters = [];
  (FILTER_PRESET_CHAINS[f.preset || 'none'] || []).forEach((pf) => filters.push(pf));

  const expVal = Math.max(-2, Math.min(2, Number(f.exposure || 0)));
  const bVal = Number(f.brightness || 0);
  const cVal = Number(f.contrast || 0);
  const sVal = f.saturation !== undefined ? Number(f.saturation) : 100;
  const gVal = f.gamma !== undefined ? Number(f.gamma) : 1;

  // Exposure blends cleanly into brightness & gamma for universal FFmpeg compatibility
  const combinedBright = Math.max(-0.85, Math.min(0.85, bVal / 200 + expVal * 0.18));
  const combinedGamma = Math.max(0.2, Math.min(3.0, gVal * Math.pow(2, expVal * 0.28)));
  const contrastMult = Math.max(0.2, 1 + cVal / 100);
  const satMult = Math.max(0, sVal / 100);

  if (
    Math.abs(combinedBright) > 0.002 ||
    Math.abs(contrastMult - 1) > 0.002 ||
    Math.abs(satMult - 1) > 0.002 ||
    Math.abs(combinedGamma - 1) > 0.01
  ) {
    filters.push(
      `eq=brightness=${combinedBright.toFixed(3)}:contrast=${contrastMult.toFixed(3)}:saturation=${satMult.toFixed(3)}:gamma=${combinedGamma.toFixed(3)}`
    );
  }

  // Temperature (warm/cool), Tint (green/magenta), Highlights, Shadows -> colorbalance
  const temp = Math.max(-100, Math.min(100, Number(f.temperature || 0))) / 100;
  const tint = Math.max(-100, Math.min(100, Number(f.tint || 0))) / 100;
  const hi = Math.max(-100, Math.min(100, Number(f.highlights || 0))) / 100;
  const sh = Math.max(-100, Math.min(100, Number(f.shadows || 0))) / 100;

  if (Math.abs(temp) > 0.01 || Math.abs(tint) > 0.01 || Math.abs(hi) > 0.01 || Math.abs(sh) > 0.01) {
    const clampBal = (v) => Math.max(-0.95, Math.min(0.95, v)).toFixed(3);
    const rs = clampBal(sh * 0.35 + temp * 0.25);
    const gs = clampBal(sh * 0.35 - tint * 0.22);
    const bs = clampBal(sh * 0.35 - temp * 0.25);
    const rm = clampBal(temp * 0.32 + tint * 0.14);
    const gm = clampBal(-tint * 0.28);
    const bm = clampBal(-temp * 0.32 + tint * 0.14);
    const rh = clampBal(hi * 0.35 + temp * 0.25);
    const gh = clampBal(hi * 0.35 - tint * 0.18);
    const bh = clampBal(hi * 0.35 - temp * 0.25);
    filters.push(`colorbalance=rs=${rs}:gs=${gs}:bs=${bs}:rm=${rm}:gm=${gm}:bm=${bm}:rh=${rh}:gh=${gh}:bh=${bh}`);
  }

  // External .cube 3D LUT
  if (f.lutPath && fs.existsSync(f.lutPath)) {
    filters.push(`lut3d=file='${escapeFilterPath(f.lutPath)}'`);
  }

  return filters;
}

/**
 * Generate a lightweight 720p fast-seek editing proxy MP4 for smooth 4K timeline playback.
 */
function generateProxy(filePath, proxyDir) {
  const { ffmpeg } = getBinaryPaths();
  fs.mkdirSync(proxyDir, { recursive: true });
  const base = path.basename(filePath, path.extname(filePath)).replace(/[^a-zA-Z0-9_-]/g, '_');
  const proxyPath = path.join(proxyDir, `${base}_proxy720.mp4`);

  return new Promise((resolve, reject) => {
    const args = [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', filePath,
      '-vf', 'scale=-2:min(720\\,ih)',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-g', '15',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k',
      '-movflags', '+faststart',
      proxyPath
    ];
    const proc = spawn(ffmpeg, args, { windowsHide: true });
    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (code === 0 && fs.existsSync(proxyPath)) {
        resolve(proxyPath);
      } else {
        reject(new Error(`Proxy generation failed (exit ${code}): ${stderr}`));
      }
    });
  });
}

const ALLOWED_XFADE_TYPES = new Set([
  'fade', 'fadeblack', 'dissolve', 'slideleft', 'slideright',
  'wipeleft', 'wiperight', 'circleopen', 'zoomin'
]);

function parseTimecodeToSeconds(line) {
  const m = line.match(/time=(\d{2}):(\d{2}):(\d{2}\.\d+)/);
  if (!m) return null;
  return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3]);
}

/**
 * Build full FFmpeg command arguments from a MYM Cut Studio v1.2 export specification.
 */
function buildExportArgs(spec) {
  const videoClips = spec.videoClips || [];
  if (videoClips.length === 0) {
    throw new Error('Export requires at least one video clip on the timeline.');
  }

  const audioClips = (spec.audioClips || []).filter(
    (a) => a && a.filePath && !a.mute && (a.volume ?? 1) > 0 && (a.outPoint - a.inPoint) > 0.05
  );
  const visualOverlays = (spec.visualOverlays || []).filter((v) => v && v.end > v.start);
  const textOverlays = (spec.overlays || []).filter((o) => o && o.pngPath && o.end > o.start);

  const outW = Math.max(16, Math.round((spec.output?.width || 1280) / 2) * 2);
  const outH = Math.max(16, Math.round((spec.output?.height || 720) / 2) * 2);
  const fps = Number(spec.output?.fps || 30);
  const format = (spec.output?.format || 'mp4').toLowerCase();
  const crf = Number(spec.output?.crf ?? 23);
  const bgMode = spec.output?.bgMode === 'blur' ? 'blur' : 'black';
  const videoCodec = spec.output?.videoCodec || 'libx264';

  const inputArgs = [];
  const filterParts = [];
  let inputIndex = 0;

  const clipDurations = [];
  const clipVideoLabels = [];
  const clipAudioLabels = [];
  const extraAudioInputs = [];

  // 1. Video track clips (V1)
  videoClips.forEach((clip, idx) => {
    const isFreeze = Boolean(clip.isFreezeFrame);
    const inPt = Math.max(0, Number(clip.inPoint || 0));
    const speed = isFreeze ? 1.0 : Math.max(0.25, Math.min(4.0, Number(clip.speed || 1)));
    const rawDur = isFreeze
      ? Math.max(0.2, Number(clip.freezeDuration || 3.0))
      : Math.max(0.05, Number(clip.outPoint || clip.duration || 1) - inPt);
    const outDur = isFreeze ? rawDur : rawDur / speed;
    clipDurations.push(outDur);

    const vi = inputIndex++;
    if (isFreeze) {
      const seekAt = Math.max(0, Number(clip.freezeFrameAt ?? inPt));
      inputArgs.push('-ss', seekAt.toFixed(4), '-t', '0.5', '-i', clip.filePath);
    } else {
      inputArgs.push('-ss', inPt.toFixed(4), '-t', rawDur.toFixed(4), '-i', clip.filePath);
    }

    const vf = [];
    if (isFreeze) {
      vf.push(
        'trim=end_frame=1',
        'setpts=PTS-STARTPTS',
        `tpad=stop_mode=clone:stop_duration=${(outDur + 0.2).toFixed(4)}`,
        `fps=${fps}`,
        `trim=0:${outDur.toFixed(4)}`,
        'setpts=PTS-STARTPTS'
      );
    } else {
      vf.push(`setpts=(PTS-STARTPTS)/${speed.toFixed(4)}`);
    }

    // Video Stabilization (single-pass deshake)
    const fx = clip.fx || {};
    if (fx.stabilize && !isFreeze) {
      vf.push('deshake');
    }

    // Crop
    const crop = clip.crop || {};
    const cL = Math.max(0, Math.min(0.45, Number(crop.left || 0) / 100));
    const cR = Math.max(0, Math.min(0.45, Number(crop.right || 0) / 100));
    const cT = Math.max(0, Math.min(0.45, Number(crop.top || 0) / 100));
    const cB = Math.max(0, Math.min(0.45, Number(crop.bottom || 0) / 100));
    if (cL > 0 || cR > 0 || cT > 0 || cB > 0) {
      const wFactor = Math.max(0.1, 1 - cL - cR).toFixed(4);
      const hFactor = Math.max(0.1, 1 - cT - cB).toFixed(4);
      vf.push(`crop=trunc(iw*${wFactor}/2)*2:trunc(ih*${hFactor}/2)*2:trunc(iw*${cL.toFixed(4)}):trunc(ih*${cT.toFixed(4)})`);
    }

    // Rotation & Flip
    const rot = ((Number(clip.rotation || 0) % 360) + 360) % 360;
    if (rot === 90) vf.push('transpose=1');
    else if (rot === 180) vf.push('hflip,vflip');
    else if (rot === 270) vf.push('transpose=2');
    if (clip.flipH) vf.push('hflip');
    if (clip.flipV) vf.push('vflip');

    // Color Presets & Lumetri Pro Grading + .cube LUT
    buildColorGradeFilters(clip.filter).forEach((cf) => vf.push(cf));

    // Creative Video FX
    if (fx.sharpen) vf.push('unsharp=5:5:1.0:5:5:0.0');
    if (fx.grain) vf.push('noise=alls=14:allf=t+u');
    if (fx.vignette) vf.push('vignette=PI/4');
    if (fx.glitch) vf.push('format=rgba,rgbashift=rh=-6:bh=6,format=yuv420p');

    const preFitLbl = `[vpre${idx}]`;
    filterParts.push(`[${vi}:v]${vf.join(',')}${preFitLbl}`);

    // Fit to output resolution: Black Pad OR 9:16 Auto-Blur Background
    const fittedLbl = `[vfit${idx}]`;
    if (bgMode === 'blur') {
      filterParts.push(`${preFitLbl}split[vbg${idx}][vfg${idx}]`);
      filterParts.push(
        `[vbg${idx}]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},gblur=sigma=22,eq=brightness=-0.12[vbgb${idx}]`
      );
      filterParts.push(`[vfg${idx}]scale=${outW}:${outH}:force_original_aspect_ratio=decrease[vfgf${idx}]`);
      filterParts.push(`[vbgb${idx}][vfgf${idx}]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=${fps},format=yuv420p${fittedLbl}`);
    } else {
      filterParts.push(
        `${preFitLbl}scale=${outW}:${outH}:force_original_aspect_ratio=decrease,pad=${outW}:${outH}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=${fps},format=yuv420p${fittedLbl}`
      );
    }

    // Post-fit dynamic transforms: Camera Shake, Keyframe Zoom & Pan (Ken Burns), Reverse
    const postVf = [];
    if (fx.shake && !isFreeze) {
      postVf.push(`scale=trunc(iw*1.06/2)*2:trunc(ih*1.06/2)*2,crop=${outW}:${outH}:(iw-ow)/2+sin(t*32)*10:(ih-oh)/2+cos(t*26)*8`);
    }

    const kb = clip.kenBurns;
    if (kb && kb.enabled) {
      const totalFrames = Math.max(2, Math.round(outDur * fps));
      const sz = Math.max(1.0, Math.min(3.0, Number(kb.startZoom || 1.0))).toFixed(3);
      const ez = Math.max(1.0, Math.min(3.0, Number(kb.endZoom || 1.3))).toFixed(3);
      const sx = (Math.max(0, Math.min(100, Number(kb.startX ?? 50))) / 100).toFixed(3);
      const sy = (Math.max(0, Math.min(100, Number(kb.startY ?? 50))) / 100).toFixed(3);
      const ex = (Math.max(0, Math.min(100, Number(kb.endX ?? 50))) / 100).toFixed(3);
      const ey = (Math.max(0, Math.min(100, Number(kb.endY ?? 50))) / 100).toFixed(3);

      const p = `min(1,on/${totalFrames})`;
      const zExpr = `${sz}+(${ez}-${sz})*${p}`;
      const fxExpr = `${sx}+(${ex}-${sx})*${p}`;
      const fyExpr = `${sy}+(${ey}-${sy})*${p}`;
      const xExpr = `max(0,min(iw-iw/zoom,iw*(${fxExpr})-iw/zoom/2))`;
      const yExpr = `max(0,min(ih-ih/zoom,ih*(${fyExpr})-ih/zoom/2))`;
      postVf.push(`zoompan=z='${zExpr}':x='${xExpr}':y='${yExpr}':d=1:s=${outW}x${outH}:fps=${fps},setsar=1,format=yuv420p`);
    }

    if (clip.reverse && !isFreeze) {
      postVf.push('reverse');
    }
    postVf.push('settb=AVTB', 'setpts=PTS-STARTPTS');

    const vLabel = `[v${idx}]`;
    filterParts.push(`${fittedLbl}${postVf.join(',')}${vLabel}`);
    clipVideoLabels.push(vLabel);

    // Clip Audio chain
    const aLabel = `[a${idx}]`;
    const vol = (clip.mute || isFreeze) ? 0 : Math.max(0, Math.min(3, Number(clip.volume ?? 1)));
    if (!isFreeze && clip.hasAudio !== false && vol > 0.001) {
      const af = ['asetpts=PTS-STARTPTS', 'aresample=48000', 'aformat=sample_fmts=fltp:channel_layouts=stereo'];
      const nr = buildNoiseReductionFilter(clip.noiseReduction);
      if (nr) af.push(nr);
      const eq = buildAudioEqFilter(clip.audioEq);
      if (eq) af.push(eq);
      const eq3 = buildCustom3BandEqFilter(clip.eq3);
      if (eq3) af.push(eq3);
      const ve = buildVoiceEffectFilter(clip.voiceEffect);
      if (ve) af.push(ve);
      const panF = buildAudioPanFilter(clip.pan);
      if (panF) af.push(panF);
      const atempo = buildAtempoChain(speed);
      if (atempo) af.push(atempo);
      if (Math.abs(vol - 1.0) > 0.005) af.push(`volume=${vol.toFixed(3)}`);
      af.push('aresample=48000', 'aformat=sample_fmts=fltp:channel_layouts=stereo');
      af.push(`atrim=0:${outDur.toFixed(4)}`, 'asetpts=PTS-STARTPTS');
      if (clip.reverse) af.push('areverse', 'asetpts=PTS-STARTPTS');
      filterParts.push(`[${vi}:a]${af.join(',')}${aLabel}`);
    } else {
      filterParts.push(
        `anullsrc=r=48000:cl=stereo,atrim=duration=${outDur.toFixed(4)},asetpts=PTS-STARTPTS${aLabel}`
      );
    }
    clipAudioLabels.push(aLabel);
  });

  // 2. Join V1 clips with optional xfade/acrossfade transitions
  let currentVideo = '[vbase]';
  let currentAudio = '[abase]';
  let totalDuration = 0;

  const hasAnyTransition = videoClips.length > 1 && videoClips.slice(0, -1).some((c) => {
    const tr = c.transition;
    return tr && tr.type && tr.type !== 'none' && ALLOWED_XFADE_TYPES.has(tr.type) && Number(tr.duration || 0) > 0.05;
  });

  if (videoClips.length === 1) {
    totalDuration = clipDurations[0];
    filterParts.push(`${clipVideoLabels[0]}null[vbase]`);
    filterParts.push(`${clipAudioLabels[0]}anull[abase]`);
  } else if (!hasAnyTransition) {
    totalDuration = clipDurations.reduce((a, b) => a + b, 0);
    const pairs = clipVideoLabels.map((vl, i) => `${vl}${clipAudioLabels[i]}`).join('');
    filterParts.push(`${pairs}concat=n=${videoClips.length}:v=1:a=1[vbase][abase]`);
  } else {
    let accDur = clipDurations[0];
    let prevV = clipVideoLabels[0];
    let prevA = clipAudioLabels[0];

    for (let i = 1; i < videoClips.length; i++) {
      const tr = videoClips[i - 1].transition;
      const isLast = i === videoClips.length - 1;
      const nextV = isLast ? '[vbase]' : `[vx${i}]`;
      const nextA = isLast ? '[abase]' : `[ax${i}]`;

      if (tr && tr.type && tr.type !== 'none' && ALLOWED_XFADE_TYPES.has(tr.type) && Number(tr.duration || 0) > 0.05) {
        const td = Math.max(0.08, Math.min(Number(tr.duration), clipDurations[i - 1] * 0.45, clipDurations[i] * 0.45));
        const offset = Math.max(0, accDur - td);
        filterParts.push(`${prevV}${clipVideoLabels[i]}xfade=transition=${tr.type}:duration=${td.toFixed(4)}:offset=${offset.toFixed(4)}${nextV}`);
        filterParts.push(`${prevA}${clipAudioLabels[i]}acrossfade=d=${td.toFixed(4)}:c1=tri:c2=tri${nextA}`);
        accDur = accDur + clipDurations[i] - td;
      } else {
        filterParts.push(`${prevV}${prevA}${clipVideoLabels[i]}${clipAudioLabels[i]}concat=n=2:v=1:a=1${nextV}${nextA}`);
        accDur = accDur + clipDurations[i];
      }
      prevV = nextV;
      prevA = nextA;
    }
    totalDuration = accDur;
  }

  // 3. Apply O1 Visual Overlays (Blur/Mosaic, Image/Logo, Chroma/PiP/Split-Screen)
  visualOverlays.forEach((ov, idx) => {
    const start = Math.max(0, Number(ov.start || 0));
    const end = Math.min(totalDuration + 0.1, Number(ov.end || totalDuration));
    if (end <= start) return;

    if (ov.type === 'blur') {
      const bw = Math.max(16, Math.round((outW * Math.max(2, Math.min(100, Number(ov.width || 24))) / 100) / 2) * 2);
      const bh = Math.max(16, Math.round((outH * Math.max(2, Math.min(100, Number(ov.height || 18))) / 100) / 2) * 2);
      const cx = Math.round(outW * (Number(ov.x ?? 50) / 100));
      const cy = Math.round(outH * (Number(ov.y ?? 50) / 100));
      const bx = Math.max(0, Math.min(outW - bw, Math.round(cx - bw / 2)));
      const by = Math.max(0, Math.min(outH - bh, Math.round(cy - bh / 2)));
      const strength = Math.max(4, Math.min(40, Number(ov.strength || 18)));

      const mainLbl = `[vbm${idx}]`;
      const srcLbl = `[vbs${idx}]`;
      const boxLbl = `[vbb${idx}]`;
      const outLbl = `[vbo${idx}]`;
      filterParts.push(`${currentVideo}split${mainLbl}${srcLbl}`);

      if (ov.mode === 'mosaic') {
        const pxSize = Math.max(4, Math.round(strength * 0.8));
        const sw = Math.max(2, Math.floor(bw / pxSize));
        const sh = Math.max(2, Math.floor(bh / pxSize));
        filterParts.push(`${srcLbl}crop=${bw}:${bh}:${bx}:${by},scale=${sw}:${sh}:flags=neighbor,scale=${bw}:${bh}:flags=neighbor${boxLbl}`);
      } else {
        const maxSafeRadius = Math.max(1, Math.floor(Math.min(bw, bh) / 4) - 1);
        const r = Math.min(Math.round(strength), maxSafeRadius);
        filterParts.push(`${srcLbl}crop=${bw}:${bh}:${bx}:${by},boxblur=${r}:2${boxLbl}`);
      }
      filterParts.push(`${mainLbl}${boxLbl}overlay=${bx}:${by}:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'${outLbl}`);
      currentVideo = outLbl;
    } else if (ov.type === 'image' && ov.filePath && fs.existsSync(ov.filePath)) {
      const oi = inputIndex++;
      inputArgs.push('-i', ov.filePath);
      const targetW = Math.max(16, Math.round((outW * Math.max(3, Math.min(100, Number(ov.scale || 20))) / 100) / 2) * 2);
      const opacity = Math.max(0.05, Math.min(1, Number(ov.opacity ?? 1)));
      const px = Math.round(outW * (Number(ov.x ?? 86) / 100));
      const py = Math.round(outH * (Number(ov.y ?? 14) / 100));
      const imgLbl = `[oimg${idx}]`;
      const outLbl = `[vio${idx}]`;

      const imgFilters = [`scale=${targetW}:-1`, 'format=rgba'];
      if (opacity < 0.995) imgFilters.push(`colorchannelmixer=aa=${opacity.toFixed(3)}`);
      filterParts.push(`[${oi}:v]${imgFilters.join(',')}${imgLbl}`);
      filterParts.push(`${currentVideo}${imgLbl}overlay=${px}-overlay_w/2:${py}-overlay_h/2:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'${outLbl}`);
      currentVideo = outLbl;
    } else if (ov.type === 'chroma' && ov.filePath && fs.existsSync(ov.filePath)) {
      const inPt = Math.max(0, Number(ov.inPoint || 0));
      const dur = Math.max(0.1, end - start);
      const oi = inputIndex++;
      inputArgs.push('-ss', inPt.toFixed(4), '-t', dur.toFixed(4), '-i', ov.filePath);

      const layout = ov.layout || 'pip';
      const chrLbl = `[ochr${idx}]`;
      const outLbl = `[vco${idx}]`;

      if (layout === 'split-lr') {
        const halfW = Math.round(outW / 2 / 2) * 2;
        filterParts.push(
          `[${oi}:v]setpts=PTS-STARTPTS+${start.toFixed(4)}/TB,scale=${halfW}:${outH}:force_original_aspect_ratio=increase,crop=${halfW}:${outH},format=rgba${chrLbl}`
        );
        filterParts.push(
          `${currentVideo}${chrLbl}overlay=${halfW}:0:eof_action=pass:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'${outLbl}`
        );
      } else if (layout === 'split-tb') {
        const halfH = Math.round(outH / 2 / 2) * 2;
        filterParts.push(
          `[${oi}:v]setpts=PTS-STARTPTS+${start.toFixed(4)}/TB,scale=${outW}:${halfH}:force_original_aspect_ratio=increase,crop=${outW}:${halfH},format=rgba${chrLbl}`
        );
        filterParts.push(
          `${currentVideo}${chrLbl}overlay=0:${halfH}:eof_action=pass:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'${outLbl}`
        );
      } else {
        const targetW = Math.max(16, Math.round((outW * Math.max(5, Math.min(100, Number(ov.scale || 45))) / 100) / 2) * 2);
        const px = Math.round(outW * (Number(ov.x ?? 50) / 100));
        const py = Math.round(outH * (Number(ov.y ?? 50) / 100));
        const chrFilters = [`setpts=PTS-STARTPTS+${start.toFixed(4)}/TB`, `scale=${targetW}:-1`, 'format=rgba'];
        if (ov.chromaEnabled !== false) {
          const hex = String(ov.keyColor || '#00ff00').replace('#', '').padEnd(6, '0').slice(0, 6);
          const sim = Math.max(0.02, Math.min(0.8, Number(ov.similarity ?? 0.28))).toFixed(3);
          const blend = Math.max(0.0, Math.min(0.5, Number(ov.blend ?? 0.12))).toFixed(3);
          chrFilters.push(`colorkey=0x${hex}:${sim}:${blend}`);
        }
        filterParts.push(`[${oi}:v]${chrFilters.join(',')}${chrLbl}`);
        filterParts.push(
          `${currentVideo}${chrLbl}overlay=${px}-overlay_w/2:${py}-overlay_h/2:eof_action=pass:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'${outLbl}`
        );
      }
      currentVideo = outLbl;

      if (ov.hasAudio && !ov.mute && (ov.volume ?? 0.8) > 0.005) {
        extraAudioInputs.push({
          inputIdx: oi,
          startTime: start,
          duration: dur,
          volume: Number(ov.volume ?? 0.8),
          fadeIn: 0,
          fadeOut: 0,
          noiseReduction: 'none',
          voiceEffect: 'none',
          audioEq: 'none',
          eq3: null,
          pan: 0,
          autoDuck: false
        });
      }
    } else if (ov.type === 'adjustment') {
      // Premiere-style Adjustment Layer: applies global Lumetri grade + FX across [start, end]
      const adjFilters = buildColorGradeFilters(ov.filter);
      const afx = ov.fx || {};
      if (afx.sharpen) adjFilters.push('unsharp=5:5:1.0:5:5:0.0');
      if (afx.grain) adjFilters.push('noise=alls=14:allf=t+u');
      if (afx.vignette) adjFilters.push('vignette=PI/4');
      if (afx.glitch) adjFilters.push('format=rgba,rgbashift=rh=-6:bh=6,format=yuv420p');

      if (adjFilters.length > 0) {
        const mainLbl = `[vadm${idx}]`;
        const srcLbl = `[vads${idx}]`;
        const grdLbl = `[vadg${idx}]`;
        const outLbl = `[vado${idx}]`;
        filterParts.push(`${currentVideo}split${mainLbl}${srcLbl}`);
        filterParts.push(`${srcLbl}${adjFilters.join(',')}${grdLbl}`);
        filterParts.push(`${mainLbl}${grdLbl}overlay=0:0:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'${outLbl}`);
        currentVideo = outLbl;
      }
    }
  });

  // 4. Apply Pre-rendered Transparent PNG Overlays (Callouts/Arrows/Stickers + T1 Text/Subtitles)
  textOverlays.forEach((ov, idx) => {
    const start = Math.max(0, Number(ov.start || 0));
    const end = Math.min(totalDuration + 0.1, Number(ov.end || totalDuration));
    if (end <= start) return;

    const anim = ov.animation || 'none';
    const fadeIn = anim === 'fade' || anim === 'slideup' || anim === 'pop'
      ? Math.max(0.25, Number(ov.fadeIn || 0))
      : Math.max(0, Number(ov.fadeIn || 0));
    const fadeOut = Math.max(0, Number(ov.fadeOut || 0));
    const needsLoop = fadeIn > 0.01 || fadeOut > 0.01 || anim === 'slideup' || anim === 'pop';
    const oi = inputIndex++;

    if (needsLoop) {
      inputArgs.push('-loop', '1', '-t', (end + 0.1).toFixed(3), '-framerate', String(fps), '-i', ov.pngPath);
      const ovFilters = ['format=rgba'];
      if (fadeIn > 0.01) ovFilters.push(`fade=t=in:st=${start.toFixed(3)}:d=${fadeIn.toFixed(3)}:alpha=1`);
      if (fadeOut > 0.01) ovFilters.push(`fade=t=out:st=${Math.max(start, end - fadeOut).toFixed(3)}:d=${fadeOut.toFixed(3)}:alpha=1`);
      filterParts.push(`[${oi}:v]${ovFilters.join(',')}[ovf${idx}]`);

      let yExpr = '0';
      if (anim === 'slideup') {
        const d = Math.min(0.45, Math.max(0.15, (end - start) * 0.4));
        const dist = Math.round(outH * 0.07);
        yExpr = `'if(lt(t-${start.toFixed(3)},${d.toFixed(3)}),round(${dist}*(1-(t-${start.toFixed(3)})/${d.toFixed(3)})),0)'`;
      } else if (anim === 'pop') {
        const d = Math.min(0.30, Math.max(0.12, (end - start) * 0.35));
        const dist = Math.round(outH * 0.03);
        yExpr = `'if(lt(t-${start.toFixed(3)},${d.toFixed(3)}),round(-${dist}*sin((t-${start.toFixed(3)})/${d.toFixed(3)}*PI)),0)'`;
      }

      const nextV = `[vov${idx}]`;
      filterParts.push(`${currentVideo}[ovf${idx}]overlay=0:${yExpr}:eof_action=pass:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'${nextV}`);
      currentVideo = nextV;
    } else {
      inputArgs.push('-i', ov.pngPath);
      const nextV = `[vov${idx}]`;
      filterParts.push(`${currentVideo}[${oi}:v]overlay=0:0:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'${nextV}`);
      currentVideo = nextV;
    }
  });

  // 5. Mix A1 & A2 Audio Tracks (with Auto-Ducking, Noise Reduction, Voice Effects, 3-Band EQ & Stereo Pan)
  const totalAudioExtras = audioClips.length + extraAudioInputs.length;
  if (totalAudioExtras > 0 && format !== 'gif') {
    const speechInputs = [currentAudio];
    const duckedBgmLabels = [];
    let bgmCounter = 0;

    const processAudioTrack = (ai, startTime, dur, vol, fadeIn, fadeOut, nr, ve, eq, eq3, panVal, autoDuck) => {
      const startMs = Math.max(0, Math.round(Number(startTime || 0) * 1000));
      const af = ['asetpts=PTS-STARTPTS', 'aresample=48000', 'aformat=sample_fmts=fltp:channel_layouts=stereo'];
      const nrF = buildNoiseReductionFilter(nr);
      if (nrF) af.push(nrF);
      const eqF = buildAudioEqFilter(eq);
      if (eqF) af.push(eqF);
      const eq3F = buildCustom3BandEqFilter(eq3);
      if (eq3F) af.push(eq3F);
      const veF = buildVoiceEffectFilter(ve);
      if (veF) af.push(veF);
      const panF = buildAudioPanFilter(panVal);
      if (panF) af.push(panF);
      if (fadeIn > 0.01) af.push(`afade=t=in:st=0:d=${fadeIn.toFixed(3)}`);
      if (fadeOut > 0.01) af.push(`afade=t=out:st=${Math.max(0, dur - fadeOut).toFixed(3)}:d=${fadeOut.toFixed(3)}`);
      if (Math.abs(vol - 1.0) > 0.005) af.push(`volume=${vol.toFixed(3)}`);
      if (startMs > 0) af.push(`adelay=${startMs}|${startMs}`);
      af.push(`apad=whole_dur=${totalDuration.toFixed(4)}`, `atrim=0:${totalDuration.toFixed(4)}`);

      const lbl = `[bgm${bgmCounter++}]`;
      filterParts.push(`[${ai}:a]${af.join(',')}${lbl}`);
      if (autoDuck) duckedBgmLabels.push(lbl);
      else speechInputs.push(lbl);
    };

    audioClips.forEach((ac) => {
      const inPt = Math.max(0, Number(ac.inPoint || 0));
      const dur = Math.max(0.05, Number(ac.outPoint || ac.duration || 1) - inPt);
      const vol = Math.max(0, Math.min(3, Number(ac.volume ?? 1)));
      const fadeIn = Math.max(0, Math.min(dur / 2, Number(ac.fadeIn || 0)));
      const fadeOut = Math.max(0, Math.min(dur / 2, Number(ac.fadeOut || 0)));

      const ai = inputIndex++;
      inputArgs.push('-ss', inPt.toFixed(4), '-t', dur.toFixed(4), '-i', ac.filePath);
      processAudioTrack(
        ai, ac.startTime, dur, vol, fadeIn, fadeOut,
        ac.noiseReduction, ac.voiceEffect, ac.audioEq, ac.eq3, ac.pan, Boolean(ac.autoDuck)
      );
    });

    extraAudioInputs.forEach((ea) => {
      processAudioTrack(
        ea.inputIdx, ea.startTime, ea.duration, ea.volume, ea.fadeIn, ea.fadeOut,
        ea.noiseReduction, ea.voiceEffect, ea.audioEq, ea.eq3, ea.pan, false
      );
    });

    if (duckedBgmLabels.length > 0) {
      let speechMix = speechInputs[0];
      if (speechInputs.length > 1) {
        filterParts.push(
          `${speechInputs.join('')}amix=inputs=${speechInputs.length}:duration=first:dropout_transition=0:normalize=0[aspeech]`
        );
        speechMix = '[aspeech]';
      }
      let bgmCombined = duckedBgmLabels[0];
      if (duckedBgmLabels.length > 1) {
        filterParts.push(
          `${duckedBgmLabels.join('')}amix=inputs=${duckedBgmLabels.length}:duration=first:dropout_transition=0:normalize=0[abgmall]`
        );
        bgmCombined = '[abgmall]';
      }
      filterParts.push(`${speechMix}asplit[asp_mix][asp_sc]`);
      filterParts.push(`${bgmCombined}[asp_sc]sidechaincompress=threshold=0.04:ratio=6:attack=30:release=400[abgm_ducked]`);
      filterParts.push(`[asp_mix][abgm_ducked]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[amixed]`);
      currentAudio = '[amixed]';
    } else if (speechInputs.length > 1) {
      filterParts.push(
        `${speechInputs.join('')}amix=inputs=${speechInputs.length}:duration=first:dropout_transition=0:normalize=0[amixed]`
      );
      currentAudio = '[amixed]';
    }
  }

  // 5.5 Optional Premiere Work Area (In-to-Out Range) Trim
  const rStart = Number(spec.output?.rangeStart);
  const rEnd = Number(spec.output?.rangeEnd);
  let effectiveDuration = totalDuration;
  if (Number.isFinite(rStart) && Number.isFinite(rEnd) && rEnd > rStart + 0.05) {
    const cStart = Math.max(0, Math.min(totalDuration - 0.05, rStart));
    const cEnd = Math.max(cStart + 0.05, Math.min(totalDuration, rEnd));
    if (cStart > 0.01 || cEnd < totalDuration - 0.01) {
      filterParts.push(`${currentVideo}trim=start=${cStart.toFixed(4)}:end=${cEnd.toFixed(4)},setpts=PTS-STARTPTS[vrange]`);
      currentVideo = '[vrange]';
      if (format !== 'gif') {
        filterParts.push(`${currentAudio}atrim=start=${cStart.toFixed(4)}:end=${cEnd.toFixed(4)},asetpts=PTS-STARTPTS[arange]`);
        currentAudio = '[arange]';
      }
      effectiveDuration = cEnd - cStart;
    }
  }

  // 6. Pro Output Format & Encoder Args (H.264 / HEVC / ProRes / WebM / GIF / MP3 / WAV)
  const outputArgs = [];
  const customBitrate = Number(spec.output?.bitrateMbps || 0);
  const requestedCodec = String(spec.output?.codec || 'h264').toLowerCase();

  if (format === 'mp3') {
    filterParts.push(`${currentVideo}nullsink`);
    outputArgs.push('-map', currentAudio, '-vn', '-c:a', 'libmp3lame', '-b:a', '320k');
  } else if (format === 'wav') {
    filterParts.push(`${currentVideo}nullsink`);
    outputArgs.push('-map', currentAudio, '-vn', '-c:a', 'pcm_s16le', '-ar', '48000');
  } else if (format === 'gif') {
    filterParts.push(`${currentVideo}split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer[vgif]`);
    currentVideo = '[vgif]';
    outputArgs.push('-map', currentVideo, '-an', '-loop', '0');
  } else if (format === 'mov') {
    // Apple ProRes 422 LT master intermediate
    filterParts.push(`${currentVideo}format=yuv422p10le[vfinal]`);
    currentVideo = '[vfinal]';
    outputArgs.push(
      '-map', currentVideo, '-map', currentAudio,
      '-c:v', 'prores_ks', '-profile:v', '1', '-vendor', 'apl0',
      '-c:a', 'pcm_s16le'
    );
  } else if (format === 'webm') {
    filterParts.push(`${currentVideo}format=yuv420p[vfinal]`);
    currentVideo = '[vfinal]';
    outputArgs.push(
      '-map', currentVideo, '-map', currentAudio,
      '-c:v', 'libvpx-vp9', '-crf', String(Math.min(63, crf + 8)), '-b:v', '0',
      '-deadline', 'realtime', '-cpu-used', '4',
      '-c:a', 'libopus', '-b:a', '128k'
    );
  } else if (requestedCodec === 'hevc' || requestedCodec === 'h265') {
    filterParts.push(`${currentVideo}format=yuv420p[vfinal]`);
    currentVideo = '[vfinal]';
    const hevcArgs = customBitrate > 0
      ? ['-c:v', 'libx265', '-preset', 'medium', '-b:v', `${customBitrate}M`, '-tag:v', 'hvc1']
      : ['-c:v', 'libx265', '-preset', 'medium', '-crf', String(Math.min(34, crf + 2)), '-tag:v', 'hvc1'];
    outputArgs.push(
      '-map', currentVideo, '-map', currentAudio,
      ...hevcArgs,
      '-c:a', 'aac', '-b:a', '256k'
    );
    if (format === 'mp4') outputArgs.push('-movflags', '+faststart');
  } else {
    filterParts.push(`${currentVideo}format=yuv420p[vfinal]`);
    currentVideo = '[vfinal]';
    const isGpu = videoCodec !== 'libx264';
    let vEncArgs;
    if (isGpu) {
      const rate = customBitrate > 0 ? `${customBitrate}M` : (crf <= 19 ? '12M' : crf <= 24 ? '6M' : '3M');
      vEncArgs = ['-c:v', videoCodec, '-b:v', rate];
    } else if (customBitrate > 0) {
      vEncArgs = ['-c:v', 'libx264', '-preset', 'medium', '-b:v', `${customBitrate}M`, '-maxrate', `${Math.round(customBitrate * 1.4)}M`, '-bufsize', `${customBitrate * 2}M`];
    } else {
      vEncArgs = ['-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf)];
    }

    outputArgs.push(
      '-map', currentVideo, '-map', currentAudio,
      ...vEncArgs,
      '-c:a', 'aac', '-b:a', '192k'
    );
    if (format === 'mp4') outputArgs.push('-movflags', '+faststart');
  }

  const args = [
    '-y',
    '-hide_banner',
    '-loglevel', 'info',
    ...inputArgs,
    '-filter_complex', filterParts.join(';'),
    ...outputArgs,
    spec.output.filePath
  ];

  return { args, totalDuration: effectiveDuration };
}

/**
 * Execute an export job with temporary overlay PNG materialization and live progress events.
 */
function runExport(spec, onProgress) {
  const { ffmpeg } = getBinaryPaths();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mymcut-'));
  let proc = null;
  let canceled = false;

  const cleanup = () => {
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (_) {}
  };

  const promise = new Promise(async (resolve, reject) => {
    try {
      const fmt = (spec.output?.format || 'mp4').toLowerCase();
      const reqCodec = String(spec.output?.codec || 'h264').toLowerCase();
      let resolvedCodec = reqCodec === 'hevc' || reqCodec === 'h265' ? 'libx265' : fmt === 'mov' ? 'prores_ks' : fmt === 'mp3' ? 'libmp3lame' : fmt === 'wav' ? 'pcm_s16le' : 'libx264';
      if (spec.output?.hwAccel === 'auto' && reqCodec === 'h264' && ['mp4', 'mkv'].includes(fmt)) {
        const gpu = await detectGpuEncoder();
        if (gpu && gpu.available) resolvedCodec = gpu.codec;
      }

      const preparedOverlays = (spec.overlays || []).map((ov, i) => {
        if (ov.pngPath && fs.existsSync(ov.pngPath)) return ov;
        if (ov.pngBase64) {
          const cleanB64 = ov.pngBase64.replace(/^data:image\/png;base64,/, '');
          const pngPath = path.join(tempDir, `overlay_${i}.png`);
          fs.writeFileSync(pngPath, Buffer.from(cleanB64, 'base64'));
          return { ...ov, pngPath };
        }
        return null;
      }).filter(Boolean);

      const { args, totalDuration } = buildExportArgs({
        ...spec,
        overlays: preparedOverlays,
        output: { ...spec.output, videoCodec: resolvedCodec }
      });

      proc = spawn(ffmpeg, args, { windowsHide: true });
      let stderrLog = '';

      proc.stderr.on('data', (chunk) => {
        const text = chunk.toString();
        stderrLog += text;
        if (stderrLog.length > 24000) stderrLog = stderrLog.slice(-18000);

        for (const line of text.split(/\r?\n/)) {
          const curSec = parseTimecodeToSeconds(line);
          if (curSec !== null && totalDuration > 0 && typeof onProgress === 'function') {
            const speedMatch = line.match(/speed=\s*([\d.]+x)/);
            const percent = Math.max(0, Math.min(99, Math.round((curSec / totalDuration) * 100)));
            onProgress({
              percent,
              currentSeconds: curSec,
              totalSeconds: totalDuration,
              speed: speedMatch ? speedMatch[1] : '',
              encoder: resolvedCodec
            });
          }
        }
      });

      proc.on('error', (err) => { cleanup(); reject(new Error(`Failed to start FFmpeg: ${err.message}`)); });
      proc.on('close', (code) => {
        cleanup();
        if (canceled) return reject(new Error('Export canceled by user.'));
        if (code === 0) {
          if (typeof onProgress === 'function') {
            onProgress({ percent: 100, currentSeconds: totalDuration, totalSeconds: totalDuration, speed: '', encoder: resolvedCodec });
          }
          resolve({ outputPath: spec.output.filePath, duration: totalDuration, encoder: resolvedCodec });
        } else {
          const tail = stderrLog.trim().split(/\r?\n/).slice(-12).join('\n');
          reject(new Error(`FFmpeg failed (exit ${code}):\n${tail}`));
        }
      });
    } catch (err) {
      cleanup();
      reject(err);
    }
  });

  const cancel = () => {
    canceled = true;
    if (proc && !proc.killed) proc.kill('SIGTERM');
  };

  return { promise, cancel };
}

module.exports = {
  getBinaryPaths,
  detectGpuEncoder,
  checkFfmpegAvailable,
  probeMedia,
  extractThumbnail,
  extractWaveformPeaks,
  buildAtempoChain,
  buildNoiseReductionFilter,
  buildVoiceEffectFilter,
  buildAudioEqFilter,
  buildCustom3BandEqFilter,
  buildAudioPanFilter,
  buildColorGradeFilters,
  generateProxy,
  buildExportArgs,
  runExport,
  FILTER_PRESET_CHAINS,
  ALLOWED_XFADE_TYPES
};
