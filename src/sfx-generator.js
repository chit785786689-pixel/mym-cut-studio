'use strict';

const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 44100;

function writeWav(filePath, samples) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20);  // PCM format
  buf.writeUInt16LE(1, 22);  // Mono
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

function generateSfxSamples(id) {
  if (id === 'click') {
    const dur = 0.08;
    const n = Math.floor(SAMPLE_RATE * dur);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.exp(-t * 90);
      out[i] = env * (0.65 * Math.sin(2 * Math.PI * 1800 * t) + 0.35 * (Math.random() * 2 - 1));
    }
    return { samples: out, duration: dur, name: 'SFX_Click.wav', label: 'Click' };
  }

  if (id === 'pop') {
    const dur = 0.16;
    const n = Math.floor(SAMPLE_RATE * dur);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const freq = 260 + 520 * Math.exp(-t * 25);
      const env = Math.sin(Math.min(1, t / 0.015) * Math.PI * 0.5) * Math.exp(-t * 24);
      out[i] = env * 0.85 * Math.sin(2 * Math.PI * freq * t);
    }
    return { samples: out, duration: dur, name: 'SFX_Pop.wav', label: 'Pop' };
  }

  if (id === 'whoosh') {
    const dur = 0.45;
    const n = Math.floor(SAMPLE_RATE * dur);
    const out = new Float32Array(n);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const p = t / dur;
      const env = Math.sin(p * Math.PI) ** 1.6;
      const cutoff = 0.04 + 0.35 * Math.sin(p * Math.PI);
      const noise = Math.random() * 2 - 1;
      lp += cutoff * (noise - lp);
      out[i] = env * lp * 1.4;
    }
    return { samples: out, duration: dur, name: 'SFX_Whoosh.wav', label: 'Whoosh' };
  }

  if (id === 'ding') {
    const dur = 0.75;
    const n = Math.floor(SAMPLE_RATE * dur);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.exp(-t * 5.2);
      const wave =
        0.6 * Math.sin(2 * Math.PI * 1046.5 * t) +
        0.28 * Math.sin(2 * Math.PI * 2093.0 * t) +
        0.12 * Math.sin(2 * Math.PI * 3136.0 * t);
      out[i] = env * wave * 0.8;
    }
    return { samples: out, duration: dur, name: 'SFX_Ding.wav', label: 'Ding' };
  }

  // Default: chime (two-tone C5 -> G5)
  const dur = 0.85;
  const n = Math.floor(SAMPLE_RATE * dur);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    let val = 0;
    if (t < 0.4) {
      val += Math.exp(-t * 7) * 0.55 * Math.sin(2 * Math.PI * 523.25 * t);
    }
    if (t >= 0.14) {
      const t2 = t - 0.14;
      val += Math.exp(-t2 * 5.2) * 0.65 * Math.sin(2 * Math.PI * 783.99 * t2);
    }
    out[i] = val;
  }
  return { samples: out, duration: dur, name: 'SFX_Chime.wav', label: 'Chime' };
}

const SFX_LIST = ['click', 'pop', 'whoosh', 'ding', 'chime'];

function ensureSfxFile(id, targetDir) {
  const safeId = SFX_LIST.includes(id) ? id : 'ding';
  fs.mkdirSync(targetDir, { recursive: true });
  const generated = generateSfxSamples(safeId);
  const filePath = path.join(targetDir, generated.name);
  if (!fs.existsSync(filePath)) {
    writeWav(filePath, generated.samples);
  }
  return {
    id: safeId,
    filePath,
    fileName: generated.name,
    duration: generated.duration
  };
}

module.exports = {
  SFX_LIST,
  ensureSfxFile
};
