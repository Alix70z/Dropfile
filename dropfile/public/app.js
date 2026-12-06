/**
 * Dropfile — Modern Professional P2P Sharing Client
 * Features: WebRTC + WebSocket Relay Fallback, Local Network Discovery,
 * Candidate Queueing, Multi-File Streaming, Web Audio Synth, Full RTL Arabic
 */
'use strict';

// -----------------------------------------------------------------------------
// UI Utilities & Selectors
// -----------------------------------------------------------------------------
const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);
const esc = str => String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtSize = bytes => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
  return (bytes / 1073741824).toFixed(2) + ' GB';
};

const CHUNK_SIZE = 64 * 1024; // 64 KB chunks

// -----------------------------------------------------------------------------
// Platform & Device Detection
// -----------------------------------------------------------------------------
function detectPlatform() {
  const ua = navigator.userAgent || '';
  if (/Windows/i.test(ua)) return 'windows';
  if (/iPhone|iPad|iPod/i.test(ua)) return /iPad/i.test(ua) ? 'ipad' : 'ios';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macos';
  if (/Android/i.test(ua)) return 'android';
  if (/Linux/i.test(ua)) return 'linux';
  if (/CrOS/i.test(ua)) return 'chromeos';
  return 'desktop';
}

function detectDevType() {
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'tablet';
  if (/Mobi|Android|iPhone/i.test(ua)) return 'mobile';
  return 'desktop';
}

// Inline SVGs for Platform and Device Icons
const SVG_ICONS = {
  windows: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801"/></svg>`,
  macos: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.63-.77 1.06-1.84.94-2.91-.91.04-2.02.61-2.67 1.38-.58.67-1.09 1.77-.95 2.82 1.02.08 2.05-.52 2.68-1.29z"/></svg>`,
  ios: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.63-.77 1.06-1.84.94-2.91-.91.04-2.02.61-2.67 1.38-.58.67-1.09 1.77-.95 2.82 1.02.08 2.05-.52 2.68-1.29z"/></svg>`,
  ipad: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>`,
  android: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-1.0003 0-.5517.4482-.9993.9993-.9993.5517 0 .9994.4476.9994.9993 0 .5517-.4477 1.0003-.9994 1.0003m-11.046 0c-.5511 0-.9993-.4486-.9993-1.0003 0-.5517.4482-.9993.9993-.9993.5517 0 .9994.4476.9994.9993 0 .5517-.4477 1.0003-.9994 1.0003m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5902 8.4116 13.8533 8.0825 12 8.0825c-1.8533 0-3.5902.3291-5.1368.8672L4.8409 5.4467a.4161.4161 0 00-.5677-.1521.4157.4157 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3432-4.1021-2.6889-7.5743-6.1185-9.4396"/></svg>`,
  linux: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.001 2c-3.1 0-5.3 2.1-5.3 5.4 0 1.2.3 2.4.9 3.4-.3.4-.6.9-.8 1.4-.4 1.1-.5 2.3-.5 3.5 0 2.2 1.4 4.3 3.6 4.3.5 0 1-.1 1.5-.4.4.2.9.4 1.6.4s1.2-.2 1.6-.4c.5.3 1 .4 1.5.4 2.2 0 3.6-2.1 3.6-4.3 0-1.2-.1-2.4-.5-3.5-.2-.5-.5-1-.8-1.4.6-1 .9-2.2.9-3.4 0-3.3-2.2-5.4-5.3-5.4zm-1.8 4.2c.4 0 .8.4.8.9s-.4.9-.8.9-.9-.4-.9-.9.5-.9.9-.9zm3.6 0c.4 0 .8.4.8.9s-.4.9-.8.9-.9-.4-.9-.9.4-.9.9-.9z"/></svg>`,
  desktop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  mobile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>`,
  tablet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>`
};

function getDeviceIcon(platform, type) {
  return SVG_ICONS[platform] || SVG_ICONS[type] || SVG_ICONS.desktop;
}

