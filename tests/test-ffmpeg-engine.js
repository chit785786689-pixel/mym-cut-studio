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

  console.log('2. Testing atempo & noise reduction filter builders...');
  assert.strictEqual(engine.buildAtempoChain(1.0), null);
  assert.strictEqual(engine.buildAtempoChain(0.25), 'atempo=0.5,atempo=0.5');
  assert.strictEqual(engine.buildAtempoChain(4.0), 'atempo=2.0,atempo=2');
  assert.strictEqual(engine.buildAtempoChain(1.5), 'atempo=1.5');
  assert.strictEqual(engine.buildNoiseReductionFilter('none'), null);
  assert.ok(engine.buildNoiseReductionFilter('medium').includes('afftdn'));
  console.log('   OK: filter helpers verified.');

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mymcut-v11-test-'));
  try {
    const { ffmpeg } = engine.getBinaryPaths();
    const vid1 = path.join(workDir, 'clip1.mp4');
    const vid2 = path.join(workDir, 'clip2.mp4');
    const greenVid = path.join(workDir, 'greenscreen.mp4');
    const bgm = path.join(workDir, 'bgm.wav');
    const overlayPng = path.join(workDir, 'text_overlay.png');
    const logoPng = path.join(__dirname, '..', 'build', 'icon.png');
    const outMp4 = path.join(workDir, 'exported_v11.mp4');

    assert.strictEqual(fs.existsSync(logoPng), true, 'Custom build/icon.png must exist');

    console.log('3. Generating synthetic test media (videos, green screen, audio, text PNG)...');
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

    // Synthetic green-screen video with red button in center
    execFileSync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', 'color=c=0x00ff00:s=320x180:d=2:r=30',
      '-vf', 'drawbox=x=80:y=50:w=160:h=80:color=red:t=fill',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', greenVid
    ], { stdio: 'ignore' });

    execFileSync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=5', bgm
    ], { stdio: 'ignore' });

    execFileSync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', 'color=c=black@0.0:s=640x360,format=rgba',
      '-vf', 'drawbox=x=120:y=280:w=400:h=50:color=orange@0.85:t=fill',
      '-frames:v', '1', overlayPng
    ], { stdio: 'ignore' });

    console.log('4. Testing probeMedia on video, audio, and logo image...');
    const info1 = await engine.probeMedia(vid1);
    assert.strictEqual(info1.hasVideo, true);
    assert.strictEqual(info1.hasAudio, true);
    const imgInfo = await engine.probeMedia(logoPng);
    assert.strictEqual(imgInfo.isImage, true);
    const thumb = await engine.extractThumbnail(vid1, 0.5);
    assert.ok(thumb && thumb.startsWith('data:image/png;base64,'));
    const peaks = await engine.extractWaveformPeaks(bgm, 40);
    assert.strictEqual(peaks.length, 40);
    console.log('   OK: probe, image detection, thumbnail, and waveform passed.');

    console.log('5. Running full v1.1 export (xfade transitions + freeze frame + reverse + blur + mosaic + logo + chroma key + animated text + noise reduction)...');
    let lastPct = 0;
    const job = engine.runExport(
      {
        videoClips: [
          {
            filePath: vid1,
            inPoint: 0.2,
            outPoint: 2.2, // 2.0s @ 1.0x
            duration: 3.0,
            speed: 1.0,
            reverse: false,
            isFreezeFrame: false,
            transition: { type: 'slideleft', duration: 0.5 },
            rotation: 0,
            flipH: false,
            flipV: false,
            crop: { top: 4, bottom: 4, left: 4, right: 4 },
            filter: { preset: 'cinematic', brightness: 4, contrast: 8, saturation: 108, gamma: 1.0 },
            volume: 0.9,
            mute: false,
            noiseReduction: 'medium',
            hasAudio: true
          },
          {
            filePath: vid1,
            inPoint: 0,
            outPoint: 3.0,
            duration: 3.0,
            isFreezeFrame: true,
            freezeFrameAt: 1.0,
            freezeDuration: 1.5, // 1.5s freeze
            transition: { type: 'fadeblack', duration: 0.4 },
            rotation: 0,
            flipH: false,
            flipV: false,
            crop: { top: 0, bottom: 0, left: 0, right: 0 },
            filter: { preset: 'none', brightness: 0, contrast: 0, saturation: 100, gamma: 1.0 },
            volume: 0,
            mute: true,
            hasAudio: false
          },
          {
            filePath: vid2,
            inPoint: 0.5,
            outPoint: 2.0, // 1.5s reversed
            duration: 3.0,
            speed: 1.0,
            reverse: true,
            isFreezeFrame: false,
            transition: { type: 'none', duration: 0.5 },
            rotation: 0,
            flipH: true,
            flipV: false,
            crop: { top: 0, bottom: 0, left: 0, right: 0 },
            filter: { preset: 'warm', brightness: 0, contrast: 0, saturation: 100, gamma: 1.0 },
            volume: 0.8,
            mute: false,
            noiseReduction: 'none',
            hasAudio: true
          }
        ],
        visualOverlays: [
          {
            type: 'blur',
            mode: 'blur',
            strength: 18,
            x: 25,
            y: 30,
            width: 24,
            height: 20,
            start: 0.2,
            end: 2.0
          },
          {
            type: 'blur',
            mode: 'mosaic',
            strength: 16,
            x: 75,
            y: 70,
            width: 24,
            height: 20,
            start: 1.0,
            end: 3.5
          },
          {
            type: 'image',
            filePath: logoPng,
            x: 88,
            y: 14,
            scale: 16,
            opacity: 0.9,
            start: 0,
            end: 4.0
          },
          {
            type: 'chroma',
            filePath: greenVid,
            inPoint: 0,
            start: 0.5,
            end: 2.2,
            x: 50,
            y: 78,
            scale: 35,
            chromaEnabled: true,
            keyColor: '#00ff00',
            similarity: 0.28,
            blend: 0.12,
            volume: 0,
            mute: true,
            hasAudio: false
          }
        ],
        audioClips: [
          {
            filePath: bgm,
            startTime: 0.3,
            inPoint: 0,
            outPoint: 3.5,
            duration: 5.0,
            volume: 0.35,
            mute: false,
            noiseReduction: 'high',
            fadeIn: 0.3,
            fadeOut: 0.4
          }
        ],
        overlays: [
          {
            pngPath: overlayPng,
            start: 0.2,
            end: 1.8,
            animation: 'slideup',
            fadeIn: 0.2,
            fadeOut: 0.2
          },
          {
            pngPath: overlayPng,
            start: 2.0,
            end: 3.6,
            animation: 'pop',
            fadeIn: 0.15,
            fadeOut: 0.15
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
    // Expected duration: 2.0 + 1.5 - 0.5 (slideleft) + 1.5 - 0.4 (fadeblack) = 4.1s
    assert.strictEqual(outInfo.hasVideo, true);
    assert.strictEqual(outInfo.hasAudio, true);
    assert.strictEqual(outInfo.width, 640);
    assert.strictEqual(outInfo.height, 360);
    assert.ok(outInfo.duration >= 3.8 && outInfo.duration <= 4.5, `Expected ~4.1s duration, got ${outInfo.duration}s`);
    assert.ok(outInfo.size > 15000, `Expected output size > 15KB, got ${outInfo.size}`);

    console.log(`   OK: Exported v1.1 ${outInfo.width}x${outInfo.height} MP4 (${outInfo.duration.toFixed(2)}s, ${Math.round(outInfo.size / 1024)} KB)`);
    console.log('\nALL v1.1 FFMPEG ENGINE TESTS PASSED!');
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
