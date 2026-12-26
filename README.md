# MYM Cut Studio v1.2.0 — PC Desktop Video Editing Software

**MYM Cut Studio** သည် Windows နှင့် Linux PC များအတွက် Electron + FFmpeg ဖြင့် တည်ဆောက်ထားသော မြန်မာ + English တွဲဖက် **CapCut-Style Pro Desktop Video Editor** ဖြစ်ပါသည်။ (100% Free, Offline, Watermark မပါ)

## ပါဝင်သော Feature များ (v1.2.0 — CapCut-Style Pro Pack)

- **5-Track Timeline (`T1`, `O1`, `V1`, `A1`, `A2`)**: Multi-clip Trim, Split (`S`), Freeze Frame (`F`), Reverse, Drag-to-Reorder, Magnetic Snap (`🧲`), Undo/Redo, Auto-Save
- **Keyframe Zoom & Pan (Ken Burns)**: Zoom In/Out, Pan Left/Right, Custom Start/End Zoom & Focus Point
- **9:16 Auto-Blur Background & Split Screen**: 16:9 ဗီဒီယိုကို TikTok/Reels/Shorts (9:16) ပြောင်းလျှင် နောက်ခံ Blur ဖြည့်ပေးခြင်း + 2-Video Split Screen (Left/Right, Top/Bottom)
- **Callouts, Arrows & Stickers (O1)**: Arrow (မြှားပြ), Highlight Box, Circle Ring, Subscribe Badge, Like Badge + Canvas drag & rotate
- **Video Effects & Stabilization**: Vignette, Sharpen, Film Grain, RGB Glitch, Camera Shake, Video Stabilization (`deshake`) + 8 Transitions (`xfade`) + 8 Color Filter Presets
- **Overlay FX (O1)**: Logo/Photo Watermark, Blur & Mosaic Privacy Box, Green Screen (Chroma Key)
- **Text & Subtitles (T1)**: Myanmar Unicode + English, Fonts (*Noto Sans Myanmar, Padauk, Pyidaungsu, Poppins, Inter, Georgia, JetBrains Mono*), Animations (*Fade, Slide Up, Pop In, Typewriter*), SRT Import/Export
- **Pro Audio Suite (A1 BGM + A2 Voice/SFX)**:
  - **Audio Detach** (V1 မှ A2 သို့ အသံခွဲထုတ်)
  - **Auto-Ducking** (စကားပြောချိန် BGM အသံအလိုအလျောက်လျှော့ `sidechaincompress`)
  - **Voice Changer** (*Deep, Chipmunk, Robot, Echo*) + **Audio EQ** (*Voice Clarity, Bass+, Loudnorm*) + **Noise Reduction** (`afftdn`)
  - **Voice-Over Mic Recorder** + **Built-in Sound Effects** (*Click, Pop, Whoosh, Ding, Chime*)
- **Creator Export Suite**: **Thumbnail Snapshot (`📷`)**, **GPU Hardware Acceleration** auto-detect (NVIDIA NVENC / Intel QSV / AMD AMF → CPU fallback), One-Click Platform Presets (*YouTube 1080p60, TikTok/Reels 9:16, Facebook HD, Telegram Compact*)

## စတင်အသုံးပြုနည်း
- **Windows**: GitHub Releases မှ `MYM.Cut.Studio.Setup.1.2.0.exe` သို့မဟုတ် Portable `.exe` ကို ဒေါင်းလုဒ်ဆွဲဖွင့်ပါ။
- **Run from Source**: `npm install && npm start`
- **Build Installers**: `npm run build:win` / `npm run build:linux`
- **Test Engine**: `npm run test:engine`