// -----------------------------------------------------------------------------
// Internationalization (i18n): English & Arabic
// -----------------------------------------------------------------------------
const I18N = {
  en: {
    connecting: 'Connecting…',
    online: 'Online',
    offline: 'Offline',
    localNetwork: 'Local Wi-Fi',
    connectPhone: 'Connect Phone',
    room: 'Room',
    pair: 'Pair',
    history: 'History',
    settings: 'Settings',
    emptyTitle: 'Looking for nearby devices…',
    emptyDesc: 'Open Dropfile on another phone, tablet, or PC connected to this Wi-Fi network.',
    emptyDescCloud: 'You are connected! Create a Room code and share it with the other person — they open Dropfile, enter the same code, and you appear to each other instantly.',
    scanQrOnPhone: 'Connect Mobile via QR Code',
    joinOrCreateRoom: 'Join or Create a Room',
    thisDevice: 'This device',
    dropAnywhere: 'Drop files to send',
    dropHelp: 'Drop files on a device card or choose a device',
    sendFiles: 'Send Files',
    sendText: 'Send Text',
    b_local: 'Local Wi-Fi',
    b_paired: 'Paired',
    b_room: 'Room',
    cancel: 'Cancel',
    close: 'Close',
    accept: 'Accept',
    decline: 'Decline',
    save: 'Save',
    copy: 'Copy',
    copied: 'Copied to clipboard!',
    download: 'Download',
    sent: 'Sent successfully',
    declined: 'Transfer declined',
    failed: 'Transfer failed',
    wantsToSend: 'wants to send you a file',
    incomingFile: 'Incoming File Request',
    transferring: 'Transferring File…',
    transferComplete: 'Transfer Complete!',
    eta: 'remaining',
    typeOrPaste: 'Type or paste text, links, or notes here…',
    sendTo: 'Send to',
    qrTitle: 'Connect Mobile Device',
    qrDesc: 'Scan this QR code with your phone camera to open Dropfile on the same Wi-Fi network.',
    roomTitle: 'Room Mode',
    roomDesc: 'Share files with devices across different networks using a temporary room code.',
    enterRoomCode: 'Enter 3-6 letter code',
    join: 'Join Room',
    createRoom: 'Create Room',
    leaveRoom: 'Leave Room',
    currentRoom: 'Current Room',
    shareRoomLink: 'Share Room Link',
    pairTitle: 'Pair Trusted Devices',
    pairDesc: 'Paired devices find each other on any network. Enter a code from the other device or show your code.',
    showMyCode: 'Show My 6-Digit Code',
    enterCode: 'Enter 6-digit PIN',
    confirmPair: 'Confirm Pair',
    forgetPairs: 'Forget Paired Devices',
    autoAcceptPaired: 'Auto-accept transfers from paired devices',
    soundEffects: 'Sound feedback (chimes)',
    customServer: 'Custom Signaling Server (WebSocket URL)',
    settingsTitle: 'Settings',
    deviceName: 'Device Name',
    noHistory: 'No transfers yet in this session',
    recentTransfers: 'Recent Transfers',
    roomHint: 'Use 3–6 letters or numbers. Anyone who enters the same code joins your room.',
    roomInvalid: 'Room code must be at least 3 letters or numbers',
    roomCreated: 'Room Created',
    roomShareDesc: 'Share this code (or the link) with the other device. When they join, you will see each other instantly.',
    copyCode: 'Copy Code',
    copyLink: 'Copy Link',
    linkCopied: 'Room link copied!',
    codeCopied: 'Room code copied!',
    joinedRoom: 'Joined room',
    qrCode: 'QR Code',
    roomQrBtn: 'Room QR',
    roomQrTitle: 'Room QR Code',
    roomScanDesc: 'Scan the QR code with the other device\'s camera, or share the code or link above.'
  },
  ar: {
    connecting: 'جارٍ الاتصال…',
    online: 'متصل',
    offline: 'غير متصل',
    localNetwork: 'شبكة Wi-Fi المحلية',
    connectPhone: 'ربط الهاتف',
    room: 'غرفة',
    pair: 'اقتران',
    history: 'السجل',
    settings: 'الإعدادات',
    emptyTitle: 'البحث عن أجهزة قريبة…',
    emptyDesc: 'افتح Dropfile على هاتف أو جهاز لوحي أو كمبيوتر آخر متصل بنفس شبكة الـ Wi-Fi.',
    emptyDescCloud: 'أنت متصل! أنشئ رمز غرفة وشاركه مع الطرف الآخر — يفتح Dropfile ويدخل نفس الرمز فتظهران لبعضكما فورًا.',
    scanQrOnPhone: 'ربط الهاتف عبر رمز QR',
    joinOrCreateRoom: 'إنشاء غرفة أو الانضمام إليها',
    thisDevice: 'هذا الجهاز',
    dropAnywhere: 'أفلت الملفات للإرسال',
    dropHelp: 'أفلت الملفات على بطاقة الجهاز للإرسال المباشر',
    sendFiles: 'إرسال ملفات',
    sendText: 'إرسال نص',
    b_local: 'شبكة محلية',
    b_paired: 'مقترن',
    b_room: 'غرفة',
    cancel: 'إلغاء',
    close: 'إغلاق',
    accept: 'قبول',
    decline: 'رفض',
    save: 'حفظ',
    copy: 'نسخ',
    copied: 'تم النسخ إلى الحافظة!',
    download: 'تحميل',
    sent: 'تم الإرسال بنجاح',
    declined: 'تم رفض النقل',
    failed: 'فشل النقل',
    wantsToSend: 'يريد إرسال ملف إليك',
    incomingFile: 'طلب استلام ملف',
    transferring: 'جارٍ نقل الملف…',
    transferComplete: 'اكتمل النقل بنجاح!',
    eta: 'متبقي',
    typeOrPaste: 'اكتب أو الصق النصوص أو الروابط هنا…',
    sendTo: 'إرسال إلى',
    qrTitle: 'ربط الهاتف المحمول',
    qrDesc: 'امسح رمز الـ QR بكاميرا هاتفك لفتح Dropfile فوراً على نفس شبكة الـ Wi-Fi.',
    roomTitle: 'وضع الغرف',
    roomDesc: 'شارك الملفات عبر شبكات مختلفة بمشاركة رمز غرفة سري.',
    enterRoomCode: 'أدخل رمز الغرفة',
    join: 'انضمام',
    createRoom: 'إنشاء غرفة',
    leaveRoom: 'مغادرة الغرفة',
    currentRoom: 'الغرفة الحالية',
    shareRoomLink: 'نسخ رابط الغرفة',
    pairTitle: 'اقتران الأجهزة الموثوقة',
    pairDesc: 'الأجهزة المقترنة تجد بعضها على أي شبكة. اعرض رمزك أو أدخل رمز الجهاز الآخر.',
    showMyCode: 'عرض الرمز الخاص بي',
    enterCode: 'أدخل الرمز المكون من 6 أرقام',
    confirmPair: 'تأكيد الاقتران',
    forgetPairs: 'حذف الأجهزة المقترنة',
    autoAcceptPaired: 'قبول تلقائي للملفات من الأجهزة المقترنة',
    soundEffects: 'المؤثرات الصوتية',
    customServer: 'خادم الإشارات المخصص (رابط WebSocket)',
    settingsTitle: 'الإعدادات',
    deviceName: 'اسم الجهاز',
    noHistory: 'لا توجد عمليات نقل سابقة في هذه الجلسة',
    recentTransfers: 'سجل النقل الحديث'
  }
};

let currentLang = 'en';
const t = key => (I18N[currentLang] && I18N[currentLang][key]) || (I18N.en && I18N.en[key]) || key;

function applyLanguage(lang) {
  currentLang = lang;
  localStorage.dropfile_lang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  // Update translatable elements
  $$('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  $$('[data-i18n-title]').forEach(el => {
    el.title = t(el.dataset.i18nTitle);
  });

  renderPeers();
  updateStatusBadge();
}

// -----------------------------------------------------------------------------
// Audio Feedback (Web Audio API Synthesizer - Zero Dependencies)
// -----------------------------------------------------------------------------
let audioCtx = null;
function playSound(type) {
  if (localStorage.dropfile_sounds === '0') return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'found') {
      // Soft high chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.15); // A5
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === 'complete') {
      // Success rising 3-chord
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
      notes.forEach((freq, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.connect(g);
        g.connect(audioCtx.destination);
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, now + i * 0.08);
        g.gain.setValueAtTime(0.09, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.28);
        o.start(now + i * 0.08);
        o.stop(now + i * 0.08 + 0.28);
      });
    } else if (type === 'error') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.setValueAtTime(260, now + 0.1);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch {}
}

// -----------------------------------------------------------------------------
// Application State
// -----------------------------------------------------------------------------
let ws = null;
let me = { id: null, name: '' };
let myPlatform = detectPlatform();
let myDevType = detectDevType();
let myName = localStorage.dropfile_name || '';
let peers = [];
let targetPeerId = null;
let currentRoom = null;
let pairedSecrets = JSON.parse(localStorage.dropfile_pairs || '[]');
let serverNetworkInfo = null;
let transferHistory = [];
let localBroadcast = null;
let justCreatedRoom = false;
const conns = new Map();

// -----------------------------------------------------------------------------
// Toast & Modal System
// -----------------------------------------------------------------------------
function showToast(message, duration = 3200) {
  const container = $('#toasts');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(12px) scale(0.95)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, duration);
}

