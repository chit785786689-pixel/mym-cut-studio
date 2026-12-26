'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const rootDir = path.join(__dirname, '..');
const androidDir = path.join(rootDir, 'mobile', 'android');
const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
const buildGradlePath = path.join(androidDir, 'app', 'build.gradle');
const iconSrc = path.join(rootDir, 'build', 'icon.png');

if (!fs.existsSync(androidDir)) {
  console.error('Android project not found. Run `npx cap add android` inside mobile/ first.');
  process.exit(1);
}

// 1. Add Android permissions for Microphone (Voice-Over) & Media/Storage access
let manifest = fs.readFileSync(manifestPath, 'utf8');
const perms = [
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.READ_MEDIA_VIDEO',
  'android.permission.READ_MEDIA_AUDIO',
  'android.permission.READ_MEDIA_IMAGES',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE'
];

const missingPerms = perms
  .filter((p) => !manifest.includes(p))
  .map((p) => `    <uses-permission android:name="${p}" />`)
  .join('\n');

if (missingPerms) {
  manifest = manifest.replace('<application', `${missingPerms}\n\n    <application`);
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Updated AndroidManifest.xml with audio & media permissions.');
}

// 2. Bump versionCode and versionName in app/build.gradle
if (fs.existsSync(buildGradlePath)) {
  let gradle = fs.readFileSync(buildGradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, 'versionCode 130');
  gradle = gradle.replace(/versionName\s+"[^"]+"/, 'versionName "1.3.0"');
  fs.writeFileSync(buildGradlePath, gradle, 'utf8');
  console.log('Updated Android app/build.gradle to version 1.3.0 (130).');
}

// 3. Replace default Capacitor launcher icons with custom MYM Cut Studio icon across all densities
if (fs.existsSync(iconSrc)) {
  const densities = [
    ['mipmap-mdpi', 48],
    ['mipmap-hdpi', 72],
    ['mipmap-xhdpi', 96],
    ['mipmap-xxhdpi', 144],
    ['mipmap-xxxhdpi', 192]
  ];

  const pyScript = `
import os, sys
from PIL import Image
src = sys.argv[1]
res_dir = sys.argv[2]
img = Image.open(src).convert("RGBA")
for folder, size in [("mipmap-mdpi", 48), ("mipmap-hdpi", 72), ("mipmap-xhdpi", 96), ("mipmap-xxhdpi", 144), ("mipmap-xxxhdpi", 192)]:
    d = os.path.join(res_dir, folder)
    os.makedirs(d, exist_ok=True)
    resized = img.resize((size, size), Image.Resampling.LANCZOS)
    resized.save(os.path.join(d, "ic_launcher.png"), "PNG")
    resized.save(os.path.join(d, "ic_launcher_round.png"), "PNG")
    # Adaptive foreground (with safe padding)
    fg_size = int(size * 2.25)
    fg = Image.new("RGBA", (fg_size, fg_size), (20, 23, 27, 255))
    inner = int(fg_size * 0.68)
    icon_in = img.resize((inner, inner), Image.Resampling.LANCZOS)
    off = (fg_size - inner) // 2
    fg.paste(icon_in, (off, off), icon_in)
    fg.save(os.path.join(d, "ic_launcher_foreground.png"), "PNG")
print("Generated custom Android launcher icons across all mipmap densities.")
`;

  try {
    execFileSync('python3', ['-c', pyScript, iconSrc, resDir], { stdio: 'inherit' });
  } catch (err) {
    console.warn('Pillow icon resize failed, falling back to direct copy:', err.message);
    for (const [folder] of densities) {
      const d = path.join(resDir, folder);
      fs.mkdirSync(d, { recursive: true });
      fs.copyFileSync(iconSrc, path.join(d, 'ic_launcher.png'));
      fs.copyFileSync(iconSrc, path.join(d, 'ic_launcher_round.png'));
      fs.copyFileSync(iconSrc, path.join(d, 'ic_launcher_foreground.png'));
    }
  }

  // Set dark adaptive icon background color (#14171b)
  const bgColorXml = path.join(resDir, 'values', 'ic_launcher_background.xml');
  fs.mkdirSync(path.dirname(bgColorXml), { recursive: true });
  fs.writeFileSync(
    bgColorXml,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#14171B</color>\n</resources>\n`,
    'utf8'
  );
}
