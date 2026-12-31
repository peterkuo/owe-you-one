'use strict';

// Core state & constants
const SCHEMA_VERSION = 1;
const STORAGE_LANG = 'owe-you-one.language';
const STORAGE_PREFS = 'owe-you-one.prefs';
const STORAGE_TORN = 'owe-you-one.torn';
const MAX_TO = 40;
const MAX_FOR = 180;
const MAX_NOTE = 80;
const MAX_FROM = 40;
const MAX_SEAL = 2;
const TEAR_THRESHOLD = 0.78;
const TEMPLATE_KEYS = ['tpl1', 'tpl2', 'tpl3', 'tpl4', 'tpl5', 'tpl6'];

const el = id => document.getElementById(id);

// Safe browser storage helpers (prevent white screen in private mode / quota / corrupt JSON)
function safeRead(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function safeWrite(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

function safeRemove(key) {
  try { localStorage.removeItem(key); } catch {}
}

function safeReadJson(key, fallback) {
  const raw = safeRead(key);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    return parsed;
  } catch {
    safeRemove(key);
    return fallback;
  }
}

// Global error escape hatch
const errorBanner = el('errorBanner');
function showFatalBanner() {
  if (errorBanner) errorBanner.hidden = false;
}
window.addEventListener('error', () => showFatalBanner());
window.addEventListener('unhandledrejection', () => showFatalBanner());
el('errorReload').onclick = () => {
  errorBanner.hidden = true;
  if (location.protocol === 'file:') openComposerView(false);
  else location.assign(location.pathname + location.search + location.hash);
};
el('errorReset').onclick = () => {
  safeRemove(STORAGE_LANG);
  safeRemove(STORAGE_PREFS);
  safeRemove(STORAGE_TORN);
  errorBanner.hidden = true;
  if (location.protocol === 'file:') {
    location.hash = '';
    openComposerView(false);
  } else {
    location.assign(location.pathname + location.search);
  }
};

// Version & Language setup
const displayVer = RELEASE + ' · Beta';
el('version').textContent = displayVer;

const language = el('language');
const dialog = document.querySelector('dialog');
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
if (!choice) {
  choice = matchLanguage(safeRead(STORAGE_LANG));
}

language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  language.add(new Option(text.name, code));
}

function activeLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function t(key) {
  const lang = activeLang();
  return messages[lang]?.[key] ?? messages.en[key] ?? key;
}

// Safe inline **bold** renderer (R034, strictly DOM nodes, zero innerHTML)
function setRichText(node, text) {
  while (node.firstChild) node.removeChild(node.firstChild);
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      node.appendChild(strong);
    } else if (part) {
      node.appendChild(document.createTextNode(part));
    }
  }
}

// Preferences (sound on/off)
function loadPrefs() {
  const data = safeReadJson(STORAGE_PREFS, null);
  if (data && data.schemaVersion === SCHEMA_VERSION && typeof data.sound === 'boolean') {
    return { schemaVersion: SCHEMA_VERSION, sound: data.sound };
  }
  return { schemaVersion: SCHEMA_VERSION, sound: true };
}

let prefs = loadPrefs();
function savePrefs() {
  safeWrite(STORAGE_PREFS, JSON.stringify(prefs));
}

const soundToggle = el('soundToggle');
soundToggle.checked = prefs.sound;
soundToggle.onchange = () => {
  prefs.sound = soundToggle.checked;
  savePrefs();
  if (!prefs.sound) foley.suspendNow();
};

// Torn receipt local archive (keyed by deterministic ref)
function loadTornMap() {
  const data = safeReadJson(STORAGE_TORN, null);
  if (data && data.schemaVersion === SCHEMA_VERSION && data.items && typeof data.items === 'object') {
    return data.items;
  }
  return {};
}

function recordTorn(ref, isoDate) {
  const items = loadTornMap();
  items[ref] = isoDate;
  // Cap retained receipts at 60 entries to keep storage light
  const keys = Object.keys(items);
  if (keys.length > 60) {
    keys.sort((a, b) => String(items[a]).localeCompare(String(items[b])));
    for (let i = 0; i < keys.length - 60; i++) delete items[keys[i]];
  }
  safeWrite(STORAGE_TORN, JSON.stringify({ schemaVersion: SCHEMA_VERSION, items }));
}

