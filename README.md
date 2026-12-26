# MYM Cut Studio v1.1.0 — PC Desktop Video Editing Software

**MYM Cut Studio** သည် Windows နှင့် Linux PC များအတွက် Electron + FFmpeg ဖြင့် တည်ဆောက်ထားသော မြန်မာ + English တွဲဖက် Video Editing Software ဖြစ်ပါသည်။

## ပါဝင်သော Feature များ (v1.1.0)

- **Multi-clip Timeline (V1)**: ဗီဒီယိုဖိုင်များစွာ ထည့်ခြင်း၊ Trim၊ Split (`S`)၊ **Drag-to-Reorder**၊ **Freeze Frame (`F`)**၊ **Reverse Video/Audio**၊ **Magnetic Snap (`🧲`)**၊ Undo/Redo (`Ctrl+Z` / `Ctrl+Y`)
- **Transitions (ကလစ်အကူးအပြောင်း)**: Crossfade, Fade to Black, Dissolve, Slide Left/Right, Wipe Left, Zoom In (`xfade` + `acrossfade`)
- **Overlay Track (O1 — FX / Logo / Green Screen)**:
  - **Logo / Watermark & Photo Overlay**: PNG/JPG ပုံများကို Opacity, Scale, Corner presets နှင့် Canvas drag position ဖြင့် ထပ်တင်ခြင်း
  - **Blur & Mosaic Privacy Box**: Password, Email, မျက်နှာ စသည်တို့ကို Gaussian Blur သို့မဟုတ် Mosaic Pixelate ဖြင့် ဝါးခြင်း
  - **Green Screen (Chroma Key)**: အစိမ်း/အပြာ နောက်ခံ ဗီဒီယိုများကို နောက်ခံဖျက်၍ ထပ်ထည့်ခြင်း (`colorkey`)
- **Text Overlays & Subtitles (T1)**: မြန်မာ Unicode + English စာသား/စာတန်းထိုးများ၊ **Animations** (*Fade, Slide Up, Pop In, Typewriter*)၊ **Fonts** (*Noto Sans Myanmar, Padauk, Pyidaungsu, Poppins, Inter, Georgia, JetBrains Mono*)၊ Shadow/BG Box/Stroke နှင့် **SRT Import & Export**
- **Audio & Voice-Over (A1)**:
  - **🎙 Record Voice-Over**: PC Microphone ဖြင့် အသံတိုက်ရိုက်သွင်းပြီး A1 track ထဲ တန်းထည့်ခြင်း
  - **Audio Noise Reduction**: ဆူညံသံ/လေသံ ဖယ်ရှားပေးသည့် `afftdn` + `highpass/lowpass` filter (V1 နှင့် A1 နှစ်ခုလုံးတွင်)
  - BGM Waveform, Trim, Volume (0–200%), Mute, Fade In/Out
- **Color & Filters**: 8 Presets (`Original`, `Cinematic`, `Warm`, `Cool`, `Vintage`, `B&W`, `Vivid`, `Fade`) + Brightness, Contrast, Saturation, Gamma + Apply to All Clips
- **Speed, Crop & Rotate**: `0.25x – 4.0x` Speed (audio sync), Rotate (`±90°`), Flip H/V, Crop, Aspect Ratio (`16:9`, `9:16`, `1:1`, `4:3`)
- **Native FFmpeg Export & Auto-Save**: `MP4 (H.264 + AAC)`, `MKV`, `WebM`, `GIF` (1080p / 720p / 480p / 9:16 / 1:1), `.mymcut` Project Save/Open, **Auto-Save & Restore**, နှင့် Custom App Icon

## စတင်အသုံးပြုနည်း

- **Windows**: GitHub Releases မှ `MYM.Cut.Studio.Setup.1.1.0.exe` (သို့မဟုတ် Portable `.exe`) ကို ဒေါင်းလုဒ်ဆွဲဖွင့်ပါ။
- **Run from Source**: `npm install && npm start`
- **Build Installers**: `npm run build:win` / `npm run build:linux`
- **Test Engine**: `npm run test:engine`
