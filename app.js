/* MYM Cut Studio — Download Website Interactive Logic
   Handles OS auto-detection, Myanmar/English i18n, preview toggle,
   tabs, download toast feedback, and optional latest release sync. */

const REPO = "chit785786689-pixel/mym-cut-studio";
const DEFAULT_VERSION = "v2.0.0";

const RELEASES = {
  version: DEFAULT_VERSION,
  releaseUrl: `https://github.com/${REPO}/releases/tag/${DEFAULT_VERSION}`,
  androidApk: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/MYM-Cut-Studio-v2.0.0-Android.apk`,
    size: "4.0 MB",
    file: "MYM-Cut-Studio-v2.0.0-Android.apk"
  },
  winSetup: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/MYM.Cut.Studio.Setup.2.0.0.exe`,
    size: "186 MB",
    file: "MYM.Cut.Studio.Setup.2.0.0.exe"
  },
  winPortable: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/MYM.Cut.Studio.2.0.0.exe`,
    size: "186 MB",
    file: "MYM.Cut.Studio.2.0.0.exe"
  },
  linuxAppImage: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/MYM.Cut.Studio-2.0.0.AppImage`,
    size: "212 MB",
    file: "MYM.Cut.Studio-2.0.0.AppImage"
  },
  linuxDeb: {
    url: `https://github.com/${REPO}/releases/download/${DEFAULT_VERSION}/mym-cut-studio_2.0.0_amd64.deb`,
    size: "142 MB",
    file: "mym-cut-studio_2.0.0_amd64.deb"
  }
};