function openModal(title, bodyHtml, footerButtons = [], onMount = null) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';

  const footerHtml = footerButtons.map((btn, idx) => `
    <button class="btn ${btn.className || 'ghost'}" data-btn-idx="${idx}">${btn.label}</button>
  `).join('');

  scrim.innerHTML = `
    <div class="modal-dialog" role="dialog" aria-modal="true">
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="modal-close-btn" data-close title="${t('close')}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerButtons.length ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;

  document.body.appendChild(scrim);

  const close = () => {
    scrim.style.opacity = '0';
    scrim.style.transition = 'opacity 0.2s ease';
    setTimeout(() => scrim.remove(), 200);
  };

  scrim.querySelector('[data-close]').onclick = close;
  scrim.onclick = e => { if (e.target === scrim) close(); };

  footerButtons.forEach((btn, idx) => {
    const bEl = scrim.querySelector(`[data-btn-idx="${idx}"]`);
    if (bEl) bEl.onclick = () => btn.onClick(close, scrim);
  });

  const onKey = e => {
    if (e.key === 'Escape') { close(); window.removeEventListener('keydown', onKey); }
  };
  window.addEventListener('keydown', onKey);

  if (onMount) onMount(scrim, close);
  return { close, scrim };
}

// -----------------------------------------------------------------------------
// Network Discovery & QR Generator
// -----------------------------------------------------------------------------
async function fetchNetworkInfo() {
  try {
    const res = await fetch('/api/network');
    if (res.ok) {
      serverNetworkInfo = await res.json();
      updateStatusBadge();
    }
  } catch {}
}

function generateQrCode(element, text) {
  element.innerHTML = '';
  if (window.QRCode) {
    new QRCode(element, {
      text,
      width: 170,
      height: 170,
      colorDark: '#070b16',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M
    });
  } else {
    // Fallback if CDN blocked
    element.innerHTML = `
      <div style="padding:16px;text-align:center;font-size:0.85rem">
        <a href="${text}" target="_blank" style="color:var(--accent-cyan);word-break:break-all">${text}</a>
      </div>
    `;
  }
}

function updateStatusBadge() {
  const badge = $('#netStatusBtn');
  const text = $('#statusText');
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    badge.className = 'status-badge offline';
    text.textContent = t('offline');
    return;
  }

  badge.className = 'status-badge online';
  if (currentRoom) {
    text.textContent = `${t('online')} · ${t('room')} ${currentRoom}`;
  } else {
    text.textContent = t('online');
  }
}

// -----------------------------------------------------------------------------
// WebSocket Signaling Client
// -----------------------------------------------------------------------------
function getWsUrl() {
  if (localStorage.custom_signaling_ws) return localStorage.custom_signaling_ws;
  if (window.DROPFILE_WS) return window.DROPFILE_WS;
  if (location.protocol === 'file:') return 'ws://localhost:3000/ws';
  const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
  return `${proto}${location.host}/ws`;
}

function sendWs(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(obj));
    } catch {}
  }
}

function connectSignaling() {
  const url = getWsUrl();
  const badge = $('#netStatusBtn');
  const text = $('#statusText');
  badge.className = 'status-badge connecting';
  text.textContent = t('connecting');

  try {
    ws = new WebSocket(url);
  } catch {
    badge.className = 'status-badge offline';
    text.textContent = t('offline');
    setTimeout(connectSignaling, 3000);
    return;
  }

  ws.onopen = () => {
    updateStatusBadge();
    sendWs({
      t: 'info',
      name: myName,
      type: myDevType,
      platform: myPlatform,
      pairs: pairedSecrets
    });
    if (currentRoom) sendWs({ t: 'join-room', code: currentRoom });
  };

  ws.onmessage = e => {
    let msg;
    try { msg = JSON.parse(e.data); } catch { return; }
    handleSignalingMessage(msg);
  };

  ws.onclose = () => {
    peers = [];
    renderPeers();
    updateStatusBadge();
    setTimeout(connectSignaling, 2500);
  };

  ws.onerror = () => {
    try { ws.close(); } catch {}
  };
}

// Heartbeat ping every 20 seconds to prevent proxy / router / mobile drop
setInterval(() => {
  if (ws && ws.readyState === WebSocket.OPEN) {
    sendWs({ t: 'ping' });
  }
}, 20000);

function handleSignalingMessage(msg) {
  switch (msg.t) {
    case 'hello':
      me = { id: msg.id, name: msg.name };
      if (!myName) {
        myName = msg.name;
        localStorage.dropfile_name = myName;
      }
      $('#myNameDisplay').textContent = myName;
      $('#myPlatform').textContent = myPlatform.toUpperCase();
      $('#myDevIcon').innerHTML = getDeviceIcon(myPlatform, myDevType);
      // On cloud (Netlify + Render), device discovery requires a Room code
      if (msg.isCloud) {
        window._isCloudMode = true;
        const _ed = $('#emptyState .empty-desc');
        if (_ed) { _ed.setAttribute('data-i18n','emptyDescCloud'); _ed.textContent = t('emptyDescCloud'); }
      }
      handleUrlParams();
      break;

    case 'peers': {
      const prevCount = peers.length;
      peers = msg.list || [];
      if (peers.length > prevCount) playSound('found');
      renderPeers();
      break;
    }

    case 'room':
      currentRoom = msg.code;
      updateStatusBadge();
      renderPeers();
      if (msg.code && justCreatedRoom) {
        justCreatedRoom = false;
        showRoomShareModal(msg.code);
      } else if (msg.code) {
        showToast(`${t('joinedRoom')} ${msg.code}`);
      }
      break;

    case 'pair-code':
      showPairCodeModal(msg.code);
      break;

    case 'paired':
      if (!pairedSecrets.includes(msg.secret)) {
        pairedSecrets.push(msg.secret);
        localStorage.dropfile_pairs = JSON.stringify(pairedSecrets);
      }
      showToast(`${t('pair')} ✓`);
      playSound('complete');
      renderPeers();
      break;

    case 'signal':
      handleRtcSignal(msg);
      break;

    case 'relay':
      handleRelayedChunk(msg.from, msg.data);
      break;

    case 'error':
      showToast(msg.msg || 'Error');
      playSound('error');
      break;
  }
}

// -----------------------------------------------------------------------------
// WebRTC Peer Connection Engine (with Candidate Queueing & Relay Fallback)
// -----------------------------------------------------------------------------
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' }
];

function getPeerConn(peerId) {
  let c = conns.get(peerId);
  if (c) return c;

  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  c = {
    pc,
    dc: null,
    ready: null,
    rx: null,
    reply: null,
    pendingIce: [],
    useRelay: false
  };
  conns.set(peerId, c);

  pc.onicecandidate = e => {
    if (e.candidate) {
      sendWs({ t: 'signal', to: peerId, data: { ice: e.candidate } });
    }
  };

  pc.ondatachannel = e => setupDataChannel(peerId, c, e.channel);

  pc.onconnectionstatechange = () => {
    if (['failed', 'closed'].includes(pc.connectionState)) {
      dropConn(peerId);
    }
  };

  return c;
}

function dropConn(peerId) {
  const c = conns.get(peerId);
  if (!c) return;
  c.reply?.(false);
  try { c.pc.close(); } catch {}
  conns.delete(peerId);
  updatePeerProgress(peerId, 0, 0);
  if (c.rx) { c.rx = null; }
}

function setupDataChannel(peerId, c, dc) {
  c.dc = dc;
  dc.binaryType = 'arraybuffer';
  dc.bufferedAmountLowThreshold = 256 * 1024;
  dc.onmessage = e => onDataReceived(peerId, c, e.data);
  dc.onclose = () => dropConn(peerId);
  c.ready = new Promise(r => dc.readyState === 'open' ? r() : dc.onopen = r);
}

async function openDataChannel(peerId) {
  const c = getPeerConn(peerId);
  if (!c.dc) {
    setupDataChannel(peerId, c, c.pc.createDataChannel('dropfile_transfer'));
    const offer = await c.pc.createOffer();
    await c.pc.setLocalDescription(offer);
    sendWs({ t: 'signal', to: peerId, data: { sdp: c.pc.localDescription } });
  }

  // Wait for data channel with 8s timeout, then fall back to WebSocket relay if needed
  try {
    await Promise.race([
      c.ready,
      new Promise((_, reject) => setTimeout(() => reject(new Error('RTC_TIMEOUT')), 8000))
    ]);
  } catch (err) {
    if (err.message === 'RTC_TIMEOUT') {
      console.warn('WebRTC direct connection timed out. Falling back to WebSocket relay.');
      c.useRelay = true;
    } else {
      throw err;
    }
  }
  return c;
}

async function handleRtcSignal({ from, data }) {
  const c = getPeerConn(from);
  const pc = c.pc;

  try {
    if (data.sdp) {
      await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));

      // Flush queued candidates that arrived before remoteDescription
      if (c.pendingIce && c.pendingIce.length > 0) {
        for (const cand of c.pendingIce) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {}
        }
        c.pendingIce = [];
      }

      if (data.sdp.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendWs({ t: 'signal', to: from, data: { sdp: pc.localDescription } });
      }
    } else if (data.ice) {
      if (pc.remoteDescription && pc.remoteDescription.type) {
        await pc.addIceCandidate(new RTCIceCandidate(data.ice));
      } else {
        c.pendingIce.push(data.ice);
      }
    }
  } catch (err) {
    console.error('Signal error:', err);
  }
}

// -----------------------------------------------------------------------------
// Sending Engine (Files & Text)
// -----------------------------------------------------------------------------
async function sendFilesToPeer(peerId, fileList) {
  const files = [...fileList];
  if (!files.length) return;

  const peer = peers.find(p => p.id === peerId) || { name: 'Device' };

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const c = await openDataChannel(peerId);
      const answerPromise = new Promise(r => c.reply = r);

      const meta = { k: 'file', name: file.name, size: file.size, mime: file.type, index: i + 1, total: files.length };
      if (c.useRelay) {
        sendWs({ t: 'relay', to: peerId, data: meta });
      } else {
        c.dc.send(JSON.stringify(meta));
      }

      const accepted = await answerPromise;
      if (!accepted) {
        showToast(`${t('declined')}: ${file.name}`);
        continue;
      }

      const t0 = Date.now();
      let offset = 0;

      while (offset < file.size) {
        if (!c.useRelay && c.dc.bufferedAmount > 1024 * 1024) {
          await new Promise(r => {
            c.dc.onbufferedamountlow = () => {
              c.dc.onbufferedamountlow = null;
              r();
            };
          });
        }

        const chunk = await file.slice(offset, offset + CHUNK_SIZE).arrayBuffer();
        if (c.useRelay) {
          // Send base64 chunk over WebSocket relay
          const b64 = btoa(String.fromCharCode(...new Uint8Array(chunk)));
          sendWs({ t: 'relay', to: peerId, data: { k: 'chunk', data: b64 } });
        } else {
          c.dc.send(chunk);
        }

        offset += chunk.byteLength;
        const elapsed = (Date.now() - t0) / 1000 || 0.001;
        const speed = offset / elapsed;
        updatePeerProgress(peerId, offset / file.size, speed);
      }

      const doneMsg = { k: 'done', name: file.name };
      if (c.useRelay) {
        sendWs({ t: 'relay', to: peerId, data: doneMsg });
      } else {
        c.dc.send(JSON.stringify(doneMsg));
      }

      showToast(`${t('sent')}: ${file.name}`);
      playSound('complete');
      transferHistory.unshift({
        type: 'sent',
        name: file.name,
        size: file.size,
        peer: peer.name,
        time: new Date()
      });
    } catch (err) {
      showToast(`${t('failed')}: ${err.message}`);
      playSound('error');
    } finally {
      updatePeerProgress(peerId, 0, 0);
    }
  }
}

async function sendTextToPeer(peerId, text) {
  try {
    const c = await openDataChannel(peerId);
    const msg = { k: 'text', text };
    if (c.useRelay) {
      sendWs({ t: 'relay', to: peerId, data: msg });
    } else {
      c.dc.send(JSON.stringify(msg));
    }
    showToast(t('sent'));
    playSound('complete');
  } catch (err) {
    showToast(err.message);
    playSound('error');
  }
}

// -----------------------------------------------------------------------------
// Receiving Engine
// -----------------------------------------------------------------------------
function onDataReceived(peerId, c, data) {
  if (typeof data !== 'string') {
    // Binary chunk
    const r = c.rx;
    if (r) {
      r.parts.push(data);
      r.got += data.byteLength;
      const elapsed = (Date.now() - r.t0) / 1000 || 0.001;
      const speed = r.got / elapsed;
      updatePeerProgress(peerId, r.got / r.size, speed);
    }
    return;
  }

  let msg;
  try { msg = JSON.parse(data); } catch { return; }
  handleIncomingProtocolMessage(peerId, c, msg);
}

function handleRelayedChunk(fromPeerId, data) {
  const c = getPeerConn(fromPeerId);
  if (data && data.k === 'chunk') {
    const binaryStr = atob(data.data);
    const len = binaryStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binaryStr.charCodeAt(i);
    onDataReceived(fromPeerId, c, bytes.buffer);
  } else {
    handleIncomingProtocolMessage(fromPeerId, c, data);
  }
}

function handleIncomingProtocolMessage(peerId, c, msg) {
  if (msg.k === 'file') {
    promptIncomingFile(peerId, c, msg);
  } else if (msg.k === 'reply') {
    c.reply?.(msg.ok);
  } else if (msg.k === 'text') {
    showReceivedTextModal(peerId, msg.text);
  } else if (msg.k === 'done' && c.rx) {
    const r = c.rx;
    c.rx = null;
    updatePeerProgress(peerId, 0, 0);

    const blob = new Blob(r.parts, { type: r.mime || 'application/octet-stream' });
    const blobUrl = URL.createObjectURL(blob);
    playSound('complete');

    transferHistory.unshift({
      type: 'received',
      name: r.name,
      size: r.size,
      peer: (peers.find(p => p.id === peerId) || {}).name || 'Device',
      blobUrl,
      time: new Date()
    });

    showFileReceivedModal(r.name, r.size, r.mime, blobUrl);
  }
}

function promptIncomingFile(peerId, c, fileMeta) {
  const peer = peers.find(p => p.id === peerId) || { name: 'Device', kind: 'local' };
  const sendReply = ok => {
    const replyMsg = { k: 'reply', ok };
    if (c.useRelay) {
      sendWs({ t: 'relay', to: peerId, data: replyMsg });
    } else {
      c.dc.send(JSON.stringify(replyMsg));
    }
    if (ok) {
      c.rx = { ...fileMeta, parts: [], got: 0, t0: Date.now() };
    }
  };

  // Auto-accept if paired and auto-accept toggle enabled
  if (localStorage.dropfile_auto_accept === '1' && peer.kind === 'paired') {
    return sendReply(true);
  }

  playSound('found');

  openModal(
    t('incomingFile'),
    `
      <div class="file-preview-card">
        <div class="file-preview-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
        </div>
        <div class="file-preview-info">
          <span class="file-preview-name">${esc(fileMeta.name)}</span>
          <span class="file-preview-size">${fmtSize(fileMeta.size)} · ${esc(peer.name)}</span>
        </div>
      </div>
      <p style="color:var(--text-muted);font-size:0.9rem">${esc(peer.name)} ${t('wantsToSend')}.</p>
    `,
    [
      {
        label: t('decline'),
        className: 'ghost',
        onClick: close => { sendReply(false); close(); }
      },
      {
        label: t('accept'),
        className: 'primary',
        onClick: close => { sendReply(true); close(); }
      }
    ]
  );
}

function showFileReceivedModal(fileName, fileSize, mime, blobUrl) {
  const isImage = /^image\//.test(mime);
  const previewHtml = isImage ? `<img src="${blobUrl}" class="thumbnail-preview" alt="Preview">` : '';

  openModal(
    t('transferComplete'),
    `
      <div class="file-preview-card">
        <div class="file-preview-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
        </div>
        <div class="file-preview-info">
          <span class="file-preview-name">${esc(fileName)}</span>
          <span class="file-preview-size">${fmtSize(fileSize)}</span>
        </div>
      </div>
      ${previewHtml}
    `,
    [
      {
        label: t('close'),
        className: 'ghost',
        onClick: close => close()
      },
      {
        label: t('download'),
        className: 'primary',
        onClick: close => {
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          close();
        }
      }
    ]
  );
}

function showReceivedTextModal(peerId, text) {
  const peer = peers.find(p => p.id === peerId) || { name: 'Device' };
  const safeText = esc(text).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan)">${u}</a>`);

  playSound('found');

  openModal(
    `${t('sendText')} · ${esc(peer.name)}`,
    `
      <div style="padding:14px;border-radius:var(--radius-md);background:var(--surface-glass);border:1px solid var(--border-subtle);white-space:pre-wrap;word-break:break-word;font-size:0.95rem;max-height:260px;overflow-y:auto">
        ${safeText}
      </div>
    `,
    [
      { label: t('close'), className: 'ghost', onClick: close => close() },
      {
        label: t('copy'),
        className: 'primary',
        onClick: (close, scrim) => {
          navigator.clipboard.writeText(text).then(() => {
            showToast(t('copied'));
            close();
          });
        }
      }
    ]
  );
}

