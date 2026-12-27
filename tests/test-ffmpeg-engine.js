'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');
const { execFileSync } = require('child_process');
const engine = require('../src/ffmpeg-engine');
const sfxGen = require('../src/sfx-generator');

async function main() {
  console.log('1. Checking FFmpeg & GPU encoder detection...');
  const status = await engine.checkFfmpegAvailable();
  assert.strictEqual(status.available, true, `FFmpeg not available: ${status.error}`);
  assert.ok(status.gpu && status.gpu.codec, 'GPU info should be returned');
  console.log(`   OK: ${status.version} | Encoder: ${status.gpu.label}`);

  console.log('2. Testing filter builders (atempo, noise reduction, voice effects, EQ)...');
  assert.strictEqual(engine.buildAtempoChain(0.25), 'atempo=0.5,atempo=0.5');
  assert.strictEqual(engine.buildAtempoChain(4.0), 'atempo=2.0,atempo=2');
  assert.ok(engine.buildNoiseReductionFilter('medium').includes('afftdn'));
  assert.ok(engine.buildVoiceEffectFilter('deep').includes('asetrate'));
  assert.ok(engine.buildVoiceEffectFilter('chipmunk').includes('asetrate'));
  assert.ok(engine.buildVoiceEffectFilter('robot').includes('vibrato'));
  assert.ok(engine.buildAudioEqFilter('voice').includes('equalizer'));
  assert.ok(engine.buildAudioEqFilter('loudnorm').includes('loudnorm'));
  console.log('   OK: all audio filter helpers passed.');

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mymcut-v12-test-'));
  try {
    console.log('3. Testing built-in offline SFX WAV synthesizer...');
    const sfxDir = path.join(workDir, 'sfx');
    let dingPath = null;
    for (const id of sfxGen.SFX_LIST) {
      const info = sfxGen.ensureSfxFile(id, sfxDir);
      assert.strictEqual(fs.existsSync(info.filePath), true, `SFX ${id} must exist`);
      const probed = await engine.probeMedia(info.filePath);
      assert.strictEqual(probed.hasAudio, true, `SFX ${id} must be valid audio`);
      if (id === 'ding') dingPath = info.filePath;
    }
    console.log(`   OK: generated & probed all ${sfxGen.SFX_LIST.length} built-in SFX WAV files.`);

    const { ffmpeg } = engine.getBinaryPaths();
    const vid1 = path.join(workDir, 'clip1.mp4');
    const vid2 = path.join(workDir, 'clip2.mp4');
    const bgm = path.join(workDir, 'bgm.wav');
    const overlayPng = path.join(workDir, 'text_overlay.png');
    const logoPng = path.join(__dirname, '..', 'build', 'icon.png');
    const outMp4 = path.join(workDir, 'exported_v12_vertical.mp4');

    console.log('4. Generating synthetic test media...');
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
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=5', bgm
    ], { stdio: 'ignore' });

    execFileSync(ffmpeg, [
      '-y', '-f', 'lavfi', '-i', 'color=c=black@0.0:s=360x640,format=rgba',
      '-vf', 'drawbox=x=40:y=500:w=280:h=50:color=orange@0.9:t=fill',
      '-frames:v', '1', overlayPng
    ], { stdio: 'ignore' });

    console.log('5. Running full v1.2 export (9:16 Blur BG + Keyframe Zoom/Pan + Video FX/Stabilize + Split Screen + Auto-Duck BGM + Voice FX + EQ + SFX + Transitions + Blur + Logo + Text)...');
    let lastPct = 0;
    const job = engine.runExport(
      {
        videoClips: [
          {
            filePath: vid1,
            inPoint: 0.2,
            outPoint: 2.2, // 2.0s
            duration: 3.0,
            speed: 1.0,
            reverse: false,
            isFreezeFrame: false,
            kenBurns: { enabled: true, startZoom: 1.0, endZoom: 1.35, startX: 50, startY: 50, endX: 65, endY: 45 },
            fx: { vignette: true, sharpen: true, grain: true, glitch: true, shake: true, stabilize: true },
            transition: { type: 'slideleft', duration: 0.4 },
            rotation: 0,
            flipH: false,
            flipV: false,
            crop: { top: 0, bottom: 0, left: 0, right: 0 },
            filter: { preset: 'cinematic', brightness: 0, contrast: 5, saturation: 105, gamma: 1.0 },
            volume: 1.0,
            mute: false,
            noiseReduction: 'medium',
            voiceEffect: 'deep',
            audioEq: 'voice',
            hasAudio: true
          },
          {
            filePath: vid2,
            inPoint: 0.5,
            outPoint: 2.0, // 1.5s reversed
            duration: 3.0,
            speed: 1.0,
            reverse: true,
            isFreezeFrame: false,
            kenBurns: { enabled: false },
            fx: { vignette: false, sharpen: false, grain: false, glitch: false, shake: false, stabilize: false },
            transition: { type: 'none', duration: 0.4 },
            rotation: 0,
            flipH: false,
            flipV: false,
            crop: { top: 0, bottom: 0, left: 0, right: 0 },
            filter: { preset: 'warm', brightness: 0, contrast: 0, saturation: 100, gamma: 1.0 },
            volume: 0.9,
            mute: false,
            noiseReduction: 'none',
            voiceEffect: 'none',
            audioEq: 'loudnorm',
            hasAudio: true
          }
        ],
        visualOverlays: [
          {
            type: 'blur',
            mode: 'blur',
            strength: 14,
            x: 50,
            y: 20,
            width: 35,
            height: 15,
            start: 0.2,
            end: 1.5
          },
          {
            type: 'image',
            filePath: logoPng,
            x: 84,
            y: 10,
            scale: 18,
            opacity: 0.9,
            start: 0,
            end: 3.0
          },
          {
            type: 'chroma',
            layout: 'split-tb',
            filePath: vid2,
            inPoint: 0,
            start: 1.8,
            end: 2.9,
            volume: 0,
            mute: true,
            hasAudio: false
          }
        ],
        audioClips: [
          {
            filePath: bgm,
            startTime: 0,
            inPoint: 0,
            outPoint: 3.1,
            duration: 5.0,
            volume: 0.5,
            mute: false,
            autoDuck: true,
            noiseReduction: 'none',
            voiceEffect: 'none',
            audioEq: 'bass',
            fadeIn: 0.2,
            fadeOut: 0.3
          },
          {
            filePath: dingPath,
            startTime: 0.6,
            inPoint: 0,
            outPoint: 0.75,
            duration: 0.75,
            volume: 0.9,
            mute: false,
            autoDuck: false,
            noiseReduction: 'none',
            voiceEffect: 'echo',
            audioEq: 'none',
            fadeIn: 0,
            fadeOut: 0.05
          }
        ],
        overlays: [
          {
            pngPath: overlayPng,
            start: 0.3,
            end: 2.5,
            animation: 'pop',
            fadeIn: 0.2,
            fadeOut: 0.2
          }
        ],
        output: {
          filePath: outMp4,
          width: 360,
          height: 640,
          fps: 30,
          format: 'mp4',
          crf: 23,
          bgMode: 'blur',
          hwAccel: 'auto'
        }
      },
      (prog) => { lastPct = prog.percent; }
    );

    const res = await job.promise;
    assert.strictEqual(fs.existsSync(outMp4), true, 'Exported v1.2 MP4 must exist');
    assert.strictEqual(lastPct, 100, 'Progress should reach 100%');

    const outInfo = await engine.probeMedia(outMp4);
    // Expected: 2.0 + 1.5 - 0.4 = 3.1s
    assert.strictEqual(outInfo.hasVideo, true);
    assert.strictEqual(outInfo.hasAudio, true);
    assert.strictEqual(outInfo.width, 360);
    assert.strictEqual(outInfo.height, 640);
    assert.ok(outInfo.duration >= 2.8 && outInfo.duration <= 3.5, `Expected ~3.1s duration, got ${outInfo.duration}s`);
    assert.ok(outInfo.size > 15000, `Expected output size > 15KB, got ${outInfo.size}`);

    console.log(`   OK: Exported v1.2 ${outInfo.width}x${outInfo.height} Vertical MP4 (${outInfo.duration.toFixed(2)}s, ${Math.round(outInfo.size / 1024)} KB, encoder=${res.encoder})`);

    // --- v2.0 Pro Edition Tests ---
    console.log('6. Testing v2.0 Pro features (3D .cube LUT + Lumetri + Adjustment Layer + 3-Band EQ + Pan + Work Area Range + Proxy + ProRes MOV + MP3)...');
    assert.ok(engine.buildCustom3BandEqFilter({ bass: 4, mid: -2, treble: 3 }).includes('equalizer=f=120'));
    assert.strictEqual(engine.buildAudioPanFilter(-50), 'stereotools=balance_out=-0.500');

    // Create synthetic 2x2x2 warm identity .cube 3D LUT
    const cubeLutPath = path.join(workDir, 'warm_test.cube');
    fs.writeFileSync(
      cubeLutPath,
      [
        'TITLE "Test Warm LUT"',
        'LUT_3D_SIZE 2',
        '0.0 0.0 0.0',
        '1.0 0.0 0.0',
        '0.0 1.0 0.0',
        '1.0 1.0 0.0',
        '0.0 0.0 1.0',
        '1.0 0.0 1.0',
        '0.0 1.0 1.0',
        '1.0 0.95 0.90'
      ].join('\n'),
      'utf8'
    );

    // 6a. Test 720p Proxy generation
    const proxyPath = await engine.generateProxy(vid1, path.join(workDir, 'proxies'));
    assert.strictEqual(fs.existsSync(proxyPath), true, 'Proxy MP4 must be generated');
    const proxyInfo = await engine.probeMedia(proxyPath);
    assert.strictEqual(proxyInfo.hasVideo, true);
    console.log(`   OK: Generated 720p Proxy (${proxyInfo.width}x${proxyInfo.height}, ${Math.round(proxyInfo.size / 1024)} KB)`);

    // 6b. Test Lumetri + .cube LUT + Adjustment Layer + 3-Band EQ + Pan + Work Area Range + ProRes MOV
    const outProRes = path.join(workDir, 'pro_master.mov');
    const proJob = engine.runExport({
      videoClips: [
        {
          filePath: vid1, inPoint: 0, outPoint: 2.5, duration: 3.0, speed: 1.0,
          filter: { preset: 'none', exposure: 0.25, brightness: 5, contrast: 10, highlights: 15, shadows: -10, temperature: 20, tint: -5, saturation: 110, gamma: 1.0, lutPath: cubeLutPath },
          volume: 1.0, mute: false, pan: -25, eq3: { bass: 3, mid: 0, treble: 2 }, hasAudio: true
        }
      ],
      visualOverlays: [
        {
          type: 'adjustment',
          start: 0.2,
          end: 2.0,
          filter: { preset: 'cinematic', exposure: -0.1, temperature: 15, contrast: 8, saturation: 95 },
          fx: { vignette: true, sharpen: true }
        }
      ],
      audioClips: [
        {
          filePath: bgm, startTime: 0, inPoint: 0, outPoint: 2.5, duration: 5.0,
          volume: 0.4, mute: false, pan: 35, eq3: { bass: -3, mid: 2, treble: 1 }, fadeIn: 0.1, fadeOut: 0.1
        }
      ],
      overlays: [],
      output: {
        filePath: outProRes, width: 640, height: 360, fps: 30, format: 'mov', crf: 18,
        rangeStart: 0.5, rangeEnd: 1.8 // Expected 1.3s Work Area trim
      }
    });
    await proJob.promise;
    const proInfo = await engine.probeMedia(outProRes);
    assert.strictEqual(proInfo.hasVideo, true);
    assert.strictEqual(proInfo.hasAudio, true);
    assert.ok(proInfo.duration >= 1.1 && proInfo.duration <= 1.55, `Expected ~1.3s Work Area duration, got ${proInfo.duration}s`);
    console.log(`   OK: Exported ProRes 422 LT MOV with LUT + Adjustment Layer + Work Area (${proInfo.duration.toFixed(2)}s, ${Math.round(proInfo.size / 1024)} KB)`);

    // 6c. Test MP3 Audio-Only Export
    const outMp3 = path.join(workDir, 'pro_audio.mp3');
    const mp3Job = engine.runExport({
      videoClips: [{ filePath: vid1, inPoint: 0, outPoint: 1.5, duration: 3.0, speed: 1.0, volume: 1.0, mute: false, hasAudio: true }],
      visualOverlays: [],
      audioClips: [],
      overlays: [],
      output: { filePath: outMp3, width: 640, height: 360, fps: 30, format: 'mp3' }
    });
    await mp3Job.promise;
    const mp3Info = await engine.probeMedia(outMp3);
    assert.strictEqual(mp3Info.hasAudio, true);
    assert.strictEqual(mp3Info.hasVideo, false);
    console.log(`   OK: Exported MP3 320k Audio-Only (${mp3Info.duration.toFixed(2)}s, ${Math.round(mp3Info.size / 1024)} KB)`);

    console.log('\nALL v2.0 PRO FFMPEG ENGINE TESTS PASSED!');
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