// Pure JS Web Audio paper & stamp foley (R020 compliant: zero silent loops, auto-suspend)
const foley = (() => {
  let ctx = null;
  let noiseBuf = null;
  let suspendTimer = null;

  function ensureContext() {
    if (!prefs.sound) return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!ctx) {
      try { ctx = new AudioCtor(); } catch { return null; }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!noiseBuf && ctx) {
      const len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const out = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Slightly colored papery noise
        out[i] = (last * 0.32 + white * 0.68);
        last = out[i];
      }
    }
    clearTimeout(suspendTimer);
    suspendTimer = setTimeout(() => suspendNow(), 2500);
    return ctx;
  }

  function suspendNow() {
    clearTimeout(suspendTimer);
    suspendTimer = null;
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function playStamp() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Muffled wood thump
    const osc = c.createOscillator();
    const oscGain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.085);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.24, now + 0.008);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(oscGain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    // Subtle paper contact crispness
    if (noiseBuf) {
      const grain = c.createBufferSource();
      grain.buffer = noiseBuf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.Q.setValueAtTime(1.1, now);
      const g = c.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      grain.connect(bp).connect(g).connect(c.destination);
      grain.start(now, Math.random() * 0.25, 0.05);
    }
  }

  function playTearStep(intensity = 0.6) {
    const c = ensureContext();
    if (!c || !noiseBuf) return;
    const now = c.currentTime;
    const grain = c.createBufferSource();
    grain.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900 + Math.random() * 1400, now);
    bp.Q.setValueAtTime(2.4, now);
    const g = c.createGain();
    const amp = Math.min(0.14, 0.04 + intensity * 0.08);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    grain.connect(bp).connect(g).connect(c.destination);
    grain.start(now, Math.random() * 0.35, 0.055);
  }

  function playTearSnap() {
    const c = ensureContext();
    if (!c || !noiseBuf) return;
    const now = c.currentTime;
    // Layered crisp rip across perforation
    const grain = c.createBufferSource();
    grain.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1500, now);
    bp.frequency.exponentialRampToValueAtTime(4200, now + 0.12);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.24);
    bp.Q.setValueAtTime(1.5, now);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.08, now + 0.11);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    grain.connect(bp).connect(g).connect(c.destination);
    grain.start(now, 0.04, 0.28);

    // Quick final snap transient
    const snap = c.createBufferSource();
    snap.buffer = noiseBuf;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3000, now + 0.14);
    const sg = c.createGain();
    sg.gain.setValueAtTime(0.16, now + 0.14);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    snap.connect(hp).connect(sg).connect(c.destination);
    snap.start(now + 0.14, 0.18, 0.07);
  }

  function playPaperFlip() {
    const c = ensureContext();
    if (!c || !noiseBuf) return;
    const now = c.currentTime;
    const grain = c.createBufferSource();
    grain.buffer = noiseBuf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    grain.connect(lp).connect(g).connect(c.destination);
    grain.start(now, Math.random() * 0.2, 0.14);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') suspendNow();
  });
  window.addEventListener('pagehide', suspendNow);

  return { playStamp, playTearStep, playTearSnap, playPaperFlip, suspendNow };
})();

// Toast feedback (Top Layer via Popover API, non-shifting, ~1.8s)
let toastTimer = null;
let toastHideTimer = null;
const toastEl = el('toast');
function showToast(text) {
  if (!toastEl) return;
  clearTimeout(toastTimer);
  clearTimeout(toastHideTimer);
  toastEl.textContent = text;
  toastEl.hidden = false;
  if (typeof toastEl.showPopover === 'function') {
    try {
      if (!toastEl.matches(':popover-open')) toastEl.showPopover();
    } catch {}
  }
  requestAnimationFrame(() => toastEl.classList.add('is-visible'));
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
    toastHideTimer = setTimeout(() => {
      if (typeof toastEl.hidePopover === 'function') {
        try {
          if (toastEl.matches(':popover-open')) toastEl.hidePopover();
        } catch {}
      }
      toastEl.hidden = true;
    }, 220);
  }, 1850);
}