// -----------------------------------------------------------------------------
// UI Rendering & Peer List
// -----------------------------------------------------------------------------
function renderPeers() {
  const grid = $('#peers');
  const emptyState = $('#emptyState');
  grid.innerHTML = '';

  if (peers.length === 0) {
    emptyState.hidden = false;
    emptyState.style.display = 'flex';
  } else {
    emptyState.hidden = true;
    emptyState.style.display = 'none';
    peers.forEach(peer => {
      const card = document.createElement('div');
      card.className = 'peer-card';
      card.dataset.id = peer.id;

      const iconSvg = getDeviceIcon(peer.platform, peer.type);

      card.innerHTML = `
        <div class="peer-avatar-wrapper">
          <svg class="peer-progress-ring" viewBox="0 0 94 94">
            <circle cx="47" cy="47" r="43"/>
          </svg>
          <div class="peer-avatar">${iconSvg}</div>
        </div>
        <div class="peer-meta">
          <span class="peer-name" title="${esc(peer.name)}">${esc(peer.name)}</span>
          <span class="peer-badge ${peer.kind}">${t('b_' + peer.kind)}</span>
          <span class="peer-speed" id="speed_${peer.id}"></span>
        </div>
        <div class="peer-actions">
          <button class="peer-action-btn" data-act="send-file" title="${t('sendFiles')}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            <span>${t('sendFiles')}</span>
          </button>
          <button class="peer-action-btn" data-act="send-text" title="${t('sendText')}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
          </button>
        </div>
      `;

      // Clicking anywhere on card triggers file picker
      card.onclick = e => {
        if (e.target.closest('button')) return;
        targetPeerId = peer.id;
        $('#pickFiles').click();
      };

      // Click avatar or send-file button to pick files
      card.querySelector('.peer-avatar').onclick = e => {
        e.stopPropagation();
        targetPeerId = peer.id;
        $('#pickFiles').click();
      };
      card.querySelector('[data-act="send-file"]').onclick = e => {
        e.stopPropagation();
        targetPeerId = peer.id;
        $('#pickFiles').click();
      };
      card.querySelector('[data-act="send-text"]').onclick = e => {
        e.stopPropagation();
        openSendTextModal(peer);
      };

      // Drag and drop onto individual device card
      card.ondragover = e => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.add('is-drag-over');
      };
      card.ondragleave = () => card.classList.remove('is-drag-over');
      card.ondrop = e => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove('is-drag-over');
        const overlay = $('#dropZoneOverlay');
        overlay.hidden = true;
        overlay.style.display = 'none';
        if (e.dataTransfer.files && e.dataTransfer.files.length) {
          sendFilesToPeer(peer.id, e.dataTransfer.files);
        }
      };

      grid.appendChild(card);
    });
  }

  // Footer pills
  const pillsBox = $('#pills');
  pillsBox.innerHTML = `
    <span class="info-pill">${peers.length} ${t('online')}</span>
    ${pairedSecrets.length ? `<span class="info-pill">${pairedSecrets.length} ${t('b_paired')}</span>` : ''}
    ${currentRoom ? `<span class="info-pill">${t('room')}: ${currentRoom}</span>` : ''}
  `;
}

