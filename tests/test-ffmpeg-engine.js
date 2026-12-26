'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');
const { execFileSync } = require('child_process');
const engine = require('../src/ffmpeg-engine');

async function main() {
  console.log('1. Checking FFmpeg availability...');
  const status = await engine.checkFfmpegAvailable();
  assert.strictEqual(status.available, true, `FFmpeg not available: ${status.error}`);
  console.log(`   OK: ${status.version}`);

  console.log('2. Testing atempo chaining...');
  assert.strictEqual(engine.buildAtempoChain(1.0), null);
  assert.strictEqual(engine.buildAtempoChain(0.25), 'atempo=0.5,atempo=0.5');
  assert.strictEqual(engine.buildAtempoChain(4.0), 'atempo=2.0,atempo=2');
  assert.strictEqual(engine.buildAtempoChain(1.5), 'atempo=1.5');
  console.log('   OK: atempo chains verified.');

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mymcut-test-'));
  try {
    const { ffmpeg } = engine.getBinaryPaths();
    const vid1 = path.join(workDir, 'clip1.mp4');
    const vid2 = path.join(workDir, 'clip2.mp4');
    const bgm = path.join(workDir, 'bgm.wav');
    const overlayPng = path.join(workDir, 'overlay.png');
    const outMp4 = path.join(workDir, 'exported.mp4');

    console.log('3. Generating synthetic test media...');
    execFileSync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', 'testsrc=duration=3:size=640x360:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', vid1
    ], { stdio: 'ignore' });

    execFileSync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', 'smptebars=duration=3:size=640x360:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=660:duration=3',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', vid2
    ], { stdio: 'ignore' });

    execFileSync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', bgm
    ], { stdio: 'ignore' });

    execFileSync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', 'color=c=black@0.0:s=640x360,format=rgba',
      '-vf', 'drawbox=x=120:y=280:w=400:h=50:color=orange@0.8:t=fill',
      '-frames:v', '1', overlayPng
    ], { stdio: 'ignore' });

    console.log('4. Testing probeMedia, thumbnail & waveform extraction...');
    const info1 = await engine.probeMedia(vid1);
    assert.strictEqual(info1.hasVideo, true);
    assert.strictEqual(info1.hasAudio, true);
    assert.strictEqual(info1.width, 640);
    assert.strictEqual(info1.height, 360);
    assert.ok(info1.duration >= 2.8 && info1.duration <= 3.2);

    const thumb = await engine.extractThumbnail(vid1, 0.5);
    assert.ok(thumb && thumb.startsWith('data:image/png;base64,'), 'Thumbnail should be PNG data URL');

    const peaks = await engine.extractWaveformPeaks(bgm, 40);
    assert.strictEqual(peaks.length, 40);
    console.log('   OK: probe, thumbnail, and waveform peaks passed.');

    console.log('5. Running full multi-clip + filter + speed + crop + rotate + overlay + BGM export...');
    let lastPct = 0;
    const job = engine.runExport(
      {
        videoClips: [
          {
            filePath: vid1,
            inPoint: 0.5,
            outPoint: 2.0, // 1.5s raw / 1.5x speed = 1.0s
            duration: 3.0,
            speed: 1.5,
            rotation: 90,
            flipH: false,
            flipV: false,
            crop: { top: 5, bottom: 5, left: 5, right: 5 },
            filter: { preset: 'cinematic', brightness: 5, contrast: 10, saturation: 110, gamma: 1.0 },
            volume: 0.9,
            mute: false,
            hasAudio: true
          },
          {
            filePath: vid2,
            inPoint: 0.0,
            outPoint: 1.0, // 1.0s raw / 0.5x speed = 2.0s
            duration: 3.0,
            speed: 0.5,
            rotation: 0,
            flipH: true,
            flipV: false,
            crop: { top: 0, bottom: 0, left: 0, right: 0 },
            filter: { preset: 'warm', brightness: 0, contrast: 0, saturation: 100, gamma: 1.0 },
            volume: 1.0,
            mute: false,
            hasAudio: true
          }
        ],
        audioClips: [
          {
            filePath: bgm,
            startTime: 0.5,
            inPoint: 0,
            outPoint: 2.5,
            duration: 4.0,
            volume: 0.4,
            mute: false,
            fadeIn: 0.3,
            fadeOut: 0.3
          }
        ],
        overlays: [
          {
            pngPath: overlayPng,
            start: 0.2,
            end: 2.5,
            fadeIn: 0.2,
            fadeOut: 0.2
          }
        ],
        output: {
          filePath: outMp4,
          width: 640,
          height: 360,
          fps: 30,
          format: 'mp4',
          crf: 23
        }
      },
      (prog) => { lastPct = prog.percent; }
    );

    const res = await job.promise;
    assert.strictEqual(fs.existsSync(outMp4), true, 'Exported MP4 must exist');
    assert.strictEqual(lastPct, 100, 'Progress should reach 100%');

    const outInfo = await engine.probeMedia(outMp4);
    assert.strictEqual(outInfo.hasVideo, true);
    assert.strictEqual(outInfo.hasAudio, true);
    assert.strictEqual(outInfo.width, 640);
    assert.strictEqual(outInfo.height, 360);
    assert.ok(outInfo.duration >= 2.7 && outInfo.duration <= 3.4, `Expected ~3.0s duration, got ${outInfo.duration}s`);
    assert.ok(outInfo.size > 10000, `Expected output size > 10KB, got ${outInfo.size}`);

    console.log(`   OK: Exported ${outInfo.width}x${outInfo.height} MP4 (${outInfo.duration.toFixed(2)}s, ${Math.round(outInfo.size / 1024)} KB)`);
    console.log('\nALL FFMPEG ENGINE TESTS PASSED!');
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
