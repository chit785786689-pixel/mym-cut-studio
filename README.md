# MYM Cut Studio — PC Desktop Video Editing Software

**MYM Cut Studio** သည် Windows နှင့် Linux PC များအတွက် Electron + FFmpeg ဖြင့် တည်ဆောက်ထားသော မြန်မာ + English တွဲဖက် Video Editing Software ဖြစ်ပါသည်။

## ပါဝင်သော Feature များ (Features)

- **Multi-clip Timeline (V1)**: ဗီဒီယိုဖိုင်များစွာ ထည့်ခြင်း၊ Trim (အစ/အဆုံးဖြတ်)၊ Split (`S` ခလုတ်ဖြင့် Playhead နေရာမှဖြတ်)၊ Duplicate၊ နေရာပြောင်းရွှေ့ခြင်း၊ Undo/Redo (`Ctrl+Z` / `Ctrl+Y`)
- **Text Overlays & Subtitles (T1)**: မြန်မာ Unicode + English စာသား/စာတန်းထိုးများ ထည့်ခြင်း၊ Canvas ပေါ်တွင် တိုက်ရိုက်ဆွဲရွှေ့ခြင်း၊ စာအရောင်/ဘောင်/နောက်ခံဘောက်စ်/Fade In-Out ချိန်ညှိခြင်း၊ **SRT Import & Export**
  *(Myanmar Unicode စာလုံးများ မပျက်စေရန် Export လုပ်ချိန်တွင် Chromium Canvas မှ transparent PNG အဖြစ် render လုပ်ပြီး FFmpeg ဖြင့် ထပ်ပေးပါသည်)*
- **Color & Filter Presets**: Original, Cinematic, Warm, Cool, Vintage, B&W, Vivid, Fade + Brightness, Contrast, Saturation, Gamma ချိန်ညှိခြင်းနှင့် ဗီဒီယိုအားလုံးသို့ တစ်ခါတည်း Apply လုပ်ခြင်း
- **Audio / BGM Track (A1)**: နောက်ခံသီချင်း/အသံဖိုင်များ (MP3, WAV, AAC, M4A, OGG) ထည့်ခြင်း၊ Waveform ကြည့်ခြင်း၊ Trim၊ Volume (0–200%)၊ Mute၊ Fade In/Out
- **Speed, Crop & Rotate**: အမြန်နှုန်း (`0.25x – 4.0x` အသံနှင့်အတူ ချိန်ညှိ)၊ Rotate (`90°` CW/CCW)၊ Flip H/V၊ Crop (Top/Bottom/Left/Right)၊ Aspect Ratio (`16:9`, `9:16`, `1:1`, `4:3`)
- **Native FFmpeg Export**: `MP4 (H.264 + AAC)`, `MKV`, `WebM (VP9 + Opus)`, `GIF` — 1080p / 720p / 480p / Vertical 9:16 / Square 1:1 နှင့် 24/30/60 FPS
- **Project Save/Load**: `.mymcut` ပရောဂျက်ဖိုင်အဖြစ် သိမ်းဆည်းပြီး ပြန်ဖွင့်နိုင်ခြင်း

---

## စတင်အသုံးပြုနည်း (Run Locally)

**လိုအပ်ချက်**: [Node.js 20+](https://nodejs.org/)

### Windows
`start-windows.bat` ကို Double-click နှိပ်ဖွင့်ပါ (သို့မဟုတ် Command Prompt / PowerShell တွင်):
```bash
npm install
npm start
```

### Linux
```bash
chmod +x start-linux.sh
./start-linux.sh
```

---

## Windows `.exe` / Linux `.AppImage` Installer ထုတ်နည်း

```bash
# Windows (.exe installer & portable)
npm run build:win

# Linux (.AppImage & .deb)
npm run build:linux
```

ထွက်လာမည့်ဖိုင်များကို `dist/` folder ထဲတွင် တွေ့နိုင်ပါသည်။ GitHub repository ပေါ်တင်ပါက `.github/workflows/build.yml` မှတစ်ဆင့် Windows နှင့် Linux installer များကို အလိုအလျောက် build ထုတ်နိုင်ပါသည်။

## Automated Engine Test

```bash
npm run test:engine
```