function updatePeerProgress(peerId, progressRatio, speedBytesSec) {
  const card = document.querySelector(`.peer-card[data-id="${peerId}"]`);
  if (!card) return;

  const circle = card.querySelector('.peer-progress-ring circle');
  if (circle) {
    const offset = 270 * (1 - progressRatio);
    circle.style.strokeDashoffset = offset;
  }

  const speedSpan = card.querySelector(`#speed_${peerId}`);
  if (speedSpan) {
    if (progressRatio > 0 && progressRatio < 1 && speedBytesSec > 0) {
      speedSpan.textContent = `${(speedBytesSec / 1048576).toFixed(1)} MB/s`;
    } else {
      speedSpan.textContent = '';
    }
  }
}

// -----------------------------------------------------------------------------
// Dialog Modals: QR, Rooms, Pairs, Settings, History
// -----------------------------------------------------------------------------
function showQrModal() {
  const primaryUrl = serverNetworkInfo?.networkUrl || location.origin;

  openModal(
    t('qrTitle'),
    `
      <p style="color:var(--text-muted);font-size:0.9rem">${t('qrDesc')}</p>
      <div class="qr-container">
        <div id="modalQrBox" class="qr-code-box"></div>
        <div class="qr-url-pill">
          <span>${primaryUrl}</span>
        </div>
      </div>
    `,
    [
      { label: t('close'), className: 'ghost', onClick: close => close() },
      {
        label: t('copy'),
        className: 'primary',
        onClick: () => {
          navigator.clipboard.writeText(primaryUrl).then(() => showToast(t('copied')));
        }
      }
    ],
    scrim => {
      generateQrCode(scrim.querySelector('#modalQrBox'), primaryUrl);
    }
  );
}