// Helpers for voucher data, serial number, date, deterministic FNV-1a ref
function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateTime(iso) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day} ${hh}:${mm}`;
  } catch {
    return iso;
  }
}

function randomSerial() {
  return String(Math.floor(100 + Math.random() * 9899)).padStart(4, '0');
}

function computeRef(payload) {
  const rawKey = [payload.n, payload.d, payload.t, payload.f, payload.m, payload.s, payload.c, payload.sh].join('|');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < rawKey.length; i++) {
    h ^= rawKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const code = h.toString(36).toUpperCase().padStart(6, '0').slice(-6);
  return code.slice(0, 3) + '-' + code.slice(3, 6);
}

// Base64URL Unicode encoder/decoder (zero external deps, works in file://)
function encodeVoucher(payload) {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function decodeVoucher(b64) {
  if (!b64 || typeof b64 !== 'string' || b64.length > 2400) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(b64)) return null;
  try {
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64.replaceAll('-', '+').replaceAll('_', '/') + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.v !== 1) return null;
    const cleanStr = (val, max) => (typeof val === 'string' ? val.trim().slice(0, max) : '');
    const f = cleanStr(raw.f, MAX_FOR);
    if (!f) return null;
    const n = /^\d{1,6}$/.test(String(raw.n ?? '')) ? String(raw.n).padStart(4, '0') : '0001';
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.d ?? '')) ? String(raw.d) : todayIso();
    const aNum = Number(raw.a);
    const a = Number.isFinite(aNum) ? Math.max(-6, Math.min(6, Math.round(aNum * 10) / 10)) : -3.2;
    return {
      v: 1,
      n,
      d,
      t: cleanStr(raw.t, MAX_TO),
      f,
      m: cleanStr(raw.m, MAX_NOTE),
      s: cleanStr(raw.s, MAX_FROM) || '—',
      c: cleanStr(raw.c, MAX_SEAL),
      sh: raw.sh === 'rd' ? 'rd' : 'sq',
      a
    };
  } catch {
    return null;
  }
}

function buildShareUrl(payload) {
  const hash = '#v=' + encodeVoucher(payload);
  const base = location.protocol === 'file:'
    ? location.href.split('#')[0]
    : (location.origin + location.pathname);
  return base + hash;
}

// App State
const state = {
  mode: 'compose', // 'compose' | 'ticket'
  preview: false,
  selectedTpl: null,
  serial: randomSerial(),
  date: todayIso(),
  sealShape: 'sq',
  stamped: false,
  sealAngle: -3.6,
  activeTicket: null,
  torn: false,
  tornAt: null,
  flipped: false,
  shareReadyUrl: ''
};

// Expose busy check for site.js update guard
window.isAppBusy = () => {
  if (state.mode === 'ticket' && state.preview) return true;
  if (el('forInput')?.value.trim() || el('toInput')?.value.trim() || el('noteInput')?.value.trim()) return true;
  return false;
};

// Seal text helper (uses manual seal input, else first grapheme of From, else localized stamp char)
function resolveSealChar(manual, fromText) {
  const cleaned = (manual || '').trim();
  if (cleaned) return cleaned.slice(0, MAX_SEAL);
  const f = (fromText || '').trim();
  if (f && f !== '—') {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      const segs = [...new Intl.Segmenter(activeLang(), { granularity: 'grapheme' }).segment(f)];
      if (segs[0]?.segment) return segs[0].segment.slice(0, 2);
    }
    return [...f][0] || t('sealFallback');
  }
  return t('sealFallback');
}

function currentComposerPayload() {
  const toVal = el('toInput').value.trim().slice(0, MAX_TO);
  const forVal = el('forInput').value.trim().slice(0, MAX_FOR);
  const noteVal = el('noteInput').value.trim().slice(0, MAX_NOTE);
  const fromVal = el('fromInput').value.trim().slice(0, MAX_FROM) || t('defaultFrom');
  const sealChar = resolveSealChar(el('sealInput').value, fromVal);
  return {
    v: 1,
    n: state.serial,
    d: state.date,
    t: toVal,
    f: forVal,
    m: noteVal,
    s: fromVal,
    c: sealChar,
    sh: state.sealShape,
    a: state.sealAngle
  };
}

function syncComposerVisuals() {
  el('composerNo').textContent = 'No. ' + state.serial;
  el('composerDate').textContent = state.date;
  const fLen = el('forInput').value.length;
  el('charCount').textContent = `${fLen} / ${MAX_FOR}`;
  const sealEl = el('composerSeal');
  const previewSeal = resolveSealChar(el('sealInput').value, el('fromInput').value);
  sealEl.textContent = previewSeal;
  sealEl.classList.toggle('seal-sq', state.sealShape === 'sq');
  sealEl.classList.toggle('seal-rd', state.sealShape === 'rd');
  sealEl.style.setProperty('--seal-angle', state.sealAngle + 'deg');
  sealEl.classList.toggle('is-stamped', state.stamped);
  el('stampLabel').textContent = state.stamped ? t('stampDone') : t('stampBtn');

  el('shapeIconRect').hidden = state.sealShape === 'rd';
  el('shapeIconCircle').hidden = state.sealShape !== 'rd';
  const shapeLabel = state.sealShape === 'rd' ? t('sealShapeRound') : t('sealShapeSquare');
  el('sealShapeBtn').dataset.shape = state.sealShape;
  el('sealShapeBtn').setAttribute('aria-pressed', String(state.sealShape === 'rd'));
  el('sealShapeBtn').setAttribute('aria-label', shapeLabel);
  el('sealShapeBtn').setAttribute('title', shapeLabel);
}

function renderTemplates() {
  const list = el('templateList');
  while (list.firstChild) list.removeChild(list.firstChild);
  TEMPLATE_KEYS.forEach(key => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tpl-chip';
    btn.dataset.tpl = key;
    btn.textContent = t(key + 'Short');
    btn.setAttribute('aria-pressed', String(state.selectedTpl === key));
    btn.onclick = () => {
      state.selectedTpl = key;
      el('forInput').value = t(key + 'Body');
      if (!el('noteInput').value.trim()) {
        el('noteInput').value = t('defaultNote');
      }
      el('sharePanel').hidden = true;
      state.shareReadyUrl = '';
      renderTemplates();
      syncComposerVisuals();
    };
    list.appendChild(btn);
  });
}

// Composer interactions
el('rerollNo').onclick = () => {
  state.serial = randomSerial();
  el('sharePanel').hidden = true;
  syncComposerVisuals();
};

['toInput', 'forInput', 'noteInput', 'fromInput', 'sealInput'].forEach(id => {
  el(id).addEventListener('input', () => {
    if (id === 'forInput' && state.selectedTpl && el('forInput').value !== t(state.selectedTpl + 'Body')) {
      state.selectedTpl = null;
      renderTemplates();
    }
    el('sharePanel').hidden = true;
    state.shareReadyUrl = '';
    syncComposerVisuals();
  });
});

el('sealShapeBtn').onclick = () => {
  state.sealShape = state.sealShape === 'sq' ? 'rd' : 'sq';
  el('sharePanel').hidden = true;
  syncComposerVisuals();
};

el('stampBtn').onclick = () => {
  state.sealAngle = Math.round((-5.5 + Math.random() * 11) * 10) / 10;
  state.stamped = true;
  el('sharePanel').hidden = true;
  const sealEl = el('composerSeal');
  sealEl.classList.add('is-press');
  syncComposerVisuals();
  foley.playStamp();
  setTimeout(() => sealEl.classList.remove('is-press'), 110);
};

function requireForText() {
  if (!el('forInput').value.trim()) {
    showToast(t('emptyForNotice'));
    el('forInput').focus();
    return false;
  }
  return true;
}

el('createLinkBtn').onclick = async () => {
  if (!requireForText()) return;
  if (!state.stamped) {
    state.stamped = true;
    state.sealAngle = Math.round((-4.5 + Math.random() * 9) * 10) / 10;
    syncComposerVisuals();
    foley.playStamp();
  }
  const payload = currentComposerPayload();
  const url = buildShareUrl(payload);
  state.shareReadyUrl = url;
  el('shareUrl').value = url;
  el('sharePanel').hidden = false;
  el('nativeShareBtn').hidden = typeof navigator.share !== 'function';
  el('fileProtoNote').hidden = location.protocol !== 'file:';
  const copied = await copyText(url, true);
  showToast(copied ? t('linkCreatedCopiedToast') : t('linkCreatedToast'));
};

el('copyLinkBtn').onclick = () => copyText(el('shareUrl').value || state.shareReadyUrl);

el('nativeShareBtn').onclick = async () => {
  const url = el('shareUrl').value || state.shareReadyUrl;
  if (!url || typeof navigator.share !== 'function') return;
  try {
    await navigator.share({
      title: t('appName'),
      text: t('shareMessage'),
      url
    });
  } catch (err) {
    if (err && err.name !== 'AbortError') {
      copyText(url);
    }
  }
};

el('previewBtn').onclick = () => {
  if (!requireForText()) return;
  if (!state.stamped) {
    state.stamped = true;
    syncComposerVisuals();
  }
  openTicketView(currentComposerPayload(), true);
};

async function copyText(text, silent = false) {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      if (!silent) showToast(t('copiedToast'));
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    tmp.setAttribute('readonly', '');
    tmp.style.position = 'fixed';
    tmp.style.opacity = '0';
    document.body.appendChild(tmp);
    tmp.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(tmp);
    if (!silent) showToast(ok ? t('copiedToast') : t('copyFailedToast'));
    return Boolean(ok);
  } catch {
    if (!silent) showToast(t('copyFailedToast'));
    return false;
  }
}

// Ticket View & Interactive Tear Physics
const ticketStack = el('ticketStack');
const stubCard = el('stubCard');
const tearSlider = el('tearSlider');
const tearSeam = el('tearSeam');

let tearProgress = 0;
let dragging = false;
let dragStartX = 0;
let dragMaxDx = 0;
let maxDragPx = 220;
let lastStepProgress = 0;

function updateTearVisuals(p) {
  tearProgress = Math.max(0, Math.min(1, p));
  ticketStack.style.setProperty('--tear-p', String(tearProgress));
  const handlePx = tearProgress * maxDragPx;
  tearSlider.style.setProperty('--handle-x', `${handlePx}px`);
  tearSlider.setAttribute('aria-valuenow', String(Math.round(tearProgress * 100)));
}

function measureMaxDrag() {
  const seamW = tearSeam.getBoundingClientRect().width || 300;
  const handleW = tearSlider.getBoundingClientRect().width || 140;
  maxDragPx = Math.max(24, seamW - handleW - 24);
}

function getReplySenderName() {
  const s = (state.activeTicket?.s || '').trim();
  if (!s || s === '—') return '';
  for (const dict of Object.values(messages)) {
    if (dict.defaultFrom && s === dict.defaultFrom) return '';
  }
  return s;
}

function updateWriteNewBtn() {
  const btn = el('writeNewBtn');
  if (!btn) return;
  btn.hidden = state.preview;
  if (!state.preview && state.torn) {
    const sender = getReplySenderName();
    btn.textContent = sender ? t('replyVoucherBtn').replace('{name}', sender) : t('writeNewBtn');
  } else {
    btn.textContent = t('writeNewBtn');
  }
}

function completeTear(silent = false) {
  if (state.torn) return;
  state.torn = true;
  if (!state.tornAt) state.tornAt = new Date().toISOString();
  const ref = computeRef(state.activeTicket);
  if (!state.preview) {
    recordTorn(ref, state.tornAt);
  }
  updateTearVisuals(1);
  ticketStack.classList.remove('is-dragging');
  ticketStack.classList.add('is-torn');
  el('tornTime').textContent = t('tornOn') + ' ' + formatDateTime(state.tornAt);
  el('savePngBtn').hidden = false;
  el('flipStubBtn').hidden = false;
  el('untearBtn').hidden = !state.preview;
  el('localTornNote').hidden = state.preview;
  updateWriteNewBtn();
  if (!silent) {
    foley.playTearSnap();
    setTimeout(() => {
      if (state.torn && state.mode === 'ticket') {
        state.flipped = true;
        stubCard.classList.add('is-flipped');
        updateFlipBtnLabel();
        foley.playPaperFlip();
      }
    }, 340);
  } else {
    state.flipped = true;
    stubCard.classList.add('is-flipped');
    updateFlipBtnLabel();
  }
}

function resetTearState() {
  state.torn = false;
  state.tornAt = null;
  state.flipped = false;
  ticketStack.classList.remove('is-torn', 'is-dragging');
  stubCard.classList.remove('is-flipped');
  el('savePngBtn').hidden = true;
  el('flipStubBtn').hidden = true;
  el('untearBtn').hidden = true;
  el('localTornNote').hidden = true;
  updateTearVisuals(0);
  updateFlipBtnLabel();
  updateWriteNewBtn();
}

function updateFlipBtnLabel() {
  el('flipStubBtn').textContent = state.flipped ? t('showStubFront') : t('flipStubBtn');
}

function openTicketView(payload, isPreview) {
  state.mode = 'ticket';
  state.preview = Boolean(isPreview);
  state.activeTicket = payload;
  el('composerView').hidden = true;
  el('ticketView').hidden = false;
  el('previewBanner').hidden = !state.preview;

  const ref = computeRef(payload);
  el('ticketNo').textContent = 'No. ' + payload.n;
  el('stubNo').textContent = 'No. ' + payload.n;
  el('ticketToRow').hidden = !payload.t;
  el('ticketTo').textContent = payload.t;
  el('ticketFor').textContent = payload.f;
  el('ticketNote').hidden = !payload.m;
  el('ticketNote').textContent = payload.m;
  el('ticketFrom').textContent = payload.s;
  el('ticketDate').textContent = payload.d;

  const sealEl = el('ticketSeal');
  sealEl.textContent = payload.c || resolveSealChar('', payload.s);
  sealEl.classList.toggle('seal-sq', payload.sh !== 'rd');
  sealEl.classList.toggle('seal-rd', payload.sh === 'rd');
  sealEl.style.setProperty('--seal-angle', (payload.a ?? -3.2) + 'deg');

  el('stubSummary').textContent = payload.f;
  el('stubRef').textContent = 'REF ' + ref;
  el('stubBackRef').textContent = 'REF ' + ref;

  resetTearState();
  if (!state.preview) {
    const tornMap = loadTornMap();
    if (tornMap[ref]) {
      state.tornAt = tornMap[ref];
      completeTear(true);
    }
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function openComposerView(clearHash = true) {
  state.mode = 'compose';
  state.preview = false;
  el('ticketView').hidden = true;
  el('composerView').hidden = false;
  if (clearHash && location.hash) {
    if (location.protocol !== 'file:') {
      history.replaceState(null, '', location.href.split('#')[0]);
    } else {
      location.hash = '';
    }
  }
  syncComposerVisuals();
}

el('backToEditBtn').onclick = () => openComposerView(false);
el('writeNewBtn').onclick = () => {
  if (!state.preview) {
    const replyTo = state.torn ? getReplySenderName() : '';
    state.serial = randomSerial();
    state.date = todayIso();
    state.stamped = false;
    state.selectedTpl = null;
    el('toInput').value = replyTo;
    el('forInput').value = '';
    el('noteInput').value = '';
    el('sharePanel').hidden = true;
    renderTemplates();
  }
  openComposerView(true);
};

el('untearBtn').onclick = () => {
  resetTearState();
  foley.playPaperFlip();
};

el('flipStubBtn').onclick = () => {
  if (!state.torn) return;
  state.flipped = !state.flipped;
  stubCard.classList.toggle('is-flipped', state.flipped);
  updateFlipBtnLabel();
  foley.playPaperFlip();
};

el('ticketShareBtn').onclick = () => {
  if (!state.activeTicket) return;
  const url = buildShareUrl(state.activeTicket);
  copyText(url);
};

// Pointer drag on tear handle (respects RTL direction cleanly!)
tearSlider.addEventListener('pointerdown', event => {
  if (state.torn || event.button > 0) return;
  event.preventDefault();
  measureMaxDrag();
  dragging = true;
  dragStartX = event.clientX;
  dragMaxDx = 0;
  lastStepProgress = tearProgress;
  tearSlider.classList.remove('is-nudge');
  tearSlider.classList.add('is-dragging');
  ticketStack.classList.add('is-dragging');
  try { tearSlider.setPointerCapture(event.pointerId); } catch {}
});

tearSlider.addEventListener('pointermove', event => {
  if (!dragging || state.torn) return;
  const isRtl = document.documentElement.dir === 'rtl';
  const rawDx = isRtl ? (dragStartX - event.clientX) : (event.clientX - dragStartX);
  dragMaxDx = Math.max(dragMaxDx, Math.abs(rawDx));
  const nextP = Math.max(0, Math.min(1, rawDx / maxDragPx));
  updateTearVisuals(nextP);
  if (Math.abs(nextP - lastStepProgress) > 0.085 && nextP > 0.06) {
    foley.playTearStep(Math.min(1, Math.abs(nextP - lastStepProgress) * 4));
    lastStepProgress = nextP;
  }
  if (nextP >= TEAR_THRESHOLD) {
    dragging = false;
    tearSlider.classList.remove('is-dragging');
    try { tearSlider.releasePointerCapture(event.pointerId); } catch {}
    completeTear(false);
  }
});

function endDrag(event) {
  if (!dragging) return;
  dragging = false;
  tearSlider.classList.remove('is-dragging');
  ticketStack.classList.remove('is-dragging');
  try { tearSlider.releasePointerCapture(event.pointerId); } catch {}
  if (tearProgress >= TEAR_THRESHOLD) {
    completeTear(false);
  } else {
    updateTearVisuals(0);
    if (dragMaxDx < 8) {
      tearSlider.classList.remove('is-nudge');
      void tearSlider.offsetWidth;
      tearSlider.classList.add('is-nudge');
      showToast(t('slideHintToast'));
    }
  }
}

tearSlider.addEventListener('animationend', () => tearSlider.classList.remove('is-nudge'));

tearSlider.addEventListener('pointerup', endDrag);
tearSlider.addEventListener('pointercancel', endDrag);

// Full keyboard accessibility for tearing
tearSlider.addEventListener('keydown', event => {
  if (state.torn) return;
  const isRtl = document.documentElement.dir === 'rtl';
  const forward = isRtl ? 'ArrowLeft' : 'ArrowRight';
  const back = isRtl ? 'ArrowRight' : 'ArrowLeft';
  if (event.key === 'Enter' || event.key === ' ' || event.key === 'End') {
    event.preventDefault();
    measureMaxDrag();
    completeTear(false);
  } else if (event.key === forward) {
    event.preventDefault();
    measureMaxDrag();
    const nextP = Math.min(1, tearProgress + 0.2);
    updateTearVisuals(nextP);
    foley.playTearStep(0.7);
    if (nextP >= TEAR_THRESHOLD) completeTear(false);
  } else if (event.key === back) {
    event.preventDefault();
    measureMaxDrag();
    updateTearVisuals(Math.max(0, tearProgress - 0.2));
  }
});

window.addEventListener('resize', () => {
  if (state.mode === 'ticket' && !state.torn) {
    measureMaxDrag();
    updateTearVisuals(tearProgress);
  }
});

// Canvas 2D High-Res Vintage Keepsake Stub PNG Exporter
function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth) {
  const lines = [];
  const paragraphs = String(text || '').split('\n');
  for (const para of paragraphs) {
    if (!para) { lines.push(''); continue; }
    // Tokenize into whitespace-preserving words for Latin/space-separated scripts,
    // while keeping CJK characters individually breakable.
    const tokens = para.match(/(\s+|[^\s\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af]+|[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af])/gu) || [...para];
    let line = '';
    for (const token of tokens) {
      const test = line + token;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
        continue;
      }
      if (line.trim()) {
        lines.push(line.trimEnd());
        line = token.trimStart();
        if (!line) continue;
      } else {
        line = token;
      }
      // Fallback: break an overly long single word character by character
      if (ctx.measureText(line).width > maxWidth) {
        let piece = '';
        for (const ch of [...line]) {
          if (ctx.measureText(piece + ch).width > maxWidth && piece) {
            lines.push(piece);
            piece = ch;
          } else {
            piece += ch;
          }
        }
        line = piece;
      }
    }
    if (line.trim() || !lines.length) lines.push(line.trimEnd());
  }
  return lines;
}

function drawSealOnCanvas(ctx, cx, cy, size, char, shape, angleDeg) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);
  const half = size / 2;
  ctx.fillStyle = 'rgba(168, 72, 60, 0.08)';
  ctx.strokeStyle = 'rgba(168, 72, 60, 0.88)';
  ctx.lineWidth = 6;
  if (shape === 'rd') {
    ctx.beginPath();
    ctx.arc(0, 0, half, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, half - 9, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    drawRoundedRectPath(ctx, -half, -half, size, size, 12);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, -half + 9, -half + 9, size - 18, size - 18, 7);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(168, 72, 60, 0.9)';
  ctx.font = `700 ${char.length > 1 ? Math.round(size * 0.34) : Math.round(size * 0.48)}px Georgia, "Songti TC", "Noto Serif TC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, 0, 2);
  ctx.restore();
}

