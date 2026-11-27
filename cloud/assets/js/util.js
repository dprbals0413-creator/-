/* util.js — helpers, icons, overlays */
(function (global) {
  'use strict';

  const App = global.App = global.App || {};

  /* ---------------------------------------------------------
     Icons (24x24 stroke)
     --------------------------------------------------------- */
  const ICONS = {
    home: '<path d="M4 10.6 12 4l8 6.6V19a1.6 1.6 0 0 1-1.6 1.6h-3.9v-5.7H9.5v5.7H5.6A1.6 1.6 0 0 1 4 19z"/>',
    folder: '<path d="M3.6 7.2A1.8 1.8 0 0 1 5.4 5.4h3.4l2 2.1h7.8a1.8 1.8 0 0 1 1.8 1.8v7.5a1.8 1.8 0 0 1-1.8 1.8H5.4a1.8 1.8 0 0 1-1.8-1.8z"/>',
    'folder-plus': '<path d="M3.6 7.2A1.8 1.8 0 0 1 5.4 5.4h3.4l2 2.1h7.8a1.8 1.8 0 0 1 1.8 1.8v7.5a1.8 1.8 0 0 1-1.8 1.8H5.4a1.8 1.8 0 0 1-1.8-1.8z"/><path d="M12 11.4v5.2M9.4 14h5.2"/>',
    bell: '<path d="M18 15.5v-4.7a6 6 0 1 0-12 0v4.7L4.2 18.3h15.6z"/><path d="M10 20.4a2 2 0 0 0 4 0"/>',
    user: '<circle cx="12" cy="8.2" r="3.6"/><path d="M5.2 20c.5-3.4 3.4-5.5 6.8-5.5s6.3 2.1 6.8 5.5"/>',
    users: '<circle cx="9" cy="8.6" r="3.2"/><path d="M3.4 19.4c.4-3 2.8-4.9 5.6-4.9s5.2 1.9 5.6 4.9"/><path d="M16 5.7a3 3 0 0 1 0 5.9"/><path d="M17.4 14.7c1.8.5 3 2.2 3.3 4.4"/>',
    search: '<circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8 20.5 20.5"/>',
    plus: '<path d="M12 5.2v13.6M5.2 12h13.6"/>',
    download: '<path d="M12 4.2v10.9"/><path d="m8.2 11.4 3.8 3.7 3.8-3.7"/><path d="M5.4 19.4h13.2"/>',
    upload: '<path d="M12 19.2V8.3"/><path d="m8.2 12.1 3.8-3.8 3.8 3.8"/><path d="M5.4 4.8h13.2"/>',
    share: '<circle cx="17.5" cy="6.4" r="2.7"/><circle cx="6.5" cy="12" r="2.7"/><circle cx="17.5" cy="17.6" r="2.7"/><path d="m9 10.6 6-2.9M9 13.4l6 2.9"/>',
    link: '<path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l2.6-2.6a3.6 3.6 0 1 0-5.1-5.1L11.6 7.3"/><path d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-2.6 2.6a3.6 3.6 0 1 0 5.1 5.1l1.2-1.2"/>',
    more: '<circle cx="5.6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18.4" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    'chevron-right': '<path d="m9.6 5.4 6.4 6.6-6.4 6.6"/>',
    'chevron-left': '<path d="M14.4 5.4 8 12l6.4 6.6"/>',
    'chevron-down': '<path d="m5.6 9.4 6.4 6.4 6.4-6.4"/>',
    trash: '<path d="M4.8 7.2h14.4"/><path d="M9.4 7.2V5.4h5.2v1.8"/><path d="M6.6 7.2 7.4 19a1.4 1.4 0 0 0 1.4 1.3h6.4a1.4 1.4 0 0 0 1.4-1.3l.8-11.8"/><path d="M10.4 11v5.4M13.6 11v5.4"/>',
    restore: '<path d="M4.6 10.4A7.6 7.6 0 1 1 5.6 16"/><path d="M4.2 4.8v5.9h5.9"/>',
    star: '<path d="m12 4.4 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z"/>',
    'star-fill': '<path d="m12 4.4 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z" fill="currentColor"/>',
    pin: '<path d="M9.4 3.8h5.2l-.7 5 3 3.1v1.6H7.1v-1.6l3-3.1z"/><path d="M12 13.5V20"/>',
    'pin-fill': '<path d="M9.4 3.8h5.2l-.7 5 3 3.1v1.6H7.1v-1.6l3-3.1z" fill="currentColor"/><path d="M12 13.5V20"/>',
    close: '<path d="m6.3 6.3 11.4 11.4M17.7 6.3 6.3 17.7"/>',
    check: '<path d="m4.8 12.6 4.6 4.6L19.2 7.4"/>',
    'check-square': '<rect x="3.8" y="3.8" width="16.4" height="16.4" rx="4.2"/><path d="m8.2 12.2 2.8 2.8 5-5.4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.2 12a7.2 7.2 0 0 0-.1-1.2l2-1.5-1.9-3.3-2.3 1a7.4 7.4 0 0 0-2-1.2L14.4 3h-3.8l-.4 2.8a7.4 7.4 0 0 0-2 1.2l-2.4-1L4 9.3l2 1.5a7.2 7.2 0 0 0 0 2.4l-2 1.5L5.9 18l2.3-1a7.4 7.4 0 0 0 2 1.2l.4 2.8h3.8l.4-2.8a7.4 7.4 0 0 0 2-1.2l2.3 1 1.9-3.3-2-1.5c.1-.4.1-.8.1-1.2z"/>',
    megaphone: '<path d="M4 10.4v3.2l11 5.2V5.2z"/><path d="M15 8.2a3.6 3.6 0 0 1 0 7.6"/><path d="M7 14.3v3.6a1.6 1.6 0 0 0 3.2 0v-2.3"/>',
    calendar: '<rect x="3.8" y="5.4" width="16.4" height="15" rx="3"/><path d="M3.8 10.2h16.4M8.2 3.4v3.6M15.8 3.4v3.6"/>',
    edit: '<path d="M4.6 19.4h3.8l9.6-9.6a2.7 2.7 0 0 0-3.8-3.8L4.6 15.6z"/><path d="m13.6 7.4 3.4 3.4"/>',
    move: '<path d="M3.8 7.4a1.8 1.8 0 0 1 1.8-1.8h3l1.9 2h7.7a1.8 1.8 0 0 1 1.8 1.8v1"/><path d="M3.8 9.4v7.2a1.8 1.8 0 0 0 1.8 1.8h7.2"/><path d="M15 14.6h5.4M18 12l2.6 2.6L18 17.2"/>',
    copy: '<rect x="8.6" y="8.6" width="11" height="11" rx="2.6"/><path d="M15.4 5.4H7a2.6 2.6 0 0 0-2.6 2.6v8.4"/>',
    logout: '<path d="M14.4 4.6H6.8a2 2 0 0 0-2 2v10.8a2 2 0 0 0 2 2h7.6"/><path d="M16.4 8.2 20.2 12l-3.8 3.8M10.6 12h9.6"/>',
    clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.4V12l3.2 2"/>',
    eye: '<path d="M2.8 12S6 6.4 12 6.4 21.2 12 21.2 12 18 17.6 12 17.6 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.9"/>',
    alert: '<path d="M12 4.4 21 19.6H3z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>',
    info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.4"/><circle cx="12" cy="8" r=".95" fill="currentColor" stroke="none"/>',
    lock: '<rect x="4.8" y="10.4" width="14.4" height="9.6" rx="2.6"/><path d="M8.2 10.4V8a3.8 3.8 0 0 1 7.6 0v2.4"/>',
    grid: '<rect x="4" y="4" width="6.6" height="6.6" rx="2"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="2"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="2"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="2"/>',
    file: '<path d="M13.6 3.8H7a2 2 0 0 0-2 2v12.4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9.2z"/><path d="M13.6 3.8v5.4H19"/>',
    refresh: '<path d="M20 11.2A8 8 0 0 0 6.2 6.4L3.8 8.6"/><path d="M3.8 4.6v4.4h4.4"/><path d="M4 12.8a8 8 0 0 0 13.8 4.8l2.4-2.2"/><path d="M20.2 19.4v-4.4h-4.4"/>',
    filter: '<path d="M4.4 6h15.2M7.4 12h9.2M10.4 18h3.2"/>',
    'arrow-up': '<path d="M12 19V5.4M6.4 11 12 5.4 17.6 11"/>',
    cloud: '<path d="M7.4 18.6a4.4 4.4 0 0 1-.6-8.7 6 6 0 0 1 11.5 1.1 3.8 3.8 0 0 1-.7 7.6z"/>',
    key: '<circle cx="8.4" cy="12" r="3.6"/><path d="M12 12h8.2M17 12v3M14.6 12v2.4"/>',
    shield: '<path d="M12 3.6 5.2 6v6c0 4.2 2.9 7.2 6.8 8.4 3.9-1.2 6.8-4.2 6.8-8.4V6z"/><path d="m9.4 12.2 1.9 1.9 3.5-3.7"/>',
    vote: '<path d="M6 12.4 3.8 14.6 7 17v-4.6z"/><rect x="6.6" y="4.4" width="11" height="8.6" rx="2"/><path d="M4.8 19.6h14.4"/>',
    image: '<rect x="4" y="4.8" width="16" height="14.4" rx="3"/><circle cx="9.2" cy="9.6" r="1.6"/><path d="m4.8 16.4 4.6-4.2 4 3.4 2.6-2.2 3.2 3"/>',
  };

  App.icon = function (name, cls) {
    const path = ICONS[name] || ICONS.file;
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
  };

  App.logoSvg = function (cls) {
    return '<svg class="logo ' + (cls || '') + '" viewBox="0 0 132 88" fill="none" aria-hidden="true">' +
      '<path d="M31 66h70a17.5 17.5 0 0 0 2.4-34.8A26 26 0 0 0 52.7 25 18.6 18.6 0 0 0 31 66Z" stroke="currentColor" stroke-width="5.4" stroke-linejoin="round"/>' +
      '<circle cx="66" cy="45.5" r="7.4" fill="currentColor"/>' +
      '<path d="M52.6 65.4c0-7.2 6-12.1 13.4-12.1s13.4 4.9 13.4 12.1z" fill="currentColor"/>' +
      '<circle cx="45.4" cy="51.4" r="5.2" fill="currentColor"/>' +
      '<path d="M35.6 65.4c0-5.4 4.3-9.1 9.8-9.1 2 0 3.8.5 5.3 1.4-2.3 2.1-3.8 4.8-3.8 7.7z" fill="currentColor"/>' +
      '<circle cx="86.6" cy="51.4" r="5.2" fill="currentColor"/>' +
      '<path d="M96.4 65.4c0-5.4-4.3-9.1-9.8-9.1-2 0-3.8.5-5.3 1.4 2.3 2.1 3.8 4.8 3.8 7.7z" fill="currentColor"/>' +
      '</svg>';
  };

  App.folderSvg = function (cls) {
    return '<svg class="folder-ico ' + (cls || '') + '" viewBox="0 0 44 44" fill="none" aria-hidden="true">' +
      '<path d="M4 12.6A3.6 3.6 0 0 1 7.6 9h8.2l3.6 4h17a3.6 3.6 0 0 1 3.6 3.6v16.8A3.6 3.6 0 0 1 36.4 37H7.6A3.6 3.6 0 0 1 4 33.4z" fill="#FFC94D"/>' +
      '<path d="M4 17.4a3.6 3.6 0 0 1 3.6-3.6h28.8A3.6 3.6 0 0 1 40 17.4v3H4z" fill="#FFDB84"/>' +
      '</svg>';
  };

  /* ---------------------------------------------------------
     Text / formatting helpers
     --------------------------------------------------------- */
  App.esc = function (v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };

  const pad = function (n) { return String(n).padStart(2, '0'); };

  App.fmtDate = function (v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d)) return '';
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  };
  App.fmtShort = function (v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d)) return '';
    return pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  };
  App.fmtDateTime = function (v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d)) return '';
    return App.fmtDate(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  App.timeAgo = function (v) {
    if (!v) return '';
    const d = new Date(v), diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return '방금 전';
    if (diff < 3600) return Math.floor(diff / 60) + '분 전';
    if (diff < 86400) return Math.floor(diff / 3600) + '시간 전';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + '일 전';
    return App.fmtDate(d);
  };
  App.fmtSize = function (b) {
    const n = Number(b) || 0;
    if (n < 1024) return n + 'B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + 'KB';
    return (n / 1024 / 1024).toFixed(1).replace('.0', '') + 'MB';
  };
  App.dayLabel = function (v) {
    const d = new Date(v);
    if (isNaN(d)) return '';
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (t === start) return '오늘';
    if (t === start - 86400000) return '어제';
    if (t > start - 86400000 * 7) return App.fmtDate(d);
    return App.fmtDate(d);
  };

  App.rule = function (filename, mime) {
    const ext = (String(filename || '').split('.').pop() || '').toLowerCase();
    const m = String(mime || '').toLowerCase();
    if (ext === 'pdf' || m.indexOf('pdf') >= 0) return { key: 'pdf', label: 'PDF' };
    if (ext === 'hwp') return { key: 'hwp', label: 'HWP' };
    if (ext === 'hwpx') return { key: 'hwp', label: 'HWPX' };
    if (ext === 'doc' || ext === 'docx' || ext === 'rtf' || ext === 'odt' || m.indexOf('word') >= 0) return { key: 'doc', label: ext === 'doc' ? 'DOC' : 'DOCX' };
    if (ext === 'xls' || ext === 'xlsx' || ext === 'csv' || m.indexOf('sheet') >= 0 || m.indexOf('excel') >= 0) return { key: 'xls', label: ext === 'xls' ? 'XLS' : 'XLSX' };
    if (ext === 'ppt' || ext === 'pptx' || m.indexOf('presentation') >= 0) return { key: 'ppt', label: ext === 'ppt' ? 'PPT' : 'PPTX' };
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'bmp', 'svg'].indexOf(ext) >= 0 || m.indexOf('image/') === 0) return { key: 'img', label: 'IMG' };
    if (['zip', '7z', 'rar', 'tar', 'gz'].indexOf(ext) >= 0) return { key: 'zip', label: 'ZIP' };
    if (['txt', 'md', 'csv'].indexOf(ext) >= 0 || m.indexOf('text/') === 0) return { key: 'txt', label: 'TXT' };
    return { key: 'etc', label: ext ? ext.slice(0, 4).toUpperCase() : 'FILE' };
  };

  App.fileIcon = function (name, mime, big) {
    const r = App.rule(name, mime);
    return '<span class="file-icon ' + r.key + (big ? ' lg' : '') + '">' + App.esc(r.label) + '</span>';
  };

  App.roleLabel = function (role) {
    return ({
      admin: '관리자', president: '회장', vice_president: '부회장',
      secretary: '서기', treasurer: '회계', member: '일반 회원'
    })[role] || '회원';
  };
  App.roleTone = function (role) {
    return ({ admin: 'av-0', president: 'av-2', vice_president: 'av-4', secretary: 'av-1', treasurer: 'av-3', member: 'av-0' })[role] || 'av-0';
  };
  App.initials = function (name) {
    const s = String(name || '').trim();
    if (!s) return '?';
    return s.slice(0, 1);
  };
  App.isImage = function (name, mime) {
    return /^image\//.test(String(mime || '')) || /\.(png|jpe?g|gif|webp|heic|bmp)$/i.test(String(name || ''));
  };
  App.isPdf = function (name, mime) {
    return /pdf/i.test(String(mime || '')) || /\.pdf$/i.test(String(name || ''));
  };
  App.debounce = function (fn, ms) {
    let t = 0;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, ms || 200);
    };
  };
  App.uid = function () {
    if (global.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  };
  App.copyText = async function (text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  };

  /* ---------------------------------------------------------
     Toast
     --------------------------------------------------------- */
  App.toast = function (msg, kind) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s, transform .25s';
      el.style.opacity = '0'; el.style.transform = 'translateY(6px)';
      setTimeout(function () { el.remove(); }, 260);
    }, kind === 'err' ? 3600 : 2600);
  };

  /* ---------------------------------------------------------
     Bottom sheet
     --------------------------------------------------------- */
  let sheetEl = null;
  App.closeSheet = function () {
    if (!sheetEl) return;
    sheetEl.remove(); sheetEl = null;
    document.body.style.overflow = '';
  };
  App.openSheet = function (opts) {
    App.closeSheet();
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true">' +
      '<div class="sheet-grip"></div>' +
      (opts.title ? '<div class="sheet-head"><h3>' + opts.title + '</h3>' +
        '<button class="icon-btn" data-close aria-label="닫기">' + App.icon('close') + '</button></div>' : '') +
      '<div class="sheet-body">' + (opts.body || '') + '</div>' +
      (opts.footer ? '<div class="sheet-footer">' + opts.footer + '</div>' : '') +
      '</div>';
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.closest('[data-close]')) App.closeSheet();
    });
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    sheetEl = overlay;
    if (typeof opts.onMount === 'function') opts.onMount(overlay);
    return overlay;
  };

  /* ---------------------------------------------------------
     Modal confirm / prompt
     --------------------------------------------------------- */
  App.confirm = function (opts) {
    return new Promise(function (resolve) {
      const overlay = document.createElement('div');
      overlay.className = 'overlay center';
      overlay.innerHTML =
        '<div class="modal" role="dialog" aria-modal="true">' +
        '<h3>' + App.esc(opts.title || '확인') + '</h3>' +
        '<p>' + (opts.message || '') + '</p>' +
        '<div class="m-actions">' +
        '<button class="btn btn-ghost" data-no>' + App.esc(opts.cancelText || '취소') + '</button>' +
        '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-yes>' + App.esc(opts.confirmText || '확인') + '</button>' +
        '</div></div>';
      function done(v) {
        overlay.remove();
        document.body.style.overflow = '';
        resolve(v);
      }
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.closest('[data-no]')) done(false);
        else if (e.target.closest('[data-yes]')) done(true);
      });
      document.body.appendChild(overlay);
      document.body.style.overflow = 'hidden';
      setTimeout(function () { const b = overlay.querySelector('[data-yes]'); if (b) b.focus(); }, 30);
    });
  };

  App.prompt = function (opts) {
    return new Promise(function (resolve) {
      const overlay = document.createElement('div');
      overlay.className = 'overlay center';
      overlay.innerHTML =
        '<div class="modal" role="dialog" aria-modal="true">' +
        '<h3>' + App.esc(opts.title || '입력') + '</h3>' +
        (opts.message ? '<p>' + opts.message + '</p>' : '') +
        '<div class="field" style="margin-top:14px"><div class="control">' +
        '<input type="text" data-input value="' + App.esc(opts.value || '') + '" placeholder="' + App.esc(opts.placeholder || '') + '" maxlength="' + (opts.maxlength || 80) + '">' +
        '</div></div>' +
        '<div class="m-actions">' +
        '<button class="btn btn-ghost" data-no>취소</button>' +
        '<button class="btn btn-primary" data-yes>' + App.esc(opts.confirmText || '저장') + '</button>' +
        '</div></div>';
      function done(v) {
        overlay.remove();
        document.body.style.overflow = '';
        resolve(v);
      }
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.closest('[data-no]')) done(null);
        else if (e.target.closest('[data-yes]')) {
          const input = overlay.querySelector('[data-input]');
          const v = input.value.trim();
          if (!v) { input.focus(); return; }
          done(v);
        }
      });
      overlay.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); overlay.querySelector('[data-yes]').click(); }
        if (e.key === 'Escape') done(null);
      });
      document.body.appendChild(overlay);
      document.body.style.overflow = 'hidden';
      const input = overlay.querySelector('[data-input]');
      setTimeout(function () { input.focus(); input.select(); }, 40);
    });
  };

  App.spinner = '<span class="boot-spinner" style="width:18px;height:18px;border-width:2px;border-color:rgba(47,124,246,.25);border-top-color:#2f7cf6;margin:0"></span>';
})(window);
