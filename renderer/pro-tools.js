'use strict';

/**
 * MYM Cut Studio v2.0 Pro — Premiere-style Color Science, .cube 3D LUT Parser & Live RGB Histogram Scope
 */
window.MYM_PRO = (() => {
  /**
   * Parse standard Adobe / Resolve .cube 3D LUT text into a flat Float32Array table.
   */
  function parseCubeLut(text, name = 'Custom.cube') {
    const lines = String(text || '').split(/\r?\n/);
    let size = 0;
    const data = [];
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      if (line.startsWith('TITLE')) continue;
      if (line.startsWith('DOMAIN_')) continue;
      if (line.startsWith('LUT_3D_SIZE')) {
        size = parseInt(line.split(/\s+/)[1], 10) || 0;
        continue;
      }
      if (line.startsWith('LUT_1D_SIZE')) {
        return null; // Only 3D LUT supported for RGB cube interpolation
      }
      const parts = line.split(/\s+/);
      if (parts.length >= 3) {
        const r = parseFloat(parts[0]);
        const g = parseFloat(parts[1]);
        const b = parseFloat(parts[2]);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
          data.push(
            Math.max(0, Math.min(1, r)),
            Math.max(0, Math.min(1, g)),
            Math.max(0, Math.min(1, b))
          );
        }
      }
    }
    if (!size || data.length < size * size * size * 3) return null;
    return { name, size, table: new Float32Array(data) };
  }

  /**
   * Apply Lumetri Temperature/Tint/Highlights/Shadows and optional .cube 3D LUT to Canvas ImageData.
   */
  function applyProPixelGrade(imgData, filterObj, parsedLut) {
    if (!imgData) return;
    const f = filterObj || {};
    const temp = Math.max(-100, Math.min(100, Number(f.temperature || 0))) / 100;
    const tint = Math.max(-100, Math.min(100, Number(f.tint || 0))) / 100;
    const hi = Math.max(-100, Math.min(100, Number(f.highlights || 0))) / 100;
    const sh = Math.max(-100, Math.min(100, Number(f.shadows || 0))) / 100;
    const hasBalance = Math.abs(temp) > 0.01 || Math.abs(tint) > 0.01 || Math.abs(hi) > 0.01 || Math.abs(sh) > 0.01;
    const hasLut = Boolean(parsedLut && parsedLut.size >= 2 && parsedLut.table);
    if (!hasBalance && !hasLut) return;

    const d = imgData.data;
    const len = d.length;
    const lutSize = hasLut ? parsedLut.size : 0;
    const lutMax = lutSize - 1;
    const lutTbl = hasLut ? parsedLut.table : null;
    const lutSq = lutSize * lutSize;

    for (let i = 0; i < len; i += 4) {
      let r = d[i] / 255;
      let g = d[i + 1] / 255;
      let b = d[i + 2] / 255;

      if (hasBalance) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const shW = (1 - lum) * (1 - lum);
        const hiW = lum * lum;
        const toneShift = sh * 0.28 * shW + hi * 0.28 * hiW;
        r += toneShift + temp * 0.18 + tint * 0.06;
        g += toneShift - tint * 0.14;
        b += toneShift - temp * 0.18 + tint * 0.06;
        r = r < 0 ? 0 : r > 1 ? 1 : r;
        g = g < 0 ? 0 : g > 1 ? 1 : g;
        b = b < 0 ? 0 : b > 1 ? 1 : b;
      }

      if (hasLut) {
        const ri = Math.min(lutMax, Math.max(0, Math.round(r * lutMax)));
        const gi = Math.min(lutMax, Math.max(0, Math.round(g * lutMax)));
        const bi = Math.min(lutMax, Math.max(0, Math.round(b * lutMax)));
        const idx = (bi * lutSq + gi * lutSize + ri) * 3;
        r = lutTbl[idx];
        g = lutTbl[idx + 1];
        b = lutTbl[idx + 2];
      }

      d[i] = Math.round(r * 255);
      d[i + 1] = Math.round(g * 255);
      d[i + 2] = Math.round(b * 255);
    }
  }

  /**
   * Render a real-time Premiere Lumetri-style RGB + Luma Histogram Scope from the preview canvas.
   */
  const scopeSampleCanvas = document.createElement('canvas');
  scopeSampleCanvas.width = 120;
  scopeSampleCanvas.height = 68;
  const scopeSampleCtx = scopeSampleCanvas.getContext('2d', { willReadFrequently: true });

  function renderRgbHistogram(sourceCanvas, scopeCanvas) {
    if (!sourceCanvas || !scopeCanvas) return;
    const sctx = scopeCanvas.getContext('2d');
    const sw = scopeCanvas.width;
    const sh = scopeCanvas.height;

    // Downsample preview into fast 120x68 analysis buffer
    scopeSampleCtx.clearRect(0, 0, 120, 68);
    scopeSampleCtx.drawImage(sourceCanvas, 0, 0, 120, 68);
    const data = scopeSampleCtx.getImageData(0, 0, 120, 68).data;

    const bins = 64;
    const rHist = new Uint32Array(bins);
    const gHist = new Uint32Array(bins);
    const bHist = new Uint32Array(bins);
    const lHist = new Uint32Array(bins);

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const l = (r * 54 + g * 183 + b * 19) >> 8;
      rHist[r >> 2]++;
      gHist[g >> 2]++;
      bHist[b >> 2]++;
      lHist[l >> 2]++;
    }

    // Find 98th percentile peak (skip pure-black letterbox bin 0) so waveform scales dynamically
    let peak = 12;
    for (let i = 1; i < bins - 1; i++) {
      if (rHist[i] > peak) peak = rHist[i];
      if (gHist[i] > peak) peak = gHist[i];
      if (bHist[i] > peak) peak = bHist[i];
    }

    sctx.fillStyle = '#0d0f12';
    sctx.fillRect(0, 0, sw, sh);

    // Subtle IRE grid lines (25%, 50%, 75%)
    sctx.strokeStyle = 'rgba(255,255,255,0.07)';
    sctx.lineWidth = 1;
    for (let g = 1; g <= 3; g++) {
      const y = Math.round((sh * g) / 4) + 0.5;
      sctx.beginPath();
      sctx.moveTo(0, y);
      sctx.lineTo(sw, y);
      sctx.stroke();
    }

    const drawChannel = (hist, fillStyle, strokeStyle) => {
      sctx.beginPath();
      sctx.moveTo(0, sh);
      for (let i = 0; i < bins; i++) {
        const x = (i / (bins - 1)) * sw;
        const norm = Math.min(1, hist[i] / peak);
        const y = sh - norm * (sh - 6);
        sctx.lineTo(x, y);
      }
      sctx.lineTo(sw, sh);
      sctx.closePath();
      sctx.fillStyle = fillStyle;
      sctx.fill();
      sctx.strokeStyle = strokeStyle;
      sctx.lineWidth = 1.1;
      sctx.stroke();
    };

    sctx.globalCompositeOperation = 'lighter';
    drawChannel(rHist, 'rgba(239, 68, 68, 0.28)', 'rgba(248, 113, 113, 0.85)');
    drawChannel(gHist, 'rgba(34, 197, 94, 0.25)', 'rgba(74, 222, 128, 0.85)');
    drawChannel(bHist, 'rgba(59, 130, 246, 0.28)', 'rgba(96, 165, 250, 0.85)');
    sctx.globalCompositeOperation = 'source-over';
    drawChannel(lHist, 'rgba(255, 255, 255, 0.06)', 'rgba(229, 160, 13, 0.55)');
  }

  return {
    parseCubeLut,
    applyProPixelGrade,
    renderRgbHistogram
  };
})();