function exportStubPng() {
  const payload = state.activeTicket;
  if (!payload) return;
  try {
    const W = 1080;
    const H = 1360;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Canvas unavailable');

    // Warm parchment backdrop
    ctx.fillStyle = '#e9e2d4';
    ctx.fillRect(0, 0, W, H);

    // Deterministic gentle paper fibers
    let seed = 1337;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    ctx.fillStyle = 'rgba(90, 76, 56, 0.035)';
    for (let i = 0; i < 1600; i++) {
      ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
    }

    const cardX = 84;
    const cardW = W - cardX * 2;
    const topY = 96;
    const topH = 740;

    // Shadow under main slip
    ctx.fillStyle = 'rgba(44, 42, 37, 0.12)';
    drawRoundedRectPath(ctx, cardX + 6, topY + 10, cardW, topH, 16);
    ctx.fill();

    // Main voucher slip
    ctx.fillStyle = '#fbf8f1';
    ctx.strokeStyle = '#b6aa95';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, cardX, topY, cardW, topH, 14);
    ctx.fill();
    ctx.stroke();

    // Inner double-rule frame
    ctx.strokeStyle = '#d4cbba';
    ctx.lineWidth = 2;
    ctx.strokeRect(cardX + 24, topY + 24, cardW - 48, topH - 48);
    ctx.lineWidth = 1;
    ctx.strokeRect(cardX + 34, topY + 34, cardW - 68, topH - 68);

    // Header text
    const isRtl = activeLang() === 'ar';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#2c2a25';
    ctx.font = '700 42px Georgia, "Songti TC", "Noto Serif TC", serif';
    ctx.textAlign = isRtl ? 'right' : 'left';
    ctx.fillText(t('voucherTag'), isRtl ? cardX + cardW - 68 : cardX + 68, topY + 72, cardW - 300);

    ctx.fillStyle = '#5f594f';
    ctx.font = '400 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(t('originalCopy'), isRtl ? cardX + cardW - 68 : cardX + 68, topY + 130, cardW - 144);

    ctx.font = '600 28px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = isRtl ? 'left' : 'right';
    ctx.fillText('No. ' + payload.n, isRtl ? cardX + 68 : cardX + cardW - 68, topY + 80);

    // Dashed header divider
    ctx.strokeStyle = '#b6aa95';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(cardX + 66, topY + 186);
    ctx.lineTo(cardX + cardW - 66, topY + 186);
    ctx.stroke();
    ctx.setLineDash([]);

    // To row
    let cursorY = topY + 214;
    const contentX = isRtl ? cardX + cardW - 68 : cardX + 68;
    const contentW = cardW - 144;
    ctx.textAlign = isRtl ? 'right' : 'left';
    if (payload.t) {
      ctx.fillStyle = '#5f594f';
      ctx.font = '600 24px system-ui, sans-serif';
      ctx.fillText(t('toLabel') + '  ' + payload.t, contentX, cursorY, contentW);
      cursorY += 52;
    }

    // Main body promise text (auto-scales down so up to 180 chars never truncate)
    const footerTopY = topY + topH - 196;
    const noteReserve = payload.m ? 76 : 12;
    const maxBodyH = Math.max(180, footerTopY - cursorY - noteReserve);
    const bodyTiers = [
      { size: 44, lh: 60 },
      { size: 36, lh: 49 },
      { size: 30, lh: 41 },
      { size: 25, lh: 34 },
      { size: 22, lh: 30 }
    ];
    let chosenTier = bodyTiers[bodyTiers.length - 1];
    let bodyLines = [];
    for (const tier of bodyTiers) {
      ctx.font = `600 ${tier.size}px Georgia, "Songti TC", "Noto Serif TC", serif`;
      const lines = wrapCanvasText(ctx, payload.f, contentW);
      bodyLines = lines;
      chosenTier = tier;
      if (lines.length * tier.lh <= maxBodyH) break;
    }
    ctx.fillStyle = '#2c2a25';
    ctx.font = `600 ${chosenTier.size}px Georgia, "Songti TC", "Noto Serif TC", serif`;
    for (const ln of bodyLines) {
      if (cursorY + chosenTier.lh > footerTopY - (payload.m ? 42 : 0)) break;
      ctx.fillText(ln, contentX, cursorY, contentW);
      cursorY += chosenTier.lh;
    }

    if (payload.m) {
      ctx.fillStyle = '#5f594f';
      ctx.font = '400 24px system-ui, sans-serif';
      const noteLines = wrapCanvasText(ctx, payload.m, contentW).slice(0, 2);
      cursorY += 10;
      for (const ln of noteLines) {
        if (cursorY + 32 > footerTopY) break;
        ctx.fillText(ln, contentX, cursorY, contentW);
        cursorY += 32;
      }
    }

    // Footer From + Date + Personal Seal (clamped maxWidth so long names never collide with seal)
    const fromMaxW = cardW - 290;
    ctx.fillStyle = '#5f594f';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(t('fromLabel'), contentX, topY + topH - 178, fromMaxW);
    ctx.fillStyle = '#2c2a25';
    ctx.font = '700 36px Georgia, "Songti TC", "Noto Serif TC", serif';
    ctx.fillText(payload.s, contentX, topY + topH - 142, fromMaxW);
    ctx.fillStyle = '#766f62';
    ctx.font = '400 22px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(payload.d, contentX, topY + topH - 92, fromMaxW);

    const sealCx = isRtl ? cardX + 148 : cardX + cardW - 148;
    drawSealOnCanvas(ctx, sealCx, topY + topH - 134, 128, payload.c || t('sealFallback'), payload.sh, payload.a ?? -3.2);

    // Sawtooth tear edge between upper voucher and detached stub
    const stubY = topY + topH + 64;
    const stubH = 330;
    const teeth = 24;
    const toothW = cardW / teeth;

    ctx.save();
    ctx.translate(W / 2, stubY + stubH / 2);
    ctx.rotate(-0.015);
    ctx.translate(-W / 2, -(stubY + stubH / 2));

    // Stub shadow
    ctx.fillStyle = 'rgba(44, 42, 37, 0.13)';
    drawRoundedRectPath(ctx, cardX + 6, stubY + 12, cardW, stubH, 14);
    ctx.fill();

    // Stub card with serrated top edge
    ctx.fillStyle = '#f2ead9';
    ctx.strokeStyle = '#b6aa95';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cardX, stubY + 10);
    for (let i = 0; i < teeth; i++) {
      ctx.lineTo(cardX + (i + 0.5) * toothW, stubY - 4);
      ctx.lineTo(cardX + (i + 1) * toothW, stubY + 10);
    }
    ctx.lineTo(cardX + cardW, stubY + stubH - 12);
    ctx.quadraticCurveTo(cardX + cardW, stubY + stubH, cardX + cardW - 12, stubY + stubH);
    ctx.lineTo(cardX + 12, stubY + stubH);
    ctx.quadraticCurveTo(cardX, stubY + stubH, cardX, stubY + stubH - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stub inner box + Redeem stamp ("隨時來討")
    ctx.strokeStyle = '#d4cbba';
    ctx.lineWidth = 2;
    ctx.strokeRect(cardX + 26, stubY + 34, cardW - 52, stubH - 60);

    ctx.save();
    ctx.translate(W / 2, stubY + 148);
    ctx.rotate(-0.032);
    ctx.fillStyle = 'rgba(168, 72, 60, 0.06)';
    ctx.strokeStyle = 'rgba(168, 72, 60, 0.85)';
    ctx.lineWidth = 4;
    drawRoundedRectPath(ctx, -240, -64, 480, 128, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#a8483c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 50px Georgia, "Songti TC", "Noto Serif TC", serif';
    ctx.fillText(t('redeemStamp'), 0, -10, 440);
    ctx.fillStyle = '#5f594f';
    ctx.font = '400 22px system-ui, sans-serif';
    ctx.fillText(t('redeemSub'), 0, 36, 440);
    ctx.restore();

    const ref = computeRef(payload);
    ctx.fillStyle = '#766f62';
    ctx.font = '400 22px ui-monospace, Menlo, Consolas, monospace';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    const tsLabel = state.tornAt ? t('tornOn') + ' ' + formatDateTime(state.tornAt) : t('stubLabel');
    ctx.fillText(tsLabel, cardX + 56, stubY + stubH - 44);
    ctx.textAlign = 'right';
    ctx.fillText('REF ' + ref, cardX + cardW - 56, stubY + stubH - 44);
    ctx.restore();

    // Subtle bottom watermark
    ctx.fillStyle = '#766f62';
    ctx.font = '400 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${t('appName')} · ${RELEASE} by TaiOne`, W / 2, H - 56);

    const filename = `owe-you-one-${payload.n}.png`;
    const triggerDownload = dataOrBlobUrl => {
      const link = document.createElement('a');
      link.setAttribute('href', dataOrBlobUrl);
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(t('pngSavedToast'));
    };

    if (canvas.toBlob) {
      canvas.toBlob(blob => {
        if (!blob) { showToast(t('pngFailedToast')); return; }
        const blobUrl = URL.createObjectURL(blob);
        triggerDownload(blobUrl);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      }, 'image/png');
    } else {
      triggerDownload(canvas.toDataURL('image/png'));
    }
  } catch {
    showToast(t('pngFailedToast'));
  }
}