// ---- Room helpers -----------------------------------------------------------
function generateRoomCode() {
  // No look-alike characters (0/O, 1/I) so codes are easy to read aloud
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return [...bytes].map(b => chars[b % chars.length]).join('');
}

function cleanRoomCode(v) {
  return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function roomLink(code) {
  // If this page was opened via localhost, a phone can't reach it - use the LAN address instead
  const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const base = (isLocalHost && serverNetworkInfo && serverNetworkInfo.networkUrl)
    ? serverNetworkInfo.networkUrl
    : location.origin;
  return `${base}${location.pathname}?room=${code}`;
}

// Clipboard with fallback (navigator.clipboard is unavailable on plain-http LAN addresses)
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function joinRoomByCode(code) {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    showToast(t('offline'));
    playSound('error');
    return false;
  }
  sendWs({ t: 'join-room', code });
  return true;
}

function showRoomQrModal(code) {
  openModal(
    t('roomQrTitle'),
    `
      <div class="big-code">${esc(code)}</div>
      <div class="qr-container">
        <div id="roomQrBox" class="qr-code-box"></div>
        <div class="qr-url-pill" style="max-width:100%;word-break:break-all;user-select:text;-webkit-user-select:text">
          <span>${esc(roomLink(code))}</span>
        </div>
      </div>
      <p style="text-align:center;color:var(--text-muted);font-size:0.9rem">${t('roomScanDesc')}</p>
    `,
    [
      { label: t('close'), className: 'ghost', onClick: close => close() },
      {
        label: t('copyLink'),
        className: 'primary',
        onClick: async close => {
          if (await copyText(roomLink(code))) {
            showToast(t('linkCopied'));
            close();
          }
        }
      }
    ],
    scrim => generateQrCode(scrim.querySelector('#roomQrBox'), roomLink(code))
  );
}

function showRoomShareModal(code) {
  openModal(
    t('roomCreated'),
    `
      <div class="big-code">${esc(code)}</div>
      <div class="qr-container">
        <div id="roomQrBox" class="qr-code-box"></div>
        <div class="qr-url-pill" style="max-width:100%;word-break:break-all;user-select:text;-webkit-user-select:text">
          <span>${esc(roomLink(code))}</span>
        </div>
      </div>
      <p style="text-align:center;color:var(--text-muted);font-size:0.9rem">${t('roomScanDesc')}</p>
    `,
    [
      { label: t('close'), className: 'ghost', onClick: close => close() },
      {
        label: t('copyCode'),
        className: 'ghost',
        onClick: async () => {
          if (await copyText(code)) showToast(t('codeCopied'));
        }
      },
      {
        label: t('copyLink'),
        className: 'primary',
        onClick: async close => {
          if (await copyText(roomLink(code))) {
            showToast(t('linkCopied'));
            close();
          }
        }
      }
    ],
    scrim => {
      generateQrCode(scrim.querySelector('#roomQrBox'), roomLink(code));
    }
  );
}