const I18N = {
  my: {
    nav_download: "Download",
    nav_features: "လုပ်ဆောင်ချက်များ",
    nav_guide: "ထည့်သွင်းနည်း",
    nav_changelog: "ဗားရှင်းများ",
    header_cta: "အခမဲ့ Download",

    hero_kicker: "v2.0 Pro · PC & Android Video Editor",
    hero_title: "Premiere Pro စတိုင် မြန်မာစာ အပြည့်အဝထောက်ပံ့တဲ့ Video Editor",
    hero_subtitle:
      "MYM Cut Studio v2.0 Pro ဟာ Lumetri Color + .cube LUT, Adjustment Layer, 3-Band EQ, 4K Proxy နဲ့ Watermark မပါဘဲ Windows, Linux, Android မှာ အခမဲ့ Offline သုံးနိုင်တဲ့ Video Editor ဖြစ်ပါတယ်။",
    hero_all_platforms: "Platform အားလုံးကြည့်မယ်",
    meta_free: "၁၀၀% အခမဲ့",
    meta_watermark: "Watermark မပါဝင်ပါ",
    meta_offline: "Offline သုံးနိုင်",
    meta_myanmar: "မြန်မာ Unicode အပြည့်",

    preview_desktop_btn: "PC Desktop v2.0 Pro",
    preview_mobile_btn: "Android Mobile App",
    preview_desktop_cap: "MYM Cut Studio v2.0 Pro — Lumetri Scope & Premiere Workflow",
    preview_mobile_cap: "MYM Cut Studio v2.0 — Android Mobile Touch UI",

    dl_label: "Download v2.0.0 Pro",
    dl_title: "သင့်စက်နဲ့ ကိုက်ညီတဲ့ v2.0.0 Pro ဗားရှင်းကို Download ဆွဲပါ",
    dl_desc:
      "ဖုန်းအတွက် APK ဖိုင်နဲ့ ကွန်ပျူတာအတွက် Windows / Linux Installer တွေကို တိုက်ရိုက် Download ဆွဲနိုင်ပါတယ်။",

    badge_recommended: "သင့်စက်အတွက်",
    badge_mobile: "Android 7.0+",
    badge_windows: "Windows 10 / 11",
    badge_linux: "Ubuntu / Debian",

    android_title: "Android Mobile",
    android_req: "Android 7.0 နှင့်အထက် ဖုန်းအားလုံး",
    android_n1: "CapCut စတိုင် ဖုန်းမျက်နှာပြင် + Lumetri Color & Mixer",
    android_n2: "ဖိုင်ဆိုဒ်သေး (4 MB) ဖြစ်လို့ ဒေါင်းလုဒ်မြန်ဆန်",
    android_n3: "Offline ဗီဒီယိုတည်းဖြတ်ပြီး WebM/MP4 ထုတ်နိုင်",
    btn_android_apk: "Android APK ဒေါင်းမယ်",

    win_title: "Windows PC (64-bit)",
    win_req: "Windows 10 / 11 (FFmpeg အသင့်ပါဝင်ပြီး)",
    win_n1: "Lumetri Color + .cube LUT + RGB Scope + Adjustment Layer",
    win_n2: "Razor (C), J/K/L Shuttle, Ripple Delete, 4K Proxy & ProRes/HEVC",
    win_n3: "Setup Installer သို့မဟုတ် Install မလိုတဲ့ Portable ရွေးနိုင်",
    btn_win_setup: "Windows Setup (.exe)",
    btn_win_portable: "Portable ဗားရှင်း (.exe)",

    linux_title: "Linux PC (64-bit)",
    linux_req: "Ubuntu, Debian, Linux Mint နှင့် အခြား Distro များ",
    linux_n1: "AppImage ဖိုင်ဖြင့် Install မလိုဘဲ တန်းဖွင့်နိုင်",
    linux_n2: "Ubuntu / Debian အတွက် .deb Package အသင့်ပါ",
    linux_n3: "4K Proxy, ProRes/HEVC, VAAPI GPU & Offline FFmpeg",
    btn_linux_appimage: "Linux AppImage",
    btn_linux_deb: "Debian / Ubuntu (.deb)",

    release_status: "နောက်ဆုံးထွက် v2.0.0 Pro — အားလုံးစစ်ဆေးပြီးသား ဖိုင်အစစ်များ",
    release_all_link: "Release မှတ်တမ်းအပြည့်အစုံကြည့်မယ်",

    feat_label: "v2.0 Pro Features",
    feat_title: "Premiere Pro စတိုင် Pro Editing Tool အစုံအလင်",
    feat_desc:
      "TikTok, Reels, YouTube နဲ့ Professional ဗီဒီယိုတွေကို အခကြေးငွေမလိုဘဲ Offline တည်းဖြတ်နိုင်အောင် ထည့်သွင်းပေးထားပါတယ်။",
    tab_editing: "Premiere Timeline",
    tab_text: "မြန်မာစာ & စတစ်ကာ",
    tab_fx: "Lumetri Color & Audio",
    tab_export: "4K Proxy & Pro Export",

    f_e1_t: "Select (V), Razor Cut (C) & Ripple Delete",
    f_e1_d: "Premiere Pro စတိုင် C နှိပ်ပြီး ဗီဒီယိုပေါ် တိုက်ရိုက်ဖြတ်ခြင်း၊ Shift+Del ဖြင့် ကွက်လပ်ပြန်ကပ်ခြင်းနဲ့ Track Lock/Mute/Solo ပါဝင်ပါတယ်။",
    f_e2_t: "J/K/L Shuttle, Work Area (I/O) & Markers (M)",
    f_e2_d: "J/K/L ဖြင့် နောက်ပြန်/ရပ်/အမြန် (2x/4x) ကြည့်ရှုခြင်း၊ I/O Work Area မှတ်ပြီး အပိုင်းလိုက် Export ထုတ်ခြင်းနဲ့ Timeline Marker ချနိုင်ပါတယ်။",
    f_e3_t: "Adjustment Layer (Global Color & FX)",
    f_e3_d: "O1 Track ပေါ် Adjustment Layer တစ်ခုထည့်ပြီး Color Grading / LUT / Vignette ချိန်လိုက်တာနဲ့ အောက်က V1 Clip အားလုံး တစ်ပြိုင်နက်ပြောင်းပါတယ်။",
    f_e4_t: "Keyframe Zoom/Pan, Speed, Freeze & Reverse",
    f_e4_d: "0.25x–4x အမြန်နှုန်း၊ Keyframe Zoom/Pan၊ 3s Freeze Frame၊ Reverse နဲ့ Magnetic Auto-Snap စနစ်အပြည့်အစုံ ပါဝင်ပါတယ်။",

    f_t1_t: "မြန်မာ Unicode စာလုံးမပျက်စေတဲ့စနစ်",
    f_t1_d: "Canvas Text-to-PNG နည်းပညာဖြင့် မြန်မာစာ ဝဆွဲ၊ ယပင့်၊ ရရစ် များ လုံးဝမကွဲဘဲ ကြည်လင်ပြတ်သားစွာ ထွက်ရှိပါတယ်။",
    f_t2_t: "Speech Bubbles & Callout Box",
    f_t2_d: "စကားပြောပူဖောင်း (Speech Bubble)၊ မြားပြ Callout နဲ့ Highlight Box တွေကို စိတ်ကြိုက်အရောင်ရွေး ထည့်နိုင်ပါတယ်။",
    f_t3_t: "SRT စာတန်းထိုး Import / Export",
    f_t3_d: "Subtitle စာတန်းထိုး .srt ဖိုင်တွေကို တိုက်ရိုက်သွင်းယူ တည်းဖြတ်ပြီး ပြန်ထုတ်နိုင်ပါတယ်။",
    f_t4_t: "Emoji & Sticker Overlay",
    f_t4_d: "ဗီဒီယိုပေါ်မှာ Emoji နဲ့ Sticker တွေကို နေရာ၊ အရွယ်အစားနဲ့ အချိန်အပိုင်းအခြား သတ်မှတ်ထည့်သွင်းနိုင်ပါတယ်။",

    f_x1_t: "Lumetri Color + .cube 3D LUT + RGB Scope",
    f_x1_d: "Exposure, Highlights, Shadows, Temperature, Tint ချိန်ညှိခြင်း၊ ပြင်ပ .cube LUT ဖိုင်များ သွင်းသုံးခြင်းနဲ့ Live RGB Histogram Scope ပါဝင်ပါတယ်။",
    f_x2_t: "Pro Audio Mixer: 3-Band EQ, Pan & VU Meter",
    f_x2_d: "Bass/Mid/Treble Parametric EQ (-12 to +12 dB), Stereo Pan (L/R), Live VU Meter, Noise Reduction, Voice-Over နဲ့ Auto-Ducking ပါဝင်ပါတယ်။",
    f_x3_t: "9:16 Blur BG, Mosaic Mask & Green Screen",
    f_x3_d: "TikTok 9:16 Blur Background၊ မျက်နှာဝါး Blur/Mosaic Mask၊ Chroma Key Green Screen နဲ့ Transition ၇ မျိုး ပါဝင်ပါတယ်။",
    f_x4_t: "8 Built-in SFX & Audio Ducking",
    f_x4_d: "မိုက်ခရိုဖုန်းဖြင့် အသံတိုက်ရိုက်သွင်းနိုင်ပြီး အသင့်ပါ Sound Effects များနဲ့ နောက်ခံတေးသံ အလိုအလျောက်လျှော့ပေးတဲ့ Ducking ပါဝင်ပါတယ်။",

    f_m1_t: "4K Proxy Mode (720p Smooth Editing)",
    f_m1_d: "4K ဖိုင်ကြီးတွေကို 720p Proxy နဲ့ မထစ်ဘဲ ချောချောမွေ့မွေ့ တည်းဖြတ်ပြီး Export ထုတ်မှ မူရင်း 4K ဖိုင်အကြည်နဲ့ ထုတ်ပေးပါတယ်။",
    f_m2_t: "4K UHD, HEVC (H.265), ProRes 422 & MP3/WAV",
    f_m2_d: "H.264/H.265 (HEVC), Apple ProRes 422 LT (.mov), MP3/WAV Audio-Only, Target Bitrate (Mbps) နဲ့ Work Area Range Export ပါဝင်ပါတယ်။",
    f_m3_t: "Watermark မရှိ၊ အကန့်အသတ်မရှိ Offline",
    f_m3_d: "အခကြေးငွေပေးစရာမလိုဘဲ အင်တာနက်မလို ဗီဒီယိုတိုင်းကို Watermark လုံးဝမပါဝင်ဘဲ အကြည်လင်ဆုံး ထုတ်ယူနိုင်ပါတယ်။",
    f_m4_t: "Android ဖုန်းအတွက် သီးသန့် Touch UI",
    f_m4_d: "ဖုန်းမျက်နှာပြင်သေးသေးပေါ်မှာ Lumetri Color, Audio Mixer နဲ့ Timeline တွေကို လွယ်ကူစွာသုံးနိုင်ပါတယ်။",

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
    cl_v20_tag: "လက်ရှိ Pro ဗားရှင်း",
    cl_v20_desc: "Premiere Pro စတိုင် Lumetri Color + .cube 3D LUT + Live RGB Histogram Scope၊ Adjustment Layer၊ Select (V) / Razor (C) Tool၊ J/K/L Shuttle၊ In/Out Work Area၊ Timeline Markers၊ Ripple Delete၊ Track Lock/Mute/Solo၊ 3-Band EQ + Pan၊ 4K 720p Proxy နဲ့ ProRes / HEVC / MP3 / WAV Export များ ထည့်သွင်းခြင်း။",
    cl_v13_tag: "Android App",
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

    hero_kicker: "v2.0 Pro · PC & Android Video Editor",
    hero_title: "Premiere-Style Free Offline Video Editor for Myanmar & Global Creators",
    hero_subtitle:
      "MYM Cut Studio v2.0 Pro brings Lumetri Color + .cube 3D LUTs, Live RGB Scopes, Adjustment Layers, 4K Proxy Mode, 3-Band EQ, and crisp Myanmar Unicode to Windows, Linux, and Android.",
    hero_all_platforms: "All Platforms",
    meta_free: "100% Free",
    meta_watermark: "No Watermark",
    meta_offline: "Works Offline",
    meta_myanmar: "Full Myanmar Unicode",

    preview_desktop_btn: "PC Desktop v2.0 Pro",
    preview_mobile_btn: "Android Mobile App",
    preview_desktop_cap: "MYM Cut Studio v2.0 Pro — Lumetri Scope & Premiere Workflow",
    preview_mobile_cap: "MYM Cut Studio v2.0 — Android Mobile Touch UI",

    dl_label: "Download v2.0.0 Pro",
    dl_title: "Choose the Right v2.0.0 Pro Installer for Your Device",
    dl_desc:
      "Direct downloads for Android mobile (.apk), Windows Setup & Portable (.exe), and Linux (.AppImage & .deb).",

    badge_recommended: "Detected OS",
    badge_mobile: "Android 7.0+",
    badge_windows: "Windows 10 / 11",
    badge_linux: "Ubuntu / Debian",

    android_title: "Android Mobile",
    android_req: "Android 7.0 and above",
    android_n1: "CapCut-style thumb-friendly workspace + Lumetri Color & Mixer",
    android_n2: "Lightweight 4 MB APK for fast mobile downloads",
    android_n3: "Offline video editing with WebM/MP4 export",
    btn_android_apk: "Download Android APK",

    win_title: "Windows PC (64-bit)",
    win_req: "Windows 10 / 11 with bundled FFmpeg",
    win_n1: "Lumetri Color + .cube 3D LUT + RGB Scope + Adjustment Layers",
    win_n2: "Razor (C), J/K/L Shuttle, Ripple Delete, 4K Proxy & ProRes/HEVC",
    win_n3: "Available as Setup Installer or zero-install Portable",
    btn_win_setup: "Windows Setup (.exe)",
    btn_win_portable: "Portable Edition (.exe)",

    linux_title: "Linux PC (64-bit)",
    linux_req: "Ubuntu, Debian, Mint & modern 64-bit distros",
    linux_n1: "Run immediately via AppImage with no system install",
    linux_n2: "Native .deb package for Ubuntu and Debian",
    linux_n3: "4K Proxy, ProRes/HEVC, VAAPI GPU & bundled FFmpeg",
    btn_linux_appimage: "Linux AppImage",
    btn_linux_deb: "Debian / Ubuntu (.deb)",

    release_status: "Latest verified v2.0.0 Pro build — Official direct downloads",
    release_all_link: "View full release notes",

    feat_label: "v2.0 Pro Features",
    feat_title: "Premiere-Style Pro Editing Tools Without Subscriptions",
    feat_desc:
      "Built for YouTube, TikTok, Reels, and pro creators who want fast offline desktop and mobile editing.",
    tab_editing: "Premiere Timeline",
    tab_text: "Myanmar Text & Stickers",
    tab_fx: "Lumetri Color & Audio",
    tab_export: "4K Proxy & Pro Export",

    f_e1_t: "Select (V), Razor Cut (C) & Ripple Delete",
    f_e1_d: "Cut clips directly on the timeline with Razor (C), close gaps automatically with Shift+Delete, and Lock/Mute/Solo any track.",
    f_e2_t: "J/K/L Shuttle, Work Area (I/O) & Markers (M)",
    f_e2_d: "Shuttle playback at -2x to 4x with J/K/L, mark Sequence In/Out work areas for range export, and place clickable timeline markers.",
    f_e3_t: "Adjustment Layers (Global Grade & FX)",
    f_e3_d: "Place an Adjustment Layer on O1 to apply Lumetri Color, 3D LUTs, and Vignette/Sharpen across all clips underneath.",
    f_e4_t: "Keyframe Zoom/Pan, Speed, Freeze & Reverse",
    f_e4_d: "Animate Ken Burns zoom/pan, adjust speed 0.25x–4x, insert freeze frames, reverse clips, and snap magnetically.",

    f_t1_t: "Zero-Breakage Myanmar Unicode Text",
    f_t1_d: "Canvas text-to-PNG rendering preserves complex Myanmar script ligatures cleanly during FFmpeg export.",
    f_t2_t: "Speech Bubbles & Callout Boxes",
    f_t2_d: "Add customizable speech bubbles, directional callouts, and highlight captions directly on video.",
    f_t3_t: "SRT Subtitle Import & Export",
    f_t3_d: "Import existing .srt caption tracks, edit timings on the timeline, or export subtitles cleanly.",
    f_t4_t: "Emoji & Sticker Overlays",
    f_t4_d: "Place, scale, and time stickers and emoji layers directly over any scene.",

    f_x1_t: "Lumetri Color + .cube 3D LUT + Live RGB Scope",
    f_x1_d: "Grade Exposure, Highlights, Shadows, Temperature, and Tint, load external .cube LUTs, and monitor a live RGB Histogram Scope.",
    f_x2_t: "Pro Audio Mixer: 3-Band EQ, Pan & VU Meter",
    f_x2_d: "Shape audio with Bass/Mid/Treble EQ (-12 to +12 dB), Stereo Pan, Live VU Meter, Noise Reduction, Voice-Over, and Auto-Duck.",
    f_x3_t: "9:16 Blur BG, Mosaic Mask & Green Screen",
    f_x3_d: "Auto-blurred 9:16 vertical backgrounds, privacy Blur/Mosaic masks, Chroma Key green screen, and 7 transitions.",
    f_x4_t: "Voice-Over, Built-in SFX & Auto-Ducking",
    f_x4_d: "Record mic voice-overs, drop in built-in sound effects, and auto-duck background music under speech.",

    f_m1_t: "4K Proxy Mode (720p Smooth Editing)",
    f_m1_d: "Generate 720p fast-seek editing proxies for heavy 4K clips while always exporting from your full-resolution originals.",
    f_m2_t: "4K UHD, HEVC (H.265), ProRes 422 & MP3/WAV",
    f_m2_d: "Export 4K H.265/HEVC, Apple ProRes 422 LT (.mov), MP3/WAV audio-only, custom Target Bitrate (Mbps), or Work Area In-to-Out.",
    f_m3_t: "Free Forever, Offline & Zero Watermarks",
    f_m3_d: "No paywalls, no cloud uploads, no export limits, and zero forced watermarks.",
    f_m4_t: "Dedicated Android Touch Workspace",
    f_m4_d: "Mobile-first bottom toolbars for Lumetri Color, Audio Mixer, and touch-friendly timeline editing.",

    guide_label: "Install Guide",
    guide_title: "Quick 3-Step Installation",
    guide_desc: "Simple setup instructions for Android phones, Windows PCs, and Linux desktops.",
    gtab_android: "Android",
    gtab_windows: "Windows",
    gtab_linux: "Linux",

    ga_1_t: "Download the APK file",
    ga_1_d: "Tap \"Download Android APK\" above to save MYM-Cut-Studio-v2.0.0-Android.apk (4 MB) to your phone.",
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
    cl_v20_tag: "Latest Pro",
    cl_v20_desc: "Premiere Pro workflow upgrade: Lumetri Color + .cube 3D LUT + Live RGB Histogram Scope, Adjustment Layers, Select (V) & Razor (C) tools, J/K/L Shuttle, In/Out Work Area, Markers, Ripple Delete, Track Lock/Mute/Solo, 3-Band EQ & Pan, 4K Proxy Mode, and ProRes/HEVC/MP3/WAV Export.",
    cl_v13_tag: "Android App",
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
