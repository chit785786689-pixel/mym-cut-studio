/* MYM Cut Studio — Download Website Interactive Logic
   Handles OS auto-detection, Myanmar/English i18n, preview toggle,
   tabs, download toast feedback, and optional latest release sync. */

const REPO = "chit785786689-pixel/mym-cut-studio";
const DEFAULT_VERSION = "v1.3.0";

const RELEASES = {
  version: DEFAULT_VERSION,
  releaseUrl: `https://github.com/${REPO}/releases/tag/${DEFAULT_VERSION}`,
  androidApk: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/MYM-Cut-Studio-v1.3.0-Android.apk`,
    size: "4.0 MB",
    file: "MYM-Cut-Studio-v1.3.0-Android.apk"
  },
  winSetup: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/MYM.Cut.Studio.Setup.1.3.0.exe`,
    size: "186 MB",
    file: "MYM.Cut.Studio.Setup.1.3.0.exe"
  },
  winPortable: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/MYM.Cut.Studio.1.3.0.exe`,
    size: "186 MB",
    file: "MYM.Cut.Studio.1.3.0.exe"
  },
  linuxAppImage: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/MYM.Cut.Studio-1.3.0.AppImage`,
    size: "212 MB",
    file: "MYM.Cut.Studio-1.3.0.AppImage"
  },
  linuxDeb: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/mym-cut-studio_1.3.0_amd64.deb`,
    size: "142 MB",
    file: "mym-cut-studio_1.3.0_amd64.deb"
  }
};

const I18N = {
  my: {
    nav_download: "Download",
    nav_features: "လုပ်ဆောင်ချက်များ",
    nav_guide: "ထည့်သွင်းနည်း",
    nav_changelog: "ဗားရှင်းများ",
    header_cta: "အခမဲ့ Download",

    hero_kicker: "PC & Android Video Editor",
    hero_title: "မြန်မာစာ အပြည့်အဝထောက်ပံ့တဲ့ Video Editing Software",
    hero_subtitle:
      "MYM Cut Studio ဟာ Windows, Linux နဲ့ Android ဖုန်းတွေပေါ်မှာ Watermark မပါဘဲ အခမဲ့ Offline တည်းဖြတ်နိုင်တဲ့ Video Editor ဖြစ်ပါတယ်။",
    hero_all_platforms: "Platform အားလုံးကြည့်မယ်",
    meta_free: "၁၀၀% အခမဲ့",
    meta_watermark: "Watermark မပါဝင်ပါ",
    meta_offline: "Offline သုံးနိုင်",
    meta_myanmar: "မြန်မာ Unicode အပြည့်",

    preview_desktop_btn: "PC Desktop Studio",
    preview_mobile_btn: "Android Mobile App",
    preview_desktop_cap: "MYM Cut Studio — Windows / Linux Desktop",
    preview_mobile_cap: "MYM Cut Studio — Android Mobile Touch UI",

    dl_label: "Download v1.3.0",
    dl_title: "သင့်စက်နဲ့ ကိုက်ညီတဲ့ ဗားရှင်းကို ရွေးချယ် Download ဆွဲပါ",
    dl_desc:
      "ဖုန်းအတွက် APK ဖိုင်နဲ့ ကွန်ပျူတာအတွက် Windows / Linux Installer တွေကို တိုက်ရိုက် Download ဆွဲနိုင်ပါတယ်။",

    badge_recommended: "သင့်စက်အတွက်",
    badge_mobile: "Android 7.0+",
    badge_windows: "Windows 10 / 11",
    badge_linux: "Ubuntu / Debian",

    android_title: "Android Mobile",
    android_req: "Android 7.0 နှင့်အထက် ဖုန်းအားလုံး",
    android_n1: "CapCut စတိုင် ဖုန်းမျက်နှာပြင် (Touch UI)",
    android_n2: "ဖိုင်ဆိုဒ်သေး (4 MB) ဖြစ်လို့ ဒေါင်းလုဒ်မြန်ဆန်",
    android_n3: "Offline ဗီဒီယိုတည်းဖြတ်ပြီး WebM/MP4 ထုတ်နိုင်",
    btn_android_apk: "Android APK ဒေါင်းမယ်",

    win_title: "Windows PC (64-bit)",
    win_req: "Windows 10 / 11 (FFmpeg အသင့်ပါဝင်ပြီး)",
    win_n1: "Track 5 လိုင်း၊ Keyframe၊ Blur/Mosaic နဲ့ Green Screen",
    win_n2: "GPU Hardware Export (NVENC / QSV) ဖြင့် မြန်ဆန်",
    win_n3: "Setup Installer သို့မဟုတ် Install မလိုတဲ့ Portable ရွေးနိုင်",
    btn_win_setup: "Windows Setup (.exe)",
    btn_win_portable: "Portable ဗားရှင်း (.exe)",

    linux_title: "Linux PC (64-bit)",
    linux_req: "Ubuntu, Debian, Linux Mint နှင့် အခြား Distro များ",
    linux_n1: "AppImage ဖိုင်ဖြင့် Install မလိုဘဲ တန်းဖွင့်နိုင်",
    linux_n2: "Ubuntu / Debian အတွက် .deb Package အသင့်ပါ",
    linux_n3: "VAAPI Hardware Acceleration နှင့် Offline FFmpeg",
    btn_linux_appimage: "Linux AppImage",
    btn_linux_deb: "Debian / Ubuntu (.deb)",

    release_status: "နောက်ဆုံးထွက်ဗားရှင်း — အားလုံးစစ်ဆေးပြီးသား ဖိုင်အစစ်များ",
    release_all_link: "Release မှတ်တမ်းအပြည့်အစုံကြည့်မယ်",

    feat_label: "Features",
    feat_title: "Video တစ်ပုဒ်လုံးအတွက် လိုအပ်တဲ့ Tool အစုံအလင်",
    feat_desc:
      "TikTok, Reels, YouTube နဲ့ Facebook ဗီဒီယိုတွေကို ပရော်ဖက်ရှင်နယ်ကျကျ တည်းဖြတ်နိုင်အောင် ထည့်သွင်းပေးထားပါတယ်။",
    tab_editing: "Timeline & Editing",
    tab_text: "မြန်မာစာ & စတစ်ကာ",
    tab_fx: "Effects & Audio",
    tab_export: "Export & Mobile",

    f_e1_t: "Track 5 လိုင်း Multi-Track Timeline",
    f_e1_d: "V2 Overlay (PiP), V1 Main Video, FX/Mask, Text/Callout နဲ့ Audio Track တွေကို တစ်ပြိုင်နက် စီမံတည်းဖြတ်နိုင်ပါတယ်။",
    f_e2_t: "Keyframe Animation",
    f_e2_d: "Position, Scale နဲ့ Opacity တန်ဖိုးတွေကို အချိန်အလိုက် Keyframe ချပြီး ချောမွေ့တဲ့ Animation တွေ ဖန်တီးနိုင်ပါတယ်။",
    f_e3_t: "Split, Trim, Speed & Freeze Frame",
    f_e3_d: "0.25x Slow-Motion မှ 4x Fast-Forward အထိ အမြန်နှုန်းပြောင်းခြင်း၊ Freeze Frame ရိုက်ခြင်းနဲ့ Reverse ပြန်လှည့်ခြင်းများ ပြုလုပ်နိုင်ပါတယ်။",
    f_e4_t: "Undo / Redo & Auto-Snap",
    f_e4_d: "Clip တွေကို တိတိကျကျ ကပ်ပေးတဲ့ Magnetic Snap စနစ်နဲ့ အမှားပြန်ပြင်နိုင်တဲ့ Undo/Redo မှတ်တမ်း ပါဝင်ပါတယ်။",

    f_t1_t: "မြန်မာ Unicode စာလုံးမပျက်စေတဲ့စနစ်",
    f_t1_d: "Canvas Text-to-PNG နည်းပညာဖြင့် မြန်မာစာ ဝဆွဲ၊ ယပင့်၊ ရရစ် များ လုံးဝမကွဲဘဲ ကြည်လင်ပြတ်သားစွာ ထွက်ရှိပါတယ်။",
    f_t2_t: "Speech Bubbles & Callout Box",
    f_t2_d: "စကားပြောပူဖောင်း (Speech Bubble)၊ မြားပြ Callout နဲ့ Highlight Box တွေကို စိတ်ကြိုက်အရောင်ရွေး ထည့်နိုင်ပါတယ်။",
    f_t3_t: "SRT စာတန်းထိုး Import / Export",
    f_t3_d: "Subtitle စာတန်းထိုး .srt ဖိုင်တွေကို တိုက်ရိုက်သွင်းယူ တည်းဖြတ်ပြီး ပြန်ထုတ်နိုင်ပါတယ်။",
    f_t4_t: "Emoji & Sticker Overlay",
    f_t4_d: "ဗီဒီယိုပေါ်မှာ Emoji နဲ့ Sticker တွေကို နေရာ၊ အရွယ်အစားနဲ့ အချိန်အပိုင်းအခြား သတ်မှတ်ထည့်သွင်းနိုင်ပါတယ်။",

    f_x1_t: "9:16 TikTok / Reels Blur Background",
    f_x1_d: "အလျားလိုက်ဗီဒီယိုတွေကို TikTok/Reels 9:16 အချိုးပြောင်းတဲ့အခါ နောက်ခံအလှ Blur Background အလိုအလျောက် ဖန်တီးပေးပါတယ်။",
    f_x2_t: "Blur & Pixelate Mosaic Mask",
    f_x2_d: "မျက်နှာ၊ ကားနံပါတ် သို့မဟုတ် ဖုံးကွယ်လိုတဲ့ နေရာတွေကို Blur သို့မဟုတ် Mosaic ဖြင့် အလွယ်တကူ ဖုံးအုပ်နိုင်ပါတယ်။",
    f_x3_t: "Chroma Key (Green Screen) & Transitions",
    f_x3_d: "အစိမ်းရောင်နောက်ခံဖယ်ရှားခြင်း၊ Color Grading Preset များနဲ့ ဗီဒီယိုအကူးအပြောင်း Transition ၇ မျိုး ပါဝင်ပါတယ်။",
    f_x4_t: "Mic Voice-Over, 8 SFX & Audio Ducking",
    f_x4_d: "မိုက်ခရိုဖုန်းဖြင့် အသံတိုက်ရိုက်သွင်းနိုင်ပြီး အသင့်ပါ Sound Effects ၈ မျိုးနဲ့ နောက်ခံတေးသံ အလိုအလျောက်လျှော့ပေးတဲ့ Ducking ပါဝင်ပါတယ်။",

    f_m1_t: "GPU Hardware Export (1080p / 4K)",
    f_m1_d: "NVIDIA NVENC, Intel QSV နဲ့ Linux VAAPI တွေကို ထောက်ပံ့တာကြောင့် Export ထုတ်ချိန် သိသိသာသာ မြန်ဆန်ပါတယ်။",
    f_m2_t: "Offline အပြည့်အဝ အလုပ်လုပ်ခြင်း",
    f_m2_d: "အင်တာနက်မလိုဘဲ သင့်စက်ထဲမှာပဲ တည်းဖြတ်/Export ထုတ်တာကြောင့် ဗီဒီယိုဖိုင်တွေ လုံခြုံပြီး မြန်ဆန်ပါတယ်။",
    f_m3_t: "Watermark မရှိ၊ အကန့်အသတ်မရှိ",
    f_m3_d: "အခကြေးငွေပေးစရာမလိုဘဲ ဗီဒီယိုတိုင်းကို Watermark လုံးဝမပါဝင်ဘဲ အကြည်လင်ဆုံး ထုတ်ယူနိုင်ပါတယ်။",
    f_m4_t: "Android ဖုန်းအတွက် သီးသန့် Touch UI",
    f_m4_d: "ဖုန်းမျက်နှာပြင်သေးသေးပေါ်မှာ လက်မတစ်ချောင်းတည်းနဲ့ လွယ်ကူစွာသုံးနိုင်တဲ့ Bottom Toolbar နဲ့ Drawer စနစ် ပါဝင်ပါတယ်။",

    guide_label: "Install Guide",
    guide_title: "စက်ထဲသို့ အလွယ်တကူ ထည့်သွင်းနည်း",
    guide_desc: "Android ဖုန်းနဲ့ Windows / Linux ကွန်ပျူတာတွေအတွက် အဆင့် ၃ ဆင့်သာ လိုအပ်ပါတယ်။",
    gtab_android: "Android ဖုန်း",
    gtab_windows: "Windows PC",
    gtab_linux: "Linux PC",

    ga_1_t: "APK ဖိုင်ကို Download ဆွဲပါ",
    ga_1_d: "အပေါ်က \"Android APK ဒေါင်းမယ်\" ခလုတ်ကို နှိပ်ပြီး MYM-Cut-Studio-v1.3.0-Android.apk (4 MB) ကို ဒေါင်းလုဒ်ဆွဲပါ။",
    ga_2_t: "Unknown Apps ခွင့်ပြုချက်ဖွင့်ပါ",
    ga_2_d: "ဒေါင်းပြီးဖိုင်ကို နှိပ်တဲ့အခါ Settings ထဲမှာ \"Allow from this source\" (Install unknown apps) ကို တစ်ကြိမ်ဖွင့်ပေးပါ။",
    ga_3_t: "Install နှိပ်ပြီး စတင်အသုံးပြုပါ",
    ga_3_d: "Install ပြီးတာနဲ့ MYM Cut Studio App ကို ဖွင့်ပြီး ဖုန်းထဲက ဗီဒီယိုတွေကို တိုက်ရိုက်တည်းဖြတ်နိုင်ပါပြီ။",
    ga_tip: "Play Protect သတိပေးချက်ပေါ်လာပါက \"More details\" → \"Install anyway\" ကို ရွေးချယ်ပြီး ထည့်သွင်းနိုင်ပါတယ်။ (Open Source App ဖြစ်လို့ Play Store ပြင်ပမှ တိုက်ရိုက်ဖြန့်ဝေထားခြင်း ဖြစ်ပါသည်။)",

    gw_1_t: "Setup သို့မဟုတ် Portable ကို ဒေါင်းပါ",
    gw_1_d: "ပုံမှန် Install လုပ်လိုပါက Setup (.exe) ကို ရွေးပါ။ USB ထဲထည့်ပြီး Install မလိုဘဲ သုံးလိုပါက Portable (.exe) ကို ရွေးပါ။",
    gw_2_t: "SmartScreen ပေါ်လာလျှင် ကျော်ပါ",
    gw_2_d: "Windows Defender SmartScreen (\"Windows protected your PC\") ပေါ်လာပါက \"More info\" ကိုနှိပ်ပြီး \"Run anyway\" ကို နှိပ်ပါ။",
    gw_3_t: "FFmpeg အသင့်ပါပြီး တန်းသုံးနိုင်",
    gw_3_d: "အခြား Codec သို့မဟုတ် FFmpeg သီးသန့်ထည့်စရာမလိုဘဲ ဆော့ဝဲဖွင့်ပြီး ချက်ချင်း Video Edit လုပ်နိုင်ပါပြီ။",
    gw_tip: "Windows SmartScreen ပေါ်ရခြင်းမှာ အခမဲ့ Open Source ဆော့ဝဲဖြစ်ပြီး Commercial Code-Signing Certificate မဝယ်ထားသောကြောင့်သာ ဖြစ်ပါသည်။",

    gl_1_t: "AppImage သို့မဟုတ် .deb ကို ဒေါင်းပါ",
    gl_1_d: "မည်သည့် Linux Distro မဆို AppImage ကို သုံးနိုင်ပြီး Ubuntu/Debian များအတွက် .deb ဖိုင်ကို ရွေးချယ်နိုင်ပါတယ်။",
    gl_2_t: "Executable ခွင့်ပြုချက်ပေးပါ",
    gl_2_d: "AppImage အတွက် Terminal တွင် အောက်ပါအတိုင်း ခွင့်ပြုချက်ပေးပြီး ဖွင့်ပါ —",
    gl_3_t: ".deb Package ဖြင့် Install လုပ်လိုလျှင်",
    gl_3_d: "Ubuntu / Debian စနစ်များတွင် Terminal မှ တိုက်ရိုက်ထည့်သွင်းနိုင်ပါတယ် —",
    gl_tip: "AppImage ဖွင့်ရာတွင် Ubuntu 22.04/24.04 ၌ libfuse2 လိုအပ်ပါက sudo apt install libfuse2 ဖြင့် ထည့်သွင်းနိုင်ပါသည်။",

    cl_label: "Version History",
    cl_title: "ဗားရှင်းအလိုက် တိုးတက်ပြောင်းလဲမှုများ",
    cl_v13_tag: "လက်ရှိဗားရှင်း",
    cl_v13_desc: "Android Mobile App (.apk) အသစ်ထွက်ရှိခြင်း၊ CapCut စတိုင် Mobile Touch Layout၊ Bottom Drawer များနှင့် Offline ဖုန်း Export စနစ် ထည့်သွင်းခြင်း။",
    cl_v12_tag: "Pro Tools",
    cl_v12_desc: "Keyframe Animation၊ 9:16 Blur Background၊ Blur/Mosaic Mask၊ Speech Bubble Callouts၊ Freeze Frame၊ Audio Ducking၊ 8 SFX နှင့် GPU Hardware Export များ ထည့်သွင်းခြင်း။",
    cl_v11_tag: "Studio Upgrade",
    cl_v11_desc: "Multi-track Timeline၊ မြန်မာ Unicode Text-to-PNG Rendering၊ Green Screen Chroma Key၊ 7 Video Transitions၊ Voice-Over နှင့် Custom Logo ထည့်သွင်းခြင်း။",
    cl_v10_tag: "ပထမဆုံးဗားရှင်း",
    cl_v10_desc: "Electron + FFmpeg အခြေခံ Desktop Video Editor ကို Windows နှင့် Linux အတွက် စတင်မိတ်ဆက်ခြင်း။",

    footer_copy: "MYM Cut Studio · အခမဲ့ Open Source Video Editor (MIT License)",
    toast_started: "ဒေါင်းလုဒ် စတင်နေပါပြီ — "
  },

  en: {
    nav_download: "Download",
    nav_features: "Features",
    nav_guide: "Install Guide",
    nav_changelog: "Changelog",
    header_cta: "Free Download",

    hero_kicker: "PC & Android Video Editor",
    hero_title: "Free Offline Video Editor Built for Myanmar & Global Creators",
    hero_subtitle:
      "MYM Cut Studio runs on Windows, Linux, and Android with crisp Myanmar Unicode rendering, multi-track editing, and zero watermarks.",
    hero_all_platforms: "All Platforms",
    meta_free: "100% Free",
    meta_watermark: "No Watermark",
    meta_offline: "Works Offline",
    meta_myanmar: "Full Myanmar Unicode",

    preview_desktop_btn: "PC Desktop Studio",
    preview_mobile_btn: "Android Mobile App",
    preview_desktop_cap: "MYM Cut Studio — Windows / Linux Desktop",
    preview_mobile_cap: "MYM Cut Studio — Android Mobile Touch UI",

    dl_label: "Download v1.3.0",
    dl_title: "Choose the Right Installer for Your Device",
    dl_desc:
      "Direct downloads for Android mobile (.apk), Windows Setup & Portable (.exe), and Linux (.AppImage & .deb).",

    badge_recommended: "Detected OS",
    badge_mobile: "Android 7.0+",
    badge_windows: "Windows 10 / 11",
    badge_linux: "Ubuntu / Debian",

    android_title: "Android Mobile",
    android_req: "Android 7.0 and above",
    android_n1: "CapCut-style thumb-friendly mobile workspace",
    android_n2: "Lightweight 4 MB APK for fast mobile downloads",
    android_n3: "Offline video editing with WebM/MP4 export",
    btn_android_apk: "Download Android APK",

    win_title: "Windows PC (64-bit)",
    win_req: "Windows 10 / 11 with bundled FFmpeg",
    win_n1: "5-track timeline, Keyframes, Blur/Mosaic & Chroma Key",
    win_n2: "Fast GPU Hardware Export (NVENC / Intel QSV)",
    win_n3: "Available as Setup Installer or zero-install Portable",
    btn_win_setup: "Windows Setup (.exe)",
    btn_win_portable: "Portable Edition (.exe)",

    linux_title: "Linux PC (64-bit)",
    linux_req: "Ubuntu, Debian, Mint & modern 64-bit distros",
    linux_n1: "Run immediately via AppImage with no system install",
    linux_n2: "Native .deb package for Ubuntu and Debian",
    linux_n3: "VAAPI hardware acceleration & bundled FFmpeg",
    btn_linux_appimage: "Linux AppImage",
    btn_linux_deb: "Debian / Ubuntu (.deb)",

    release_status: "Latest verified build — Official direct downloads",
    release_all_link: "View full release notes",

    feat_label: "Features",
    feat_title: "Everything Needed to Cut, Style, and Export",
    feat_desc:
      "Designed for TikTok, Reels, YouTube, and Facebook creators who want fast desktop and mobile editing without subscriptions.",
    tab_editing: "Timeline & Editing",
    tab_text: "Myanmar Text & Stickers",
    tab_fx: "Effects & Audio",
    tab_export: "Export & Mobile",

    f_e1_t: "5-Track Multi-Track Timeline",
    f_e1_d: "Layer V2 PiP overlays, V1 main video, FX masks, text callouts, and dedicated audio tracks together.",
    f_e2_t: "Keyframe Animation",
    f_e2_d: "Animate position, scale, and opacity smoothly across time with visual timeline keyframes.",
    f_e3_t: "Split, Trim, Speed & Freeze Frame",
    f_e3_d: "Adjust speed from 0.25x slow motion to 4x timelapse, insert freeze frames, or reverse clips in one click.",
    f_e4_t: "Undo / Redo & Magnetic Auto-Snap",
    f_e4_d: "Snap clips cleanly to playhead and edges with full undo/redo history while editing.",

    f_t1_t: "Zero-Breakage Myanmar Unicode Text",
    f_t1_d: "Canvas text-to-PNG rendering preserves complex Myanmar script ligatures cleanly during FFmpeg export.",
    f_t2_t: "Speech Bubbles & Callout Boxes",
    f_t2_d: "Add customizable speech bubbles, directional callouts, and highlight captions directly on video.",
    f_t3_t: "SRT Subtitle Import & Export",
    f_t3_d: "Import existing .srt caption tracks, edit timings on the timeline, or export subtitles cleanly.",
    f_t4_t: "Emoji & Sticker Overlays",
    f_t4_d: "Place, scale, and time stickers and emoji layers directly over any scene.",

    f_x1_t: "9:16 TikTok & Reels Blur Background",
    f_x1_d: "Turn horizontal clips into vertical 9:16 videos with an automatic blurred fill background.",
    f_x2_t: "Blur & Pixelate Mosaic Mask",
    f_x2_d: "Hide faces, license plates, or private details using adjustable blur and pixelate masks.",
    f_x3_t: "Chroma Key (Green Screen) & Transitions",
    f_x3_d: "Remove green screens, apply color grading presets, and blend scenes with 7 built-in transitions.",
    f_x4_t: "Voice-Over, 8 Built-in SFX & Ducking",
    f_x4_d: "Record microphone voice-overs, drop in 8 sound effects, and auto-duck background music under speech.",

    f_m1_t: "GPU Hardware Export (1080p / 4K)",
    f_m1_d: "Accelerate renders with NVIDIA NVENC, Intel QSV, and Linux VAAPI hardware encoders.",
    f_m2_t: "100% Offline Processing",
    f_m2_d: "Every edit and export stays locally on your machine — no cloud uploads or internet required.",
    f_m3_t: "Free Forever, Zero Watermarks",
    f_m3_d: "No paywalls, no export limits, and no forced watermarks on your exported videos.",
    f_m4_t: "Dedicated Android Touch Workspace",
    f_m4_d: "Mobile-first bottom toolbars, slide-up editing drawers, and touch-friendly timeline controls.",

    guide_label: "Install Guide",
    guide_title: "Quick 3-Step Installation",
    guide_desc: "Simple setup instructions for Android phones, Windows PCs, and Linux desktops.",
    gtab_android: "Android",
    gtab_windows: "Windows",
    gtab_linux: "Linux",

    ga_1_t: "Download the APK file",
    ga_1_d: "Tap \"Download Android APK\" above to save MYM-Cut-Studio-v1.3.0-Android.apk (4 MB) to your phone.",
    ga_2_t: "Allow unknown app installation",
    ga_2_d: "Open the downloaded APK and enable \"Allow from this source\" when prompted by Android.",
    ga_3_t: "Install and start editing",
    ga_3_d: "Tap Install, launch MYM Cut Studio, and pick clips directly from your phone gallery.",
    ga_tip: "If Google Play Protect displays a warning, tap \"More details\" → \"Install anyway\". This happens because the open-source APK is distributed directly outside the Play Store.",

    gw_1_t: "Download Setup or Portable",
    gw_1_d: "Choose Setup (.exe) for standard installation with Start Menu shortcuts, or Portable (.exe) to run without installing.",
    gw_2_t: "Bypass Windows SmartScreen",
    gw_2_d: "If Windows shows \"Windows protected your PC\", click \"More info\" and then click \"Run anyway\".",
    gw_3_t: "Ready with FFmpeg bundled",
    gw_3_d: "No extra codecs or FFmpeg setup required — launch MYM Cut Studio and start editing right away.",
    gw_tip: "SmartScreen appears only because this free open-source release is not signed with a paid commercial code-signing certificate.",

    gl_1_t: "Download AppImage or .deb",
    gl_1_d: "AppImage runs on almost any 64-bit Linux distro; choose .deb for native Ubuntu/Debian installation.",
    gl_2_t: "Make AppImage executable",
    gl_2_d: "Run the following commands in your terminal to launch the AppImage:",
    gl_3_t: "Or install the .deb package",
    gl_3_d: "On Ubuntu or Debian, install directly with dpkg:",
    gl_tip: "On Ubuntu 22.04/24.04, if AppImage requires FUSE, install it once with: sudo apt install libfuse2",

    cl_label: "Version History",
    cl_title: "Release Changelog",
    cl_v13_tag: "Latest",
    cl_v13_desc: "Launched native Android Mobile App (.apk) with CapCut-style mobile touch layout, slide-up drawers, and offline mobile export.",
    cl_v12_tag: "Pro Tools",
    cl_v12_desc: "Added Keyframe Animation, 9:16 Blurred Background, Blur/Mosaic Mask, Speech Bubble Callouts, Freeze Frame, Audio Ducking, 8 SFX, and GPU Hardware Export.",
    cl_v11_tag: "Studio Upgrade",
    cl_v11_desc: "Introduced Multi-track Timeline, Myanmar Unicode Text-to-PNG rendering, Chroma Key Green Screen, 7 Video Transitions, Voice-Over, and custom logo.",
    cl_v10_tag: "Initial Release",
    cl_v10_desc: "First Electron + FFmpeg desktop video editor build for Windows and Linux.",

    footer_copy: "MYM Cut Studio · Free Open Source Video Editor (MIT License)",
    toast_started: "Download started — "
  }
};

let currentLang = "my";
let detectedOS = "windows";
let toastTimer = null;

function detectPlatform() {
  const ua = (navigator.userAgent || "").toLowerCase();
  const platform = (navigator.platform || "").toLowerCase();
  if (ua.includes("android")) return "android";
  if (ua.includes("linux") && !ua.includes("android")) return "linux";
  if (ua.includes("win") || platform.includes("win")) return "windows";
  return "windows";
}

function getHeroCTAInfo(os, lang) {
  if (os === "android") {
    return {
      href: RELEASES.androidApk.url,
      label: lang === "my" ? "Android APK ဒေါင်းမယ်" : "Download for Android",
      sub: `${RELEASES.version} · ${RELEASES.androidApk.size}`,
      file: RELEASES.androidApk.file
    };
  }
  if (os === "linux") {
    return {
      href: RELEASES.linuxAppImage.url,
      label: lang === "my" ? "Linux AppImage ဒေါင်းမယ်" : "Download for Linux",
      sub: `${RELEASES.version} · ${RELEASES.linuxAppImage.size}`,
      file: RELEASES.linuxAppImage.file
    };
  }
  return {
    href: RELEASES.winSetup.url,
    label: lang === "my" ? "Windows အတွက် ဒေါင်းမယ်" : "Download for Windows",
    sub: `${RELEASES.version} · ${RELEASES.winSetup.size}`,
    file: RELEASES.winSetup.file
  };
}

function applyLanguage(lang) {
  currentLang = lang;
  const dict = I18N[lang] || I18N.my;
  document.documentElement.lang = lang === "my" ? "my" : "en";

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (dict[key]) {
      el.textContent = dict[key];
    }
  });

  // Update language buttons
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    const isActive = btn.dataset.lang === lang;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });

  // Update smart hero download button
  const cta = getHeroCTAInfo(detectedOS, lang);
  const heroBtn = document.getElementById("hero-primary-download");
  if (heroBtn) {
    heroBtn.href = cta.href;
    heroBtn.dataset.filename = cta.file;
    const labelEl = heroBtn.querySelector(".btn-label");
    const subEl = heroBtn.querySelector(".btn-sub");
    if (labelEl) labelEl.textContent = cta.label;
    if (subEl) subEl.textContent = cta.sub;
  }

  // Update recommended card badge text
  updateRecommendedCard(detectedOS);
}

function updateRecommendedCard(os) {
  const dict = I18N[currentLang];
  const cards = {
    android: { el: document.getElementById("card-android"), fallbackKey: "badge_mobile" },
    windows: { el: document.getElementById("card-windows"), fallbackKey: "badge_windows" },
    linux: { el: document.getElementById("card-linux"), fallbackKey: "badge_linux" }
  };

  Object.entries(cards).forEach(([key, item]) => {
    if (!item.el) return;
    const isMatch = key === os;
    item.el.classList.toggle("recommended", isMatch);
    const badge = item.el.querySelector(".platform-badge");
    if (badge) {
      badge.textContent = isMatch ? dict.badge_recommended : dict[item.fallbackKey];
    }
  });
}

function bindDownloadLinks() {
  const linkMap = {
    "dl-android-apk": RELEASES.androidApk,
    "dl-win-setup": RELEASES.winSetup,
    "dl-win-portable": RELEASES.winPortable,
    "dl-linux-appimage": RELEASES.linuxAppImage,
    "dl-linux-deb": RELEASES.linuxDeb
  };

  Object.entries(linkMap).forEach(([id, info]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.href = info.url;
    el.dataset.filename = info.file;
    const sizeEl = el.querySelector(".dl-size");
    if (sizeEl) sizeEl.textContent = info.size;
  });

  const relLink = document.getElementById("release-notes-link");
  if (relLink) relLink.href = RELEASES.releaseUrl;

  document.querySelectorAll(".version-text").forEach((el) => {
    el.textContent = RELEASES.version;
  });
}

function showToast(filename) {
  const toast = document.getElementById("download-toast");
  if (!toast) return;
  toast.textContent = `${I18N[currentLang].toast_started}${filename}`;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 4200);
}

function initTabs(groupAttr, panelPrefix) {
  const buttons = document.querySelectorAll(`[data-${groupAttr}]`);
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute(`data-${groupAttr}`);
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll(`[data-${panelPrefix}]`).forEach((panel) => {
        panel.hidden = panel.getAttribute(`data-${panelPrefix}`) !== target;
      });
    });
  });
}

function initPreviewSwitcher() {
  const deskBtn = document.getElementById("preview-btn-desktop");
  const mobBtn = document.getElementById("preview-btn-mobile");
  const deskPane = document.getElementById("preview-desktop");
  const mobPane = document.getElementById("preview-mobile");
  const caption = document.getElementById("preview-caption");

  function setMode(mode) {
    const isDesktop = mode === "desktop";
    if (deskPane) deskPane.hidden = !isDesktop;
    if (mobPane) mobPane.hidden = isDesktop;
    if (deskBtn) deskBtn.classList.toggle("active", isDesktop);
    if (mobBtn) mobBtn.classList.toggle("active", !isDesktop);
    if (caption) {
      caption.setAttribute(
        "data-i18n",
        isDesktop ? "preview_desktop_cap" : "preview_mobile_cap"
      );
      caption.textContent = I18N[currentLang][isDesktop ? "preview_desktop_cap" : "preview_mobile_cap"];
    }
  }

  deskBtn?.addEventListener("click", () => setMode("desktop"));
  mobBtn?.addEventListener("click", () => setMode("mobile"));

  // Default to mobile preview if visitor is on Android
  if (detectedOS === "android") {
    setMode("mobile");
  }
}

async function syncLatestRelease() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !data.tag_name || !Array.isArray(data.assets)) return;

    RELEASES.version = data.tag_name;
    RELEASES.releaseUrl = data.html_url || RELEASES.releaseUrl;

    const fmtSize = (bytes) => {
      if (!bytes) return "";
      const mb = bytes / (1024 * 1024);
      return mb < 10 ? `${mb.toFixed(1)} MB` : `${Math.round(mb)} MB`;
    };

    for (const asset of data.assets) {
      const name = asset.name || "";
      const url = asset.browser_download_url;
      if (!url) continue;
      if (name.endsWith(".apk")) {
        RELEASES.androidApk = { url, size: fmtSize(asset.size), file: name };
      } else if (name.includes("Setup") && name.endsWith(".exe")) {
        RELEASES.winSetup = { url, size: fmtSize(asset.size), file: name };
      } else if (name.endsWith(".exe")) {
        RELEASES.winPortable = { url, size: fmtSize(asset.size), file: name };
      } else if (name.endsWith(".AppImage")) {
        RELEASES.linuxAppImage = { url, size: fmtSize(asset.size), file: name };
      } else if (name.endsWith(".deb")) {
        RELEASES.linuxDeb = { url, size: fmtSize(asset.size), file: name };
      }
    }

    bindDownloadLinks();
    applyLanguage(currentLang);
  } catch (_) {
    // Silent fallback to hardcoded v1.3.0 links
  }
}

document.addEventListener("DOMContentLoaded", () => {
  detectedOS = detectPlatform();
  bindDownloadLinks();
  initPreviewSwitcher();
  initTabs("feat-tab", "feat-panel");
  initTabs("guide-tab", "guide-panel");

  // Auto-select matching install guide tab for visitor's OS
  const matchingGuideTab = document.querySelector(`[data-guide-tab="${detectedOS}"]`);
  if (matchingGuideTab) matchingGuideTab.click();

  // Language switcher
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyLanguage(btn.dataset.lang));
  });

  // Download click feedback
  document.querySelectorAll("[data-download-track]").forEach((link) => {
    link.addEventListener("click", () => {
      const fname = link.dataset.filename || "MYM Cut Studio";
      showToast(fname);
    });
  });

  applyLanguage("my");
  syncLatestRelease();
});