function showRoomModal() {
  const roomStatus = currentRoom ? `
    <div style="padding:14px;border-radius:var(--radius-md);background:var(--surface-glass);border:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
      <div>
        <div style="font-size:0.76rem;color:var(--text-muted)">${t('currentRoom')}</div>
        <div style="font-size:1.4rem;font-weight:800;color:var(--accent-cyan);letter-spacing:0.1em">${esc(currentRoom)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn primary" id="showRoomQrBtn">${t('qrCode')}</button>
        <button class="btn ghost" id="copyRoomLinkBtn">${t('copyLink')}</button>
        <button class="btn danger" id="leaveRoomBtn">${t('leaveRoom')}</button>
      </div>
    </div>
  ` : '';

  openModal(
    t('roomTitle'),
    `
      <p style="color:var(--text-muted);font-size:0.9rem">${t('roomDesc')}</p>
      ${roomStatus}
      <div class="form-group" style="margin-top:6px">
        <label class="form-label">${t('enterRoomCode')}</label>
        <input type="text" id="roomCodeInput" class="input-text" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE" style="text-transform:uppercase;font-family:var(--font-mono);font-size:1.1rem;letter-spacing:0.15em;user-select:text;-webkit-user-select:text">
        <div id="roomCodeHint" style="font-size:0.78rem;color:var(--text-dim)">${t('roomHint')}</div>
      </div>
    `,
    [
      { label: t('close'), className: 'ghost', onClick: close => close() },
      {
        label: t('createRoom'),
        className: 'ghost',
        onClick: close => {
          justCreatedRoom = true;
          if (joinRoomByCode(generateRoomCode())) {
            close();
          } else {
            justCreatedRoom = false;
          }
        }
      },
      {
        label: t('join'),
        className: 'primary',
        onClick: (close, scrim) => {
          const input = scrim.querySelector('#roomCodeInput');
          const val = cleanRoomCode(input.value);
          const hint = scrim.querySelector('#roomCodeHint');
          if (val.length < 3) {
            hint.textContent = t('roomInvalid');
            hint.style.color = 'var(--accent-red)';
            input.focus();
            return;
          }
          if (joinRoomByCode(val)) close();
        }
      }
    ],
    (scrim, close) => {
      const input = scrim.querySelector('#roomCodeInput');

      // Keep only letters/numbers, uppercase as the user types
      input.addEventListener('input', () => {
        const pos = input.selectionStart;
        input.value = cleanRoomCode(input.value);
        try { input.setSelectionRange(pos, pos); } catch {}
        const hint = scrim.querySelector('#roomCodeHint');
        hint.textContent = t('roomHint');
        hint.style.color = 'var(--text-dim)';
      });

      // Press Enter to join
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          scrim.querySelector('[data-btn-idx="2"]').click();
        }
      });

      setTimeout(() => input.focus(), 50);

      const leaveBtn = scrim.querySelector('#leaveRoomBtn');
      if (leaveBtn) {
        leaveBtn.onclick = () => {
          sendWs({ t: 'leave-room' });
          close();
        };
      }
      const qrBtn = scrim.querySelector('#showRoomQrBtn');
      if (qrBtn) {
        qrBtn.onclick = () => {
          const code = currentRoom;
          close();
          if (code) showRoomQrModal(code);
        };
      }
      const copyBtn = scrim.querySelector('#copyRoomLinkBtn');
      if (copyBtn) {
        copyBtn.onclick = async () => {
          if (await copyText(roomLink(currentRoom))) showToast(t('linkCopied'));
        };
      }
    }
  );
}

function showPairModal() {
  openModal(
    t('pairTitle'),
    `
      <p style="color:var(--text-muted);font-size:0.9rem">${t('pairDesc')}</p>
      <div style="display:flex;flex-direction:column;gap:12px;margin:8px 0">
        <button class="btn ghost" id="showPairCodeBtn">${t('showMyCode')}</button>
        <div style="display:flex;gap:8px">
          <input type="text" id="pairPinInput" class="input-text" maxlength="6" inputmode="numeric" placeholder="${t('enterCode')}" style="font-family:var(--font-mono);letter-spacing:0.2em;font-size:1.1rem;text-align:center">
          <button class="btn primary" id="confirmPairBtn">${t('confirmPair')}</button>
        </div>
      </div>
      <label style="display:flex;align-items:center;gap:10px;font-size:0.86rem;color:var(--text-muted);cursor:pointer;margin-top:4px">
        <input type="checkbox" id="autoAcceptToggle" ${localStorage.dropfile_auto_accept === '1' ? 'checked' : ''}>
        <span>${t('autoAcceptPaired')}</span>
      </label>
      ${pairedSecrets.length ? `
        <button class="btn danger" id="forgetPairsBtn" style="margin-top:10px">${t('forgetPairs')} (${pairedSecrets.length})</button>
      ` : ''}
    `,
    [{ label: t('close'), className: 'ghost', onClick: close => close() }],
    (scrim, close) => {
      scrim.querySelector('#showPairCodeBtn').onclick = () => {
        sendWs({ t: 'pair-start' });
        close();
      };
      scrim.querySelector('#confirmPairBtn').onclick = () => {
        const pin = scrim.querySelector('#pairPinInput').value.trim();
        if (pin) {
          sendWs({ t: 'pair-confirm', code: pin });
          close();
        }
      };
      scrim.querySelector('#autoAcceptToggle').onchange = e => {
        localStorage.dropfile_auto_accept = e.target.checked ? '1' : '0';
      };
      const forgetBtn = scrim.querySelector('#forgetPairsBtn');
      if (forgetBtn) {
        forgetBtn.onclick = () => {
          pairedSecrets = [];
          localStorage.dropfile_pairs = '[]';
          showToast(t('forgetPairs'));
          renderPeers();
          close();
        };
      }
    }
  );
}

function showPairCodeModal(code) {
  openModal(
    t('pairTitle'),
    `
      <div class="big-code">${code}</div>
      <p style="text-align:center;color:var(--text-muted);font-size:0.88rem">${t('enterCode')} on your other device.</p>
    `,
    [{ label: t('close'), className: 'primary', onClick: close => close() }]
  );
}

function openSendTextModal(peer) {
  openModal(
    `${t('sendText')} → ${esc(peer.name)}`,
    `
      <div class="form-group">
        <textarea id="textPayloadInput" class="input-textarea" rows="5" placeholder="${t('typeOrPaste')}"></textarea>
      </div>
    `,
    [
      { label: t('cancel'), className: 'ghost', onClick: close => close() },
      {
        label: t('sendFiles'),
        className: 'primary',
        onClick: (close, scrim) => {
          const val = scrim.querySelector('#textPayloadInput').value.trim();
          if (val) sendTextToPeer(peer.id, val);
          close();
        }
      }
    ],
    scrim => {
      scrim.querySelector('#textPayloadInput').focus();
    }
  );
}

function showSettingsModal() {
  openModal(
    t('settingsTitle'),
    `
      <div class="form-group">
        <label class="form-label">${t('deviceName')}</label>
        <input type="text" id="settingNameInput" class="input-text" maxlength="32" value="${esc(myName)}">
      </div>
      <div class="form-group" style="margin-top:8px">
        <label class="form-label">${t('customServer')}</label>
        <input type="text" id="settingServerInput" class="input-text" placeholder="wss://your-host.com/ws" value="${esc(localStorage.custom_signaling_ws || '')}">
      </div>
      <div style="margin-top:8px;display:flex;flex-direction:column;gap:10px">
        <label style="display:flex;align-items:center;gap:10px;font-size:0.88rem;color:var(--text-muted);cursor:pointer">
          <input type="checkbox" id="settingSounds" ${localStorage.dropfile_sounds !== '0' ? 'checked' : ''}>
          <span>${t('soundEffects')}</span>
        </label>
      </div>
    `,
    [
      { label: t('cancel'), className: 'ghost', onClick: close => close() },
      {
        label: t('save'),
        className: 'primary',
        onClick: (close, scrim) => {
          const newName = scrim.querySelector('#settingNameInput').value.trim();
          if (newName && newName !== myName) {
            myName = newName;
            localStorage.dropfile_name = myName;
            $('#myNameDisplay').textContent = myName;
            sendWs({ t: 'info', name: myName, type: myDevType, platform: myPlatform, pairs: pairedSecrets });
          }
          const newWs = scrim.querySelector('#settingServerInput').value.trim();
          if (newWs !== (localStorage.custom_signaling_ws || '')) {
            localStorage.custom_signaling_ws = newWs;
            if (ws) ws.close();
          }
          localStorage.dropfile_sounds = scrim.querySelector('#settingSounds').checked ? '1' : '0';
          close();
          showToast(t('save'));
        }
      }
    ]
  );
}

