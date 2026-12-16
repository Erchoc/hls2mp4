const dict = {
  en: {
    nav_features: 'Features',
    nav_how: 'How it works',
    nav_dl: 'Download',
    tag: '🍡 HLS → MP4 · Lossless · iOS & Android',
    h1: 'Paste an m3u8,<br>get a <em>squishy</em> MP4',
    lead: 'Copy a public m3u8 link from any page, paste it into Mochi and it downloads. No transcoding, no quality loss. Then rename, play, open elsewhere, or send it to your NAS.',
    cta_ios: ' iOS TestFlight',
    cta_apk: '🤖 Download Android APK',
    m1: '🔒 Local only, no account',
    m2: '✨ Lossless remux',
    m3: '🗄️ WebDAV to NAS',
    p_clip: 'm3u8 link on clipboard',
    p_paste: 'Paste link',
    f_title: 'Tiny round features, all useful',
    f1t: 'Lossless MP4',
    f1p: 'Remuxes TS / fMP4 segments directly. No re-encoding — video and audio stay bit-for-bit.',
    f2t: 'Copy & it knows',
    f2p: 'm3u8 on your clipboard? Mochi spots it, then shows duration, segments and qualities.',
    f3t: 'Multiple qualities',
    f3p: 'Master playlists are expanded for you. Pick 1080p or a data-friendly 480p.',
    f4t: 'Easy library',
    f4p: 'Rename, play, copy the source link or delete — in a soft, rounded list.',
    f5t: 'Open in other apps',
    f5p: 'One tap to the system share sheet: VLC, Infuse, Files, cloud drives…',
    f6t: 'Straight to NAS',
    f6p: 'Set a WebDAV URL once. Synology, QNAP, Alist, UGREEN — one tap to send.',
    h_title: 'Three steps to eat a video',
    s1t: 'Copy',
    s1p: 'Find the .m3u8 public URL on any web page and copy it.',
    s2t: 'Paste',
    s2p: 'Open Mochi, tap “Paste link”, pick a quality and go.',
    s3t: 'Enjoy',
    s3p: 'Rename, play, share — or drop it onto your NAS.',
    d_title: 'Take a Mochi home',
    d_p: 'Free, ad-free, ready to install. Scan with your phone or tap a button below.',
    ios_t: 'iPhone / iPad',
    ios_btn: 'Install via TestFlight',
    ios_hint: 'Install Apple TestFlight from the App Store first, then tap or scan to install v1.0.0.',
    apk_t: 'Android Direct APK',
    apk_btn: 'Download APK',
    apk_hint: 'Universal v1.0.0 APK. Download and tap to install directly — no Play Store required.',
    d_note: 'Only for public videos you have the right to save. DRM / encrypted streams are not supported.',
    footer_src: 'Open Source',
  },
};

const base = {};
document.querySelectorAll('[data-i18n],[data-i18n-html]').forEach((e) => {
  const k = e.dataset.i18n || e.dataset.i18nHtml;
  base[k] = e.innerHTML;
});
let lang = localStorage.lang || ((navigator.language || '').startsWith('zh') ? 'zh' : 'en');
function apply() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i18n],[data-i18n-html]').forEach((e) => {
    const k = e.dataset.i18n || e.dataset.i18nHtml;
    e.innerHTML = lang === 'zh' ? base[k] : (dict.en[k] ?? base[k]);
  });
  document.getElementById('lang').textContent = lang === 'zh' ? 'EN' : '中文';
}
document.getElementById('lang').onclick = () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  localStorage.lang = lang;
  apply();
};
apply();

let n = 0;
const bar = document.getElementById('demo-bar');
const txt = document.getElementById('demo-txt');
setInterval(() => {
  n = (n + 1) % 121;
  bar.style.width = n / 1.2 + '%';
  txt.textContent = `${Math.round(n / 1.2)}% · ${n}/120`;
}, 90);