el('savePngBtn').onclick = exportStubPng;

// Translation engine
const RICH_KEYS = new Set(['helpIntro', 'helpSender', 'helpTear', 'helpPrivacy']);

function translate() {
  const code = activeLang();
  const dict = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.appName;
  el('appTitle').textContent = dict.appName;
  language.options[0].textContent = dict.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    el(id).setAttribute('aria-label', dict[id]);
  }
  el('rerollNo').setAttribute('aria-label', dict.newNoAria);
  el('stampBtn').setAttribute('aria-label', dict.stampBtn);
  el('tearSlider').setAttribute('aria-label', dict.slideToTear);

  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    const value = dict[key];
    if (typeof value !== 'string') continue;
    if (RICH_KEYS.has(key)) setRichText(node, value);
    else node.textContent = value;
  }
  for (const node of document.querySelectorAll('[data-placeholder]')) {
    const key = node.dataset.placeholder;
    if (dict[key]) node.setAttribute('placeholder', dict[key]);
  }

  const fb = el('feedback');
  if (fb) {
    const params = new URLSearchParams({ app: 'owe-you-one', v: RELEASE, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  const more = el('moreApps');
  if (more) {
    more.setAttribute('aria-label', dict.moreAppsAria);
  }
  if (state.torn && state.tornAt) {
    el('tornTime').textContent = dict.tornOn + ' ' + formatDateTime(state.tornAt);
  }
  updateFlipBtnLabel();
  updateWriteNewBtn();
  renderTemplates();
  syncComposerVisuals();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  if (choice) safeWrite(STORAGE_LANG, choice);
  else safeRemove(STORAGE_LANG);
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

// Help dialog wiring
el('help').onclick = () => dialog.showModal();
document.addEventListener('keydown', event => {
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (!dialog.open) {
      event.preventDefault();
      dialog.showModal();
    }
  }
});

// Parse incoming URL hash (#v=...)
function applyHashRoute(isInitial = false) {
  const hash = location.hash || '';
  if (!hash || hash === '#') {
    if (!isInitial && state.mode === 'ticket' && !state.preview) {
      openComposerView(false);
    }
    return;
  }
  const m = /^#v=([A-Za-z0-9_-]+)$/.exec(hash);
  if (!m) {
    if (hash.startsWith('#v=')) {
      showToast(t('invalidLinkNotice'));
    }
    return;
  }
  const decoded = decodeVoucher(m[1]);
  if (!decoded) {
    showToast(t('invalidLinkNotice'));
    openComposerView(false);
    return;
  }
  openTicketView(decoded, false);
}

window.addEventListener('hashchange', () => applyHashRoute(false));

// Initial boot
translate();
applyHashRoute(true);

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