function showHistoryModal() {
  const itemsHtml = transferHistory.length ? transferHistory.map(item => `
    <div class="file-preview-card" style="margin-bottom:8px">
      <div class="file-preview-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
      </div>
      <div class="file-preview-info" style="flex:1">
        <span class="file-preview-name">${esc(item.name)}</span>
        <span class="file-preview-size">${fmtSize(item.size)} · ${item.type === 'sent' ? 'Sent to' : 'From'} ${esc(item.peer)}</span>
      </div>
      ${item.blobUrl ? `
        <a href="${item.blobUrl}" download="${esc(item.name)}" class="btn primary" style="padding:6px 12px;font-size:0.8rem">${t('download')}</a>
      ` : ''}
    </div>
  `).join('') : `<p style="text-align:center;color:var(--text-muted);padding:24px">${t('noHistory')}</p>`;

  openModal(
    t('recentTransfers'),
    `<div style="max-height:360px;overflow-y:auto">${itemsHtml}</div>`,
    [{ label: t('close'), className: 'primary', onClick: close => close() }]
  );
}

// -----------------------------------------------------------------------------
// Drag & Drop & File Picker Handlers
// -----------------------------------------------------------------------------
let dragCounter = 0;
const dropOverlayEl = () => $('#dropZoneOverlay');

window.addEventListener('dragenter', e => {
  e.preventDefault();
  dragCounter++;
  const overlay = dropOverlayEl();
  if (overlay) {
    overlay.hidden = false;
    overlay.style.display = 'grid';
  }
});

window.addEventListener('dragleave', e => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter <= 0) {
    dragCounter = 0;
    const overlay = dropOverlayEl();
    if (overlay) {
      overlay.hidden = true;
      overlay.style.display = 'none';
    }
  }
});

window.addEventListener('dragover', e => e.preventDefault());

window.addEventListener('drop', e => {
  e.preventDefault();
  dragCounter = 0;
  const overlay = dropOverlayEl();
  if (overlay) {
    overlay.hidden = true;
    overlay.style.display = 'none';
  }

  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
    if (peers.length === 1) {
      sendFilesToPeer(peers[0].id, e.dataTransfer.files);
    } else if (peers.length > 1) {
      showToast(t('dropHelp'));
    }
  }
});

$('#pickFiles').onchange = e => {
  if (targetPeerId && e.target.files && e.target.files.length) {
    sendFilesToPeer(targetPeerId, e.target.files);
  }
  e.target.value = '';
};

// -----------------------------------------------------------------------------
// Radar Canvas Animation
// -----------------------------------------------------------------------------
const canvas = $('#radar');
const ctx = canvas.getContext('2d');
let rings = [];
let ringTimer = 0;
let lastTimestamp = 0;

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function drawRadar(ts) {
  const dt = Math.min(0.05, (ts - lastTimestamp) / 1000);
  lastTimestamp = ts;

  ringTimer += dt;
  if (ringTimer > 1.8) {
    ringTimer = 0;
    rings.push(0);
  }

  rings = rings.map(r => r + dt * 0.12).filter(r => r < 1);

  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const maxRadius = Math.hypot(window.innerWidth / 2, window.innerHeight / 2);
  const colorRgb = document.documentElement.dataset.theme === 'light' ? '37, 99, 235' : '0, 240, 255';

  rings.forEach(r => {
    ctx.strokeStyle = `rgba(${colorRgb}, ${(1 - r) * 0.25})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r * maxRadius, 0, Math.PI * 2);
    ctx.stroke();
  });

  requestAnimationFrame(drawRadar);
}

// -----------------------------------------------------------------------------
// URL Deep Actions (?room=..., ?pair=...)
// -----------------------------------------------------------------------------
function handleUrlParams() {
  const q = new URLSearchParams(location.search);
  const roomCode = q.get('room');
  const pairCode = q.get('pair');

  if (roomCode) {
    sendWs({ t: 'join-room', code: roomCode.toUpperCase() });
  }
  if (pairCode) {
    sendWs({ t: 'pair-confirm', code: pairCode });
  }
  if ([...q.keys()].length) {
    history.replaceState(null, '', location.pathname);
  }
}

// -----------------------------------------------------------------------------
// Navigation Bar Events
// -----------------------------------------------------------------------------
$('#netStatusBtn').onclick = showRoomModal;
$('#roomQrBtn').onclick = () => {
  // In a room: show its QR code. Not in a room: create one and show its QR code.
  if (currentRoom) return showRoomQrModal(currentRoom);
  justCreatedRoom = true;
  if (!joinRoomByCode(generateRoomCode())) justCreatedRoom = false;
};
$('#roomBtn').onclick = showRoomModal;
$('#emptyRoomBtn').onclick = showRoomModal;
$('#settingsBtn').onclick = showSettingsModal;
$('#historyBtn').onclick = showHistoryModal;

$('#me').onclick = () => {
  openModal(
    t('deviceName'),
    `
      <div class="form-group">
        <input type="text" id="renameInput" class="input-text" maxlength="32" value="${esc(myName)}">
      </div>
    `,
    [
      { label: t('cancel'), className: 'ghost', onClick: close => close() },
      {
        label: t('save'),
        className: 'primary',
        onClick: (close, scrim) => {
          const val = scrim.querySelector('#renameInput').value.trim();
          if (val) {
            myName = val;
            localStorage.dropfile_name = myName;
            $('#myNameDisplay').textContent = myName;
            sendWs({ t: 'info', name: myName, type: myDevType, platform: myPlatform, pairs: pairedSecrets });
          }
          close();
        }
      }
    ],
    scrim => scrim.querySelector('#renameInput').select()
  );
};

$('#themeBtn').onclick = () => {
  const current = document.documentElement.dataset.theme || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.dropfile_theme = next;
  $('meta[name=theme-color]').content = next === 'dark' ? '#080c18' : '#f4f7fc';
};

// -----------------------------------------------------------------------------
// Application Initialization
// -----------------------------------------------------------------------------
(function init() {
  // Theme initialization
  const savedTheme = localStorage.dropfile_theme || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = savedTheme;
  $('meta[name=theme-color]').content = savedTheme === 'dark' ? '#080c18' : '#f4f7fc';

  // Apply language
  applyLanguage(currentLang);

  // Discover local network interfaces & IP
  fetchNetworkInfo();

  // Connect to signaling server
  connectSignaling();

  // Start radar animation loop
  requestAnimationFrame(drawRadar);

  // Service Worker for PWA
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
})();