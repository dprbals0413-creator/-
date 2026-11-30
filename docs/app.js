/* ============================================================
   문서관리 — 클라우드(Supabase) 동기화 문서함
   ============================================================ */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     유틸
  --------------------------------------------------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const uid = () => {
    const a = new Uint8Array(9);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
  };

  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  const stripExt = (name) => {
    const i = String(name || '').lastIndexOf('.');
    return i > 0 ? String(name).slice(0, i) : String(name || '');
  };

  function fmtSize(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  }

  function fmtDate(ts, withTime) {
    if (!ts) return '-';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '-';
    const now = new Date();
    const pad = (v) => String(v).padStart(2, '0');
    const time = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === now.toDateString()) return withTime === false ? '오늘' : '오늘 ' + time;
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return withTime === false ? '어제' : '어제 ' + time;
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  }

  function fmtDateTime(ts) {
    if (!ts) return '-';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '-';
    const pad = (v) => String(v).padStart(2, '0');
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  const debounce = (fn, ms) => {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  };

  const COPY = {
    home: '문서관리',
    emptyTitle: '아직 문서가 없어요',
    emptyBody: '공문, 계획서, 회의록, 영수증까지\n올려 두면 휴대폰에서 바로 꺼내 볼 수 있어요.',
  };

  /* ---------------------------------------------------------
     아이콘 (인라인 SVG)
  --------------------------------------------------------- */
  const svg = (d, extra) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true"' + (extra ? ' ' + extra : '') + '>' + d + '</svg>';

  const IC = {
    search: svg('<circle cx="11" cy="11" r="6.4"/><path d="m15.8 15.8 4.2 4.2"/>'),
    folder: svg('<path d="M3.6 7.7A1.7 1.7 0 0 1 5.3 6h3.5l1.8 2.3H18.7A1.7 1.7 0 0 1 20.4 10v8.3a1.7 1.7 0 0 1-1.7 1.7H5.3a1.7 1.7 0 0 1-1.7-1.7z"/>'),
    folderPlus: svg('<path d="M3.6 7.7A1.7 1.7 0 0 1 5.3 6h3.5l1.8 2.3H18.7A1.7 1.7 0 0 1 20.4 10v8.3a1.7 1.7 0 0 1-1.7 1.7H5.3a1.7 1.7 0 0 1-1.7-1.7z"/><path d="M12 12.4v4.2M9.9 14.5h4.2"/>'),
    upload: svg('<path d="M12 16.2V5.4"/><path d="m7.4 10 4.6-4.6L16.6 10"/><path d="M4.8 15.1v3.2A1.9 1.9 0 0 0 6.7 20.2h10.6a1.9 1.9 0 0 0 1.9-1.9v-3.2"/>'),
    download: svg('<path d="M12 4.8v10.8"/><path d="m7.4 11 4.6 4.6L16.6 11"/><path d="M4.8 19.2h14.4"/>'),
    star: svg('<path d="m12 4.1 2.45 4.98 5.5.8-3.98 3.87.94 5.47L12 16.65l-4.91 2.57.94-5.47L4.05 9.88l5.5-.8z"/>'),
    trash: svg('<path d="M4.6 6.6h14.8"/><path d="M9.2 6.6V4.9A1.3 1.3 0 0 1 10.5 3.6h3a1.3 1.3 0 0 1 1.3 1.3v1.7"/><path d="M6.5 6.6 7.4 19a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5l.9-12.4"/><path d="M10.4 10.2v6.4M13.6 10.2v6.4"/>'),
    share: svg('<path d="M12 15.6V4.2"/><path d="m8 8.2 4-4 4 4"/><path d="M5.6 13.4v4.5a2 2 0 0 0 2 2h8.8a2 2 0 0 0 2-2v-4.5"/>'),
    gear: svg('<circle cx="12" cy="12" r="3.1"/><path d="M19.2 13.5a7.4 7.4 0 0 0 0-3l1.5-1.2-1.7-3-1.7.7a7.5 7.5 0 0 0-2.6-1.5L14.3 3.3H9.7l-.4 2.2a7.5 7.5 0 0 0-2.6 1.5l-1.7-.7-1.7 3L4.8 10.5a7.4 7.4 0 0 0 0 3l-1.5 1.2 1.7 3 1.7-.7a7.5 7.5 0 0 0 2.6 1.5l.4 2.2h4.6l.4-2.2a7.5 7.5 0 0 0 2.6-1.5l1.7.7 1.7-3z"/>'),
    back: svg('<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>'),
    close: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
    doc: svg('<path d="M13.4 3.6H7.2a1.6 1.6 0 0 0-1.6 1.6v13.6a1.6 1.6 0 0 0 1.6 1.6h9.6a1.6 1.6 0 0 0 1.6-1.6V8.4z"/><path d="M13.4 3.6v4.8h5"/><path d="M8.9 13h6.2M8.9 16.2h4.4"/>'),
    image: svg('<rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.2"/><circle cx="8.8" cy="9.4" r="1.5"/><path d="m4.4 17.4 4.9-4.6 3.4 3.1 2.6-2.2 4.3 3.9"/>'),
    check: svg('<path d="m5 12.5 4.6 4.5L19 6.8"/>'),
    restore: svg('<path d="M4.8 9.4A8 8 0 1 1 12 20a8 8 0 0 1-5.7-2.4"/><path d="M4.5 4.6v5h5"/>'),
    export: svg('<path d="M12 15.4V4.6"/><path d="m8 8.6 4-4 4 4"/><path d="M4.9 15v3.3a1.9 1.9 0 0 0 1.9 1.9h10.4a1.9 1.9 0 0 0 1.9-1.9V15"/>'),
    import: svg('<path d="M12 4.6v10.8"/><path d="m8 11.4 4 4 4-4"/><path d="M4.9 15v3.3a1.9 1.9 0 0 0 1.9 1.9h10.4a1.9 1.9 0 0 0 1.9-1.9V15"/>'),
    info: svg('<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.2"/><circle cx="12" cy="7.9" r=".9" fill="currentColor" stroke="none"/>'),
    hdd: svg('<rect x="3.4" y="5.4" width="17.2" height="13.2" rx="2.2"/><path d="M3.4 13.2h17.2"/><circle cx="7.2" cy="15.9" r=".9" fill="currentColor" stroke="none"/>'),
    sort: svg('<path d="M7 5.5v13M4 15.5l3 3 3-3"/><path d="M13.5 6.5h6M13.5 11h4.5M13.5 15.5h3"/>'),
    pen: svg('<path d="M15.6 4.9l3.5 3.5L8.9 18.6l-4.4 1 1-4.4z"/>'),
    file: svg('<path d="M13.4 3.6H7.2a1.6 1.6 0 0 0-1.6 1.6v13.6a1.6 1.6 0 0 0 1.6 1.6h9.6a1.6 1.6 0 0 0 1.6-1.6V8.4z"/><path d="M13.4 3.6v4.8h5"/>'),
    plus: svg('<path d="M12 5.2v13.6M5.2 12h13.6"/>'),
    chevron: svg('<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>'),
    lock: svg('<rect x="5" y="10.6" width="14" height="9.6" rx="2.2"/><path d="M8.2 10.6V7.9a3.8 3.8 0 0 1 7.6 0v2.7"/>'),
    phone: svg('<rect x="6.6" y="2.8" width="10.8" height="18.4" rx="2.6"/><path d="M10.8 5.4h2.4"/>'),
  };

  const KIND_LABEL = { pdf: 'PDF', img: 'IMG', hwp: 'HWP', doc: 'DOC', xls: 'XLS', ppt: 'PPT', txt: 'TXT', zip: 'ZIP', etc: 'FILE' };

  function detectKind(name, mime) {
    const ext = String(name || '').split('.').pop().toLowerCase();
    const m = String(mime || '').toLowerCase();
    if (m === 'application/pdf' || ext === 'pdf') return 'pdf';
    if (m.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'heic', 'heif', 'bmp', 'svg', 'tif', 'tiff'].includes(ext)) return 'img';
    if (['hwp', 'hwpx', 'hml'].includes(ext)) return 'hwp';
    if (['doc', 'docx', 'odt', 'rtf', 'pages'].includes(ext)) return 'doc';
    if (['xls', 'xlsx', 'csv', 'ods', 'numbers'].includes(ext)) return 'xls';
    if (['ppt', 'pptx', 'odp', 'key'].includes(ext)) return 'ppt';
    if (['txt', 'md', 'markdown', 'log', 'json', 'xml'].includes(ext) || m.startsWith('text/')) return 'txt';
    if (['zip', '7z', 'rar', 'tar', 'gz', 'alz', 'egg'].includes(ext)) return 'zip';
    return 'etc';
  }

  function kindLabel(doc) {
    if (doc.kind === 'etc' && /\.(docx|hwpx|hwp)$/i.test(doc.name || '')) return 'HWP';
    return KIND_LABEL[doc.kind] || 'FILE';
  }

  function fileIcon(doc, cls) {
    return '<span class="fileicon fileicon--' + (doc.kind || 'etc') + (cls ? ' ' + cls : '') + '">' +
      esc(kindLabel(doc)) + '</span>';
  }

  function isTextLike(doc) {
    return /\.(txt|md|markdown|csv|log|json)$/i.test(doc.name || '') ||
      String(doc.mime || '').startsWith('text/');
  }

  /* ---------------------------------------------------------
     클라우드 (Supabase) — 모든 기기가 같은 문서함을 봅니다
  --------------------------------------------------------- */
  const CFG = window.DOCMGR_CONFIG || {};
  const BUCKET = CFG.FILE_BUCKET || 'dm-files';
  const FREE_QUOTA = 1024 * 1024 * 1024; // Supabase 무료 저장 한도(1GB)
  let sb = null;

  const rowToFolder = (r) => ({
    id: r.id,
    name: r.name,
    order: Number(r.sort_order) || 0,
    system: !!r.is_default,
    createdAt: r.created_at ? Date.parse(r.created_at) : Date.now(),
  });

  const folderToRow = (f) => ({
    id: f.id,
    name: f.name,
    sort_order: Number(f.order) || 0,
    is_default: !!f.system,
  });

  const rowToDoc = (r) => ({
    id: r.id,
    title: r.title || '',
    name: r.file_name || '',
    mime: r.mime_type || '',
    size: Number(r.size_bytes) || 0,
    kind: detectKind(r.file_name, r.mime_type),
    folderId: r.folder_id || null,
    path: r.storage_path || null,
    tags: Array.isArray(r.tags) ? r.tags : [],
    memo: r.memo || '',
    favorite: !!r.is_favorite,
    createdAt: r.created_at ? Date.parse(r.created_at) : Date.now(),
    updatedAt: r.updated_at ? Date.parse(r.updated_at) : Date.now(),
    deletedAt: r.deleted_at ? Date.parse(r.deleted_at) : null,
  });

  const docToRow = (d) => ({
    id: d.id,
    title: d.title || '',
    file_name: d.name || '',
    mime_type: d.mime || '',
    size_bytes: Number(d.size) || 0,
    folder_id: d.folderId || null,
    storage_path: d.path || null,
    tags: Array.isArray(d.tags) ? d.tags : [],
    memo: d.memo || '',
    is_favorite: !!d.favorite,
    created_at: new Date(Number(d.createdAt) || Date.now()).toISOString(),
    updated_at: new Date(Number(d.updatedAt) || Date.now()).toISOString(),
    deleted_at: d.deletedAt ? new Date(Number(d.deletedAt)).toISOString() : null,
  });

  function cloudError(e) {
    const msg = (e && (e.message || e.error_description || e.hint || e.details)) || '';
    if (/Failed to fetch|NetworkError|Load failed|network/i.test(msg)) return '인터넷 연결을 확인해 주세요';
    if (/quota|exceeded|too large|payload/i.test(msg)) return '저장 공간이 부족해요';
    return msg || '알 수 없는 오류';
  }

  async function cloudFolders() {
    const { data, error } = await sb.from('dm_folders').select('*');
    if (error) throw error;
    return (data || []).map(rowToFolder);
  }

  async function cloudDocs() {
    const { data, error } = await sb.from('dm_documents').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    return (data || []).map(rowToDoc);
  }

  async function cloudPutFolder(f) {
    const { error } = await sb.from('dm_folders').upsert(folderToRow(f));
    if (error) throw error;
  }

  async function cloudDelFolder(id) {
    const { error } = await sb.from('dm_folders').delete().eq('id', id);
    if (error) throw error;
  }

  async function cloudPutDoc(d) {
    const { error } = await sb.from('dm_documents').upsert(docToRow(d));
    if (error) throw error;
  }

  async function cloudDelDoc(d) {
    if (d.path) {
      try { await sb.storage.from(BUCKET).remove([d.path]); } catch (e) { /* 파일이 이미 없어도 표는 지웁니다 */ }
    }
    const { error } = await sb.from('dm_documents').delete().eq('id', d.id);
    if (error) throw error;
  }

  function safeName(name) {
    const s = String(name || 'file');
    const dot = s.lastIndexOf('.');
    const extRaw = dot > 0 ? s.slice(dot + 1) : '';
    const baseRaw = dot > 0 ? s.slice(0, dot) : s;
    let base = baseRaw.replace(/[^\w.-]+/g, '_').replace(/^[_.-]+|[_.-]+$/g, '').slice(0, 60);
    if (!base) base = 'file';
    const ext = extRaw.replace(/[^\w]+/g, '').slice(0, 12);
    return ext ? base + '.' + ext : base;
  }

  async function cloudUpload(file, doc) {
    const path = doc.id + '/' + safeName(file.name);
    const { error } = await sb.storage.from(BUCKET).upload(path, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: true,
      cacheControl: '3600',
    });
    if (error) throw error;
    return path;
  }

  async function cloudBlob(doc) {
    if (!doc || !doc.path) return null;
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(doc.path, 3600);
    if (error || !data) throw error || new Error('파일 주소를 만들지 못했어요');
    const res = await fetch(data.signedUrl);
    if (!res.ok) throw new Error('파일을 내려받지 못했어요');
    return await res.blob();
  }

  async function ensureSession() {
    try {
      const { data } = await sb.auth.getSession();
      if (data && data.session) return true;
      const { error } = await sb.auth.signInAnonymously();
      if (error) console.warn('anonymous sign-in', error.message);
      return !error;
    } catch (e) {
      console.warn('session', e);
      return false;
    }
  }

  const DEFAULT_FOLDERS = ['공문·안내', '계획서·보고서', '회의록', '증빙·영수증', '기타 문서'];

  async function ensureSeed() {
    const folders = await cloudFolders();
    if (folders.length) return;
    const rows = DEFAULT_FOLDERS.map(function (name, i) {
      return { id: 'fld_def_' + i, name: name, is_default: true, sort_order: i };
    });
    const { error } = await sb.from('dm_folders').upsert(rows);
    if (error) throw error;
  }

  /* ---------------------------------------------------------
     상태
  --------------------------------------------------------- */
  const state = {
    docs: [],
    folders: [],
    q: '',
    type: 'all',
    sort: 'newest',
    folderId: null,
    route: { name: 'home', docId: null },
    detailId: null,
    previewUrl: null,
    pending: [],
    uploadFolderId: null,
    docBack: '#/docs',
    busy: false,
    usage: 0,
    quota: 0,
    ready: false,
    lastSync: 0,
    live: false,
    syncError: '',
  };

  const TYPE_TABS = [
    { id: 'all', label: '전체' },
    { id: 'fav', label: '즐겨찾기' },
    { id: 'pdf', label: 'PDF' },
    { id: 'img', label: '이미지' },
    { id: 'office', label: '한글·문서' },
    { id: 'etc', label: '기타' },
    { id: 'trash', label: '휴지통' },
  ];

  const SORTS = [
    { id: 'newest', label: '최신순' },
    { id: 'name', label: '이름순' },
    { id: 'size', label: '용량순' },
  ];

  const activeDocs = () => state.docs.filter((d) => !d.deletedAt);
  const trashedDocs = () => state.docs.filter((d) => !!d.deletedAt);

  function folderName(id) {
    const f = state.folders.find((x) => x.id === id);
    return f ? f.name : '기타 문서';
  }

  function folderById(id) { return state.folders.find((f) => f.id === id) || null; }

  function anyFolder() {
    return state.folders.find((f) => f.name === '기타 문서') || state.folders[0] || null;
  }

  function docCountByFolder(id) {
    return activeDocs().filter((d) => d.folderId === id).length;
  }

  function docSizeByFolder(id) {
    return activeDocs().filter((d) => d.folderId === id).reduce((s, d) => s + (d.size || 0), 0);
  }

  /* ---------------------------------------------------------
     로딩
  --------------------------------------------------------- */
  async function loadAll() {
    const got = await Promise.all([cloudDocs(), cloudFolders()]);
    state.docs = got[0];
    state.folders = got[1].sort((a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name, 'ko'));
    state.usage = state.docs.reduce((s, d) => s + (d.size || 0), 0);
    state.quota = FREE_QUOTA;
    state.lastSync = Date.now();
    state.syncError = '';
  }

  /* 다른 기기에서 올리거나 지운 내용을 바로 받아옵니다 */
  const scheduleReload = debounce(async function () {
    try {
      await loadAll();
      render();
      const open = state.detailId ? findDoc(state.detailId) : null;
      if (state.detailId && !open) closeSheet(true);
    } catch (e) {
      state.syncError = cloudError(e);
    }
  }, 450);

  function subscribe() {
    try {
      sb.channel('dm-sync')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_documents' }, scheduleReload)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_folders' }, scheduleReload)
        .subscribe(function (status) { state.live = status === 'SUBSCRIBED'; });
    } catch (e) { console.warn('realtime', e); }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') scheduleReload();
    });
    window.addEventListener('online', scheduleReload);
    window.addEventListener('focus', scheduleReload);
  }

  /* ---------------------------------------------------------
     라우터
  --------------------------------------------------------- */
  function parseRoute() {
    const raw = (location.hash || '#/home').replace(/^#\/?/, '');
    const qIdx = raw.indexOf('?');
    const path = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
    const params = new URLSearchParams(qIdx >= 0 ? raw.slice(qIdx + 1) : '');
    const seg = path.split('/').filter(Boolean);
    if (seg[0] === 'doc' && seg[1]) {
      return { name: 'doc', docId: decodeURIComponent(seg[1]), params };
    }
    const name = ['home', 'docs', 'folders', 'settings'].includes(seg[0]) ? seg[0] : 'home';
    return { name, docId: null, params };
  }

  function navigate(hash, replace) {
    if (location.hash === hash) { onRoute(); return; }
    if (replace) location.replace(hash);
    else location.hash = hash;
  }

  function onRoute() {
    const r = parseRoute();
    const prev = state.route;
    state.route = r;

    if (r.name === 'docs') {
      const fid = r.params.get('folder');
      state.folderId = fid && folderById(fid) ? fid : null;
      if (fid && !state.folderId) state.type = 'all';
    }
    if (r.name === 'doc') {
      if (prev.name !== 'doc' || prev.docId !== r.docId) {
        state.docBack = prev.name === 'doc' ? state.docBack : (location.hash || '#/docs');
      }
      render();
      openDetail(r.docId, true);
      return;
    }
    if (r.name !== 'doc' && state.detailId) {
      closeSheet(true);
    }
    render();
    window.scrollTo(0, 0);
  }

  /* ---------------------------------------------------------
     공통 UI 조각
  --------------------------------------------------------- */
  function tabbarSet(name) {
    $$('.tab').forEach((a) => {
      if (a.dataset.tab === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const tabDocs = $('.tab[data-tab="docs"]');
    if (tabDocs) tabDocs.classList.toggle('has-dot', trashedDocs().length > 0);
  }

  function setFab(show) {
    const fab = $('#fab');
    if (fab) fab.classList.toggle('is-hidden', !show);
  }

  function toast(msg, kind) {
    const root = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' toast--' + kind : '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-out');
      setTimeout(() => el.remove(), 220);
    }, kind === 'warn' ? 3600 : 2400);
  }

  function docRow(doc) {
    const meta = [
      fmtSize(doc.size),
      fmtDate(doc.createdAt),
      folderName(doc.folderId),
    ].join(' · ');
    return (
      '<li class="doc" data-id="' + esc(doc.id) + '">' +
        '<button class="doc__main" type="button" data-action="open" data-id="' + esc(doc.id) + '">' +
          fileIcon(doc) +
          '<span class="doc__body">' +
            '<span class="doc__title">' + esc(doc.title || doc.name) + '</span>' +
            '<span class="doc__meta">' + esc(meta) + '</span>' +
          '</span>' +
        '</button>' +
        '<button class="doc__star' + (doc.favorite ? ' on' : '') + '" type="button" data-action="fav" data-id="' + esc(doc.id) + '" aria-label="즐겨찾기" aria-pressed="' + (doc.favorite ? 'true' : 'false') + '">' + IC.star + '</button>' +
      '</li>'
    );
  }

  function trashRow(doc) {
    return (
      '<li class="doc doc--trash" data-id="' + esc(doc.id) + '">' +
        '<span class="doc__main" style="cursor:default">' +
          fileIcon(doc) +
          '<span class="doc__body">' +
            '<span class="doc__title">' + esc(doc.title || doc.name) + '</span>' +
            '<span class="doc__meta">' + esc(fmtSize(doc.size) + ' · ' + fmtDate(doc.deletedAt) + ' 삭제') + '</span>' +
          '</span>' +
        '</span>' +
        '<span class="doc__tools">' +
          '<button class="doc__tool" type="button" data-action="restore" data-id="' + esc(doc.id) + '">복원</button>' +
          '<button class="doc__tool doc__tool--danger" type="button" data-action="destroy" data-id="' + esc(doc.id) + '">삭제</button>' +
        '</span>' +
      '</li>'
    );
  }

  function emptyBlock(opts) {
    return (
      '<div class="empty">' +
        '<div class="empty__art">' + (opts.icon || IC.doc) + '</div>' +
        '<h3>' + esc(opts.title) + '</h3>' +
        '<p>' + esc(opts.body).replace(/\n/g, '<br>') + '</p>' +
        (opts.cta ? '<button class="btn btn--primary" type="button" data-action="' + opts.cta.action + '"' + (opts.cta.data || '') + '>' + esc(opts.cta.label) + '</button>' : '') +
      '</div>'
    );
  }

  function headBlock(eyebrow, title, sub, actions) {
    return (
      '<header class="page-head">' +
        '<div>' +
          (eyebrow ? '<p class="eyebrow">' + esc(eyebrow) + '</p>' : '') +
          '<h1>' + esc(title) + '</h1>' +
          (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') +
        '</div>' +
        '<div class="head-actions">' + (actions || '') + '</div>' +
      '</header>'
    );
  }

  /* ---------------------------------------------------------
     홈
  --------------------------------------------------------- */
  function renderHome() {
    const docs = activeDocs();
    const recent = docs.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);
    const favs = docs.filter((d) => d.favorite).length;
    const trash = trashedDocs().length;
    const ownBytes = docs.reduce((s, d) => s + (d.size || 0), 0);
    const quota = state.quota || 0;
    const pct = quota ? Math.min(100, Math.max(1.5, (ownBytes / quota) * 100)) : Math.min(100, Math.max(1.5, ownBytes / (1024 * 1024 * 1024) * 100));

    const html = [
      headBlock('내 문서함', '문서관리', null,
        '<a class="icon-btn" href="#/settings" aria-label="설정">' + IC.gear + '</a>'),

      '<section class="card stat">' +
        '<div class="stat__top">' +
          '<span class="stat__label">문서 용량</span>' +
          '<span class="stat__value">' + esc(fmtSize(ownBytes)) + (quota ? ' / ' + esc(fmtSize(quota)) : '') + '</span>' +
        '</div>' +
        '<div class="meter"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        '<div class="stat__grid">' +
          '<div class="stat__cell"><b>' + docs.length + '</b><span>문서</span></div>' +
          '<div class="stat__cell"><b>' + favs + '</b><span>즐겨찾기</span></div>' +
          '<div class="stat__cell"><b>' + trash + '</b><span>휴지통</span></div>' +
        '</div>' +
      '</section>',

      '<div class="quick">' +
        '<button class="quick__item" type="button" data-action="upload">' + IC.upload + '<span>올리기</span></button>' +
        '<button class="quick__item" type="button" data-action="new-folder">' + IC.folderPlus + '<span>새 폴더</span></button>' +
        '<button class="quick__item' + (trash ? ' quick__item--warn' : '') + '" type="button" data-action="go-trash">' + IC.trash + '<span>휴지통</span></button>' +
      '</div>',
    ];

    if (docs.length === 0) {
      html.push('<div class="section">' + emptyBlock({
        icon: IC.upload,
        title: COPY.emptyTitle,
        body: COPY.emptyBody,
        cta: { label: '문서 올리기', action: 'upload' },
      }) + '</div>');
      html.push('<p class="note" style="text-align:center;margin-top:12px">' +
        esc(state.folders.slice(0, 3).map(function (f) { return f.name; }).join(' · ')) +
        (state.folders.length > 3 ? ' 등 ' : ' ') + '기본 폴더 ' + state.folders.length + '개가 준비되어 있어요.</p>');
    } else {
      html.push(
        '<section class="section">' +
          '<div class="sec-head"><h2>최근 문서</h2><button class="link" type="button" data-action="go" data-view="docs">전체 보기</button></div>' +
          '<ul class="doclist">' + recent.map(docRow).join('') + '</ul>' +
        '</section>'
      );
    }

    if (docs.length > 0) {
      html.push(
        '<section class="section">' +
          '<div class="sec-head"><h2>폴더</h2><button class="link" type="button" data-action="go" data-view="folders">폴더 관리</button></div>' +
          '<div class="folders">' + state.folders.slice(0, 4).map(folderCard).join('') + '</div>' +
        '</section>'
      );
    }

    return html.join('');
  }

  function folderCard(f) {
    const n = docCountByFolder(f.id);
    return (
      '<button class="folder" type="button" data-action="go-folder" data-id="' + esc(f.id) + '">' +
        '<span class="folder__top"><span class="folder__icon">' + IC.folder + '</span></span>' +
        '<span class="folder__name">' + esc(f.name) + '</span>' +
        '<span class="folder__meta">' + (n ? n + '개 · ' + esc(fmtSize(docSizeByFolder(f.id))) : '비어 있음') + '</span>' +
      '</button>'
    );
  }

  /* ---------------------------------------------------------
     문서함
  --------------------------------------------------------- */
  function renderDocs() {
    const chips = TYPE_TABS.map((t) =>
      '<button class="chip' + (t.id === 'trash' ? ' chip--trash' : '') + '" type="button" role="tab" ' +
      'aria-selected="' + (state.type === t.id ? 'true' : 'false') + '" data-action="type" data-type="' + t.id + '">' +
      esc(t.label) + '</button>'
    ).join('');

    const sortOpts = SORTS.map((s) =>
      '<option value="' + s.id + '"' + (state.sort === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>'
    ).join('');

    const pill = state.folderId
      ? '<div class="filter-pill">' + IC.folder + '<span>' + esc(folderName(state.folderId)) + '</span>' +
        '<button type="button" data-action="clear-folder" aria-label="폴더 필터 해제">✕</button></div>'
      : '';

    return (
      headBlock('내 문서', '문서함', null,
        '<button class="icon-btn" type="button" data-action="upload" aria-label="올리기">' + IC.upload + '</button>') +
      '<div class="search' + (state.q ? ' has-text' : '') + '" id="searchbar">' +
        IC.search +
        '<input id="q" type="search" inputmode="search" autocomplete="off" placeholder="제목·태그·메모 검색" value="' + esc(state.q) + '" aria-label="문서 검색">' +
        '<button class="search__clear" type="button" data-action="clear-q" aria-label="검색어 지우기">✕</button>' +
      '</div>' +
      '<div class="chips" role="tablist" aria-label="문서 종류">' + chips + '</div>' +
      pill +
      '<div class="toolbar">' +
        '<span class="result" id="result-count"></span>' +
        '<select class="sort" id="sort" aria-label="정렬">' + sortOpts + '</select>' +
      '</div>' +
      '<div id="doc-list"></div>'
    );
  }

  function filteredDocs() {
    const q = state.q.trim().toLowerCase();
    let list = state.type === 'trash' ? trashedDocs() : activeDocs();

    if (state.type === 'fav') list = list.filter((d) => d.favorite);
    else if (state.type === 'pdf') list = list.filter((d) => d.kind === 'pdf');
    else if (state.type === 'img') list = list.filter((d) => d.kind === 'img');
    else if (state.type === 'office') list = list.filter((d) => ['hwp', 'doc', 'xls', 'ppt', 'txt'].includes(d.kind));
    else if (state.type === 'etc') list = list.filter((d) => ['zip', 'etc'].includes(d.kind));

    if (state.folderId) list = list.filter((d) => d.folderId === state.folderId);

    if (q) {
      list = list.filter((d) => {
        const hay = [d.title, d.name, (d.tags || []).join(' '), d.memo].join(' ').toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }

    if (state.sort === 'name') list.sort((a, b) => String(a.title || a.name).localeCompare(String(b.title || b.name), 'ko'));
    else if (state.sort === 'size') list.sort((a, b) => (b.size || 0) - (a.size || 0));
    else list.sort((a, b) => (state.type === 'trash' ? (b.deletedAt || 0) - (a.deletedAt || 0) : (b.createdAt || 0) - (a.createdAt || 0)));

    return list;
  }

  function updateDocList() {
    const box = $('#doc-list');
    const count = $('#result-count');
    if (!box) return;
    const list = filteredDocs();

    if (count) {
      count.textContent = list.length ? list.length + '개 문서' : '결과 없음';
    }

    if (list.length === 0) {
      if (state.q) {
        box.innerHTML = emptyBlock({
          icon: IC.search,
          title: '검색 결과가 없어요',
          body: '“' + state.q.trim() + '”에 맞는 문서를 찾지 못했어요.\n다른 낱말로 찾아보세요.',
        });
      } else if (state.type === 'trash') {
        box.innerHTML = emptyBlock({ icon: IC.trash, title: '휴지통이 비어 있어요', body: '삭제한 문서는 이곳에 30일 동안 보관하는 걸 권해요.' });
      } else if (state.type !== 'all') {
        box.innerHTML = emptyBlock({ icon: IC.doc, title: '해당하는 문서가 없어요', body: '다른 종류를 골라 보거나 문서를 올려 보세요.', cta: { label: '문서 올리기', action: 'upload' } });
      } else if (state.folderId) {
        box.innerHTML = emptyBlock({
          icon: IC.folder,
          title: '이 폴더가 비어 있어요',
          body: '올릴 때 저장할 폴더로 ‘' + folderName(state.folderId) + '’을 고르면 여기에 모여요.',
          cta: { label: '문서 올리기', action: 'upload' },
        });
      } else {
        box.innerHTML = emptyBlock({
          icon: IC.upload,
          title: COPY.emptyTitle,
          body: COPY.emptyBody,
          cta: { label: '문서 올리기', action: 'upload' },
        });
      }
      return;
    }

    box.innerHTML = '<ul class="doclist">' +
      list.map(state.type === 'trash' ? trashRow : docRow).join('') + '</ul>';
  }

  /* ---------------------------------------------------------
     폴더
  --------------------------------------------------------- */
  function renderFolders() {
    const cards = state.folders.map((f) => {
      const n = docCountByFolder(f.id);
      return (
        '<div class="folder" data-folder="' + esc(f.id) + '">' +
          '<div class="folder__top">' +
            '<span class="folder__icon">' + IC.folder + '</span>' +
            '<button class="folder__more" type="button" data-action="folder-menu" data-id="' + esc(f.id) + '" aria-label="' + esc(f.name) + ' 폴더 메뉴">⋯</button>' +
          '</div>' +
          '<button class="folder__main" type="button" data-action="go-folder" data-id="' + esc(f.id) + '" style="border:0;background:none;padding:0;text-align:left;cursor:pointer">' +
            '<span class="folder__name">' + esc(f.name) + '</span>' +
            '<span class="folder__meta" style="display:block;margin-top:3px">' + (n ? n + '개 · ' + esc(fmtSize(docSizeByFolder(f.id))) : '비어 있음') + '</span>' +
          '</button>' +
        '</div>'
      );
    }).join('');

    return (
      headBlock('정리', '폴더', state.folders.length + '개 폴더',
        '<button class="icon-btn" type="button" data-action="new-folder" aria-label="새 폴더">' + IC.plus + '</button>') +
      '<div class="folders">' + cards + '</div>' +
      '<button class="btn btn--soft btn--block mt-14" type="button" data-action="new-folder">' + IC.folderPlus + ' 새 폴더 만들기</button>' +
      '<p class="note">폴더를 지우면 안에 있던 문서는 ‘기타 문서’로 옮겨집니다. 문서가 함께 지워지지는 않아요.</p>'
    );
  }

  /* ---------------------------------------------------------
     설정·백업
  --------------------------------------------------------- */
  function renderSettings() {
    const docs = activeDocs();
    const trash = trashedDocs().length;
    const ownBytes = state.docs.reduce((s, d) => s + (d.size || 0), 0);
    const used = ownBytes;
    const quota = state.quota || FREE_QUOTA;
    const pct = quota ? Math.min(100, Math.max(1.5, (used / quota) * 100)) : 1.5;

    return (
      headBlock('앱 관리', '설정·백업', null, '') +

      '<section class="card stat">' +
        '<div class="stat__top">' +
          '<span class="stat__label">' + IC.hdd.replace('<svg', '<svg style="vertical-align:-3px;margin-right:5px;font-size:15px"') + '클라우드 저장 공간</span>' +
          '<span class="stat__value">' + esc(fmtSize(used)) + (quota ? ' / ' + esc(fmtSize(quota)) : '') + '</span>' +
        '</div>' +
        '<div class="meter"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        '<p class="note" style="margin-top:0">문서 ' + docs.length + '개 · 파일 용량 ' + esc(fmtSize(ownBytes)) + ' · 휴지통 ' + trash + '개<br>' +
        '모든 기기에서 같은 문서를 봅니다 · Supabase 무료 한도 1GB 기준' + '</p>' +
      '</section>' +

      '<section class="section">' +
        '<div class="sec-head"><h2>백업과 복구</h2></div>' +
        '<div class="card list-card">' +
          '<button class="row" type="button" data-action="export">' +
            '<span class="row__ic row__ic--ok">' + IC.export + '</span>' +
            '<span class="row__body"><span class="row__title">백업 파일 내보내기</span>' +
            '<span class="row__desc">폴더·태그·메모와 파일 원본까지 JSON 한 파일로 저장해요</span></span>' +
            '<span class="row__chev">' + IC.chevron + '</span>' +
          '</button>' +
          '<button class="row" type="button" data-action="import">' +
            '<span class="row__ic row__ic--amber">' + IC.import + '</span>' +
            '<span class="row__body"><span class="row__title">백업 파일 가져오기</span>' +
            '<span class="row__desc">내보낸 JSON을 골라 문서와 폴더를 되살려요</span></span>' +
            '<span class="row__chev">' + IC.chevron + '</span>' +
          '</button>' +
        '</div>' +
        '<p class="note">백업은 클라우드에 있는 파일까지 모두 내려받아 만들어요. 파일이 많으면 시간이 조금 걸릴 수 있습니다.</p>' +
      '</section>' +

      '<section class="section">' +
        '<div class="sec-head"><h2>정리</h2></div>' +
        '<div class="card list-card">' +
          '<button class="row row--danger" type="button" data-action="empty-trash">' +
            '<span class="row__ic row__ic--warn">' + IC.trash + '</span>' +
            '<span class="row__body"><span class="row__title">휴지통 비우기</span>' +
            '<span class="row__desc">' + (trash ? trash + '개 문서를 완전히 지웁니다. 되돌릴 수 없어요.' : '지금은 휴지통이 비어 있어요.') + '</span></span>' +
            '<span class="row__chev">' + IC.chevron + '</span>' +
          '</button>' +
        '</div>' +
      '</section>' +

      '<section class="section">' +
        '<div class="sec-head"><h2>앱 정보</h2></div>' +
        '<div class="card list-card">' +
          '<div class="row" style="cursor:default">' +
            '<span class="row__ic">' + IC.info + '</span>' +
            '<span class="row__body"><span class="row__title">문서관리</span>' +
            '<span class="row__desc">버전 2.0.0 · 로그인 없이 · 모든 기기에서 같은 문서</span></span>' +
            '<span class="badge badge--ok">' + IC.check + ' 클라우드</span>' +
          '</div>' +
          '<div class="row" style="cursor:default">' +
            '<span class="row__ic row__ic--ok">' + IC.lock + '</span>' +
            '<span class="row__body"><span class="row__title">개인정보</span>' +
            '<span class="row__desc">문서는 내 Supabase 저장소(doc-manager-cloud)에만 보관합니다</span></span>' +
          '</div>'+ +
        '</div>' +
      '</section>' +

      '<section class="section">' +
        '<details class="help">' +
          '<summary>휴대폰 홈 화면에 추가하기</summary>' +
          '<div class="help__body">' +
            '<ol>' +
              '<li>아이폰 <b>Safari</b>로 이 페이지를 엽니다.</li>' +
              '<li>아래쪽 <b>공유</b> 버튼을 누릅니다.</li>' +
              '<li><b>홈 화면에 추가</b>를 고르면 앱처럼 열립니다.</li>' +
            '</ol>' +
            '<p style="margin-top:10px">안드로이드는 Chrome 메뉴의 <b>앱 설치</b>를 쓰면 됩니다.</p>' +
          '</div>' +
        '</details>' +
      '</section>'
    );
  }

  /* ---------------------------------------------------------
     렌더
  --------------------------------------------------------- */
  function render() {
    const view = $('#view');
    const r = state.route;
    let html = '';
    if (r.name === 'home') html = renderHome();
    else if (r.name === 'docs') html = renderDocs();
    else if (r.name === 'doc') html = renderDocs();
    else if (r.name === 'folders') html = renderFolders();
    else if (r.name === 'settings') html = renderSettings();
    else html = renderHome();

    view.innerHTML = html;

    const tab = r.name === 'doc' ? 'docs' : r.name;
    tabbarSet(tab);
    setFab(r.name !== 'settings');

    if (r.name === 'docs' || r.name === 'doc') {
      updateDocList();
      bindDocsEvents();
    }
  }

  function bindDocsEvents() {
    const q = $('#q');
    if (q) {
      q.addEventListener('input', debounce(function () {
        state.q = q.value;
        const bar = $('#searchbar');
        if (bar) bar.classList.toggle('has-text', !!q.value);
        updateDocList();
      }, 110));
      q.addEventListener('search', function () { state.q = q.value; updateDocList(); });
    }
    const sort = $('#sort');
    if (sort) sort.addEventListener('change', function () { state.sort = sort.value; updateDocList(); });
  }

  /* ---------------------------------------------------------
     시트
  --------------------------------------------------------- */
  function mountSheet(innerHtml, opts) {
    const layer = $('#sheets');
    closeSheet(true);
    layer.innerHTML =
      '<div class="scrim" data-action="close-sheet"></div>' +
      '<section class="sheet' + (opts && opts.full ? ' sheet--full' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc((opts && opts.label) || '창') + '">' +
        innerHtml +
      '</section>';
    const scrim = $('.scrim', layer);
    const sheet = $('.sheet', layer);
    requestAnimationFrame(function () {
      scrim.classList.add('is-open');
      sheet.classList.add('is-open');
    });
    document.body.style.overflow = 'hidden';
    return sheet;
  }

  function closeSheet(instant) {
    const layer = $('#sheets');
    if (!layer || !layer.firstChild) return;
    const scrim = $('.scrim', layer);
    const sheet = $('.sheet', layer);
    if (state.previewUrl) { URL.revokeObjectURL(state.previewUrl); state.previewUrl = null; }
    document.body.style.overflow = '';
    if (instant) { layer.innerHTML = ''; state.detailId = null; return; }
    if (scrim) scrim.classList.remove('is-open');
    if (sheet) sheet.classList.remove('is-open');
    state.detailId = null;
    setTimeout(function () { layer.innerHTML = ''; }, 280);
  }

  function sheetHead(title, opts) {
    opts = opts || {};
    var right = '';
    if (opts.right) {
      right = opts.rightText
        ? '<button class="btn btn--sm btn--ghost" type="button" data-action="' + opts.right + '">' + esc(opts.rightText) + '</button>'
        : '<button class="icon-btn" type="button" data-action="' + opts.right + '" aria-label="즐겨찾기" aria-pressed="false">' + (opts.rightIcon || '') + '</button>';
    }
    return (
      '<div class="sheet__grip"></div>' +
      '<header class="sheet__head">' +
        (opts.back ? '<button class="icon-btn" type="button" data-action="' + opts.back + '">' + IC.back + '</button>' : '') +
        '<h2>' + esc(title) + '</h2>' +
        right +
        '<button class="icon-btn" type="button" data-action="close-sheet" aria-label="닫기">' + IC.close + '</button>' +
      '</header>'
    );
  }

  /* ---------------------------------------------------------
     확인/입력 대화상자
  --------------------------------------------------------- */
  function dialog(opts) {
    return new Promise(function (resolve) {
      const wrap = document.createElement('div');
      const inputHtml = opts.input
        ? '<div class="field"><label for="dlg-input">' + esc(opts.inputLabel || '이름') + '</label>' +
          '<input id="dlg-input" type="text" maxlength="40" value="' + esc(opts.value || '') + '" placeholder="' + esc(opts.placeholder || '') + '"></div>'
        : '';
      wrap.innerHTML =
        '<div class="scrim scrim--top"></div>' +
        '<div class="dialog" role="dialog" aria-modal="true">' +
          '<h3>' + esc(opts.title) + '</h3>' +
          (opts.message ? '<p>' + esc(opts.message).replace(/\n/g, '<br>') + '</p>' : '') +
          inputHtml +
          '<div class="dialog__actions">' +
            '<button class="btn btn--ghost" type="button" data-dlg="cancel">' + esc(opts.cancelText || '취소') + '</button>' +
            '<button class="btn ' + (opts.danger ? 'btn--danger' : 'btn--primary') + '" type="button" data-dlg="ok">' + esc(opts.confirmText || '확인') + '</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(wrap);
      const dlg = $('.dialog', wrap);
      const input = $('#dlg-input', wrap);

      function close(val) {
        $('.scrim', wrap).classList.remove('is-open');
        dlg.classList.remove('is-open');
        setTimeout(function () { wrap.remove(); }, 200);
        resolve(val);
      }
      $('[data-dlg="cancel"]', wrap).addEventListener('click', function () { close(opts.input ? null : false); });
      $('[data-dlg="ok"]', wrap).addEventListener('click', function () {
        close(opts.input ? (input ? input.value.trim() : '') : true);
      });
      $('.scrim', wrap).addEventListener('click', function () { close(opts.input ? null : false); });
      if (input) {
        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); close(input.value.trim()); }
        });
        setTimeout(function () { input.focus(); input.select(); }, 120);
      }
      dlg.classList.add('is-open');
    });
  }

  const confirmBox = (title, message, confirmText, danger) =>
    dialog({ title: title, message: message, confirmText: confirmText || '확인', danger: !!danger });

  /* ---------------------------------------------------------
     올리기
  --------------------------------------------------------- */
  function folderOptions(selected) {
    return state.folders.map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (f.id === selected ? ' selected' : '') + '>' + esc(f.name) + '</option>';
    }).join('');
  }

  function openUpload(folderId) {
    state.pending = [];
    state.uploadFolderId = folderId || state.folderId || (anyFolder() ? anyFolder().id : '');
    renderUploadSheet();
  }

  function renderUploadSheet() {
    const p = state.pending;
    const list = p.length
      ? '<ul class="pending" id="pending-list">' + p.map(function (item, i) {
          const d = { kind: detectKind(item.f.name, item.f.type), name: item.f.name };
          return '<li class="pending__item">' +
            fileIcon(d) +
            '<span class="pending__body"><span class="pending__name">' + esc(item.f.name) + '</span>' +
            '<span class="pending__meta">' + esc(fmtSize(item.f.size)) + '</span></span>' +
            '<button class="pending__x" type="button" data-action="pending-remove" data-index="' + i + '" aria-label="빼기">✕</button>' +
          '</li>';
        }).join('') + '</ul>'
      : '';

    const html =
      sheetHead('문서 올리기') +
      '<div class="sheet__body">' +
        '<div class="dropzone" id="dropzone">' +
          '<div class="dropzone__ic">' + IC.upload + '</div>' +
          '<h3>파일을 끌어다 놓거나 골라 주세요</h3>' +
          '<p>PDF · 한글(HWP/HWPX) · 워드/엑셀 · 사진 · TXT<br>여러 개를 한 번에 올릴 수 있어요</p>' +
          '<button class="btn btn--soft" type="button" data-action="pick-files">파일 선택</button>' +
        '</div>' +
        list +
        '<div class="field"><label for="up-folder">저장할 폴더</label>' +
          '<select id="up-folder">' + folderOptions(state.uploadFolderId) + '</select>' +
        '</div>' +
        '<p class="note" style="padding:0">올린 파일은 클라우드(doc-manager-cloud)에 저장되어 휴대폰·컴퓨터 어느 기기에서든 바로 열립니다.</p>' +
      '</div>' +
      '<div class="sheet__foot">' +
        '<button class="btn btn--primary btn--block" type="button" id="up-submit" data-action="commit-upload"' + (p.length ? '' : ' disabled') + '>' +
          (p.length ? p.length + '개 올리기' : '올릴 파일을 골라 주세요') +
        '</button>' +
        '<div class="progress hidden" id="up-progress"><i></i></div>' +
      '</div>';

    mountSheet(html, { label: '문서 올리기' });

    const sel = $('#up-folder');
    if (sel) sel.addEventListener('change', function () { state.uploadFolderId = sel.value; });

    const dz = $('#dropzone');
    if (dz) {
      ['dragenter', 'dragover'].forEach(function (ev) {
        dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('is-over'); });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('is-over'); });
      });
      dz.addEventListener('drop', function (e) {
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          addPending(e.dataTransfer.files);
        }
      });
    }
  }

  function addPending(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    files.forEach(function (f) {
      if (f.size === 0) { toast('빈 파일은 올릴 수 없어요: ' + f.name, 'warn'); return; }
      const dup = state.pending.some((p) => p.f.name === f.name && p.f.size === f.size);
      if (!dup) state.pending.push({ f: f });
    });
    renderUploadSheet();
  }

  async function commitUpload() {
    if (state.busy || !state.pending.length) return;
    state.busy = true;
    const files = state.pending.slice();
    const folderId = state.uploadFolderId || (anyFolder() ? anyFolder().id : null);
    const btn = $('#up-submit');
    const prog = $('#up-progress');
    const bar = prog ? $('i', prog) : null;
    if (btn) { btn.disabled = true; btn.textContent = '올리는 중…'; }
    if (prog) prog.classList.remove('hidden');

    let done = 0;
    const failed = [];
    let lastError = '';
    for (let i = 0; i < files.length; i++) {
      const f = files[i].f;
      try {
        const id = 'doc_' + uid();
        const now = Date.now();
        const rec = {
          id: id,
          title: stripExt(f.name) || f.name,
          name: f.name,
          mime: f.type || '',
          size: f.size,
          kind: detectKind(f.name, f.type),
          folderId: folderId,
          path: null,
          tags: [],
          memo: '',
          favorite: false,
          createdAt: now + i,
          updatedAt: now + i,
          deletedAt: null,
        };
        rec.path = await cloudUpload(f, rec);
        await cloudPutDoc(rec);
        done++;
      } catch (err) {
        lastError = cloudError(err);
        failed.push(f.name);
      }
      if (bar) bar.style.width = Math.round(((i + 1) / files.length) * 100) + '%';
    }

    state.busy = false;
    state.pending = [];
    try { await loadAll(); } catch (e) { /* 목록은 다음 동기화에서 갱신 */ }

    if (failed.length) {
      toast(done + '개 올림 · ' + failed.length + '개 실패(' + (lastError || '오류') + ')', 'warn');
    } else {
      toast(done + '개 문서를 올렸어 · 다른 기기에서도 보여요', 'ok');
    }

    closeSheet();
    if (state.route.name === 'docs' || state.route.name === 'doc') {
      navigate('#/docs' + (state.folderId ? '?folder=' + encodeURIComponent(state.folderId) : ''), true);
    } else {
      render();
    }
  }

  /* ---------------------------------------------------------
     상세
  --------------------------------------------------------- */
  function findDoc(id) { return state.docs.find((d) => d.id === id) || null; }

  function openDetail(id, fromRoute) {
    const doc = findDoc(id);
    if (!doc) {
      toast('문서를 찾을 수 없어요', 'warn');
      if (fromRoute) navigate('#/docs', true);
      return;
    }
    state.detailId = id;
    const inTrash = !!doc.deletedAt;

    const html =
      sheetHead(doc.title || doc.name, { right: 'detail-fav', rightIcon: IC.star }) +
      '<div class="sheet__body">' +
        '<div class="preview" id="preview"><div class="preview__empty"><p>미리보기를 불러오는 중…</p></div></div>' +
        '<div class="actionrow">' +
          '<button class="btn btn--soft" type="button" data-action="download">' + IC.download + ' 다운로드</button>' +
          '<button class="btn btn--ghost" type="button" data-action="share">' + IC.share + ' 공유</button>' +
          '<button class="btn btn--ghost" type="button" data-action="open-tab" aria-label="새 탭에서 열기">' + IC.doc + ' 새 탭</button>' +
        '</div>' +
        (inTrash
          ? '<div class="card mt-14" style="padding:14px"><p style="font-size:12.5px;color:var(--muted);line-height:1.6">휴지통에 있는 문서예요. 복원하면 원래 폴더로 돌아갑니다.</p>' +
            '<div class="actionrow"><button class="btn btn--soft" type="button" data-action="restore" data-id="' + esc(doc.id) + '">' + IC.restore + ' 복원</button>' +
            '<button class="btn btn--ghost-danger" type="button" data-action="destroy" data-id="' + esc(doc.id) + '">완전히 삭제</button></div></div>'
          : '') +
        '<div class="field"><label for="d-title">제목</label>' +
          '<input id="d-title" type="text" maxlength="120" value="' + esc(doc.title) + '"' + (inTrash ? ' disabled' : '') + '></div>' +
        '<div class="field"><label for="d-folder">폴더</label>' +
          '<select id="d-folder"' + (inTrash ? ' disabled' : '') + '>' + folderOptions(doc.folderId) + '</select></div>' +
        '<div class="field"><label for="d-tags">태그</label>' +
          '<input id="d-tags" type="text" value="' + esc((doc.tags || []).join(', ')) + '" placeholder="쉼표로 구분 (예: 2026, 정산, 3월)"' + (inTrash ? ' disabled' : '') + '></div>' +
        '<div class="field"><label for="d-memo">메모</label>' +
          '<textarea id="d-memo" placeholder="이 문서에 대해 기억할 내용을 적어 두세요"' + (inTrash ? ' disabled' : '') + '>' + esc(doc.memo || '') + '</textarea>' +
          '<p class="hint"><span class="save-state" id="save-state">저장됨</span></p></div>' +
        '<dl class="meta-list">' +
          '<div><dt>원본 파일</dt><dd title="' + esc(doc.name) + '">' + esc(doc.name) + '</dd></div>' +
          '<div><dt>종류</dt><dd>' + esc((doc.mime || '알 수 없음') + ' · ' + kindLabel(doc)) + '</dd></div>' +
          '<div><dt>크기</dt><dd>' + esc(fmtSize(doc.size)) + '</dd></div>' +
          '<div><dt>올린 날</dt><dd>' + esc(fmtDateTime(doc.createdAt)) + '</dd></div>' +
          '<div><dt>수정한 날</dt><dd>' + esc(fmtDateTime(doc.updatedAt)) + '</dd></div>' +
        '</dl>' +
        (inTrash ? '' :
          '<button class="btn btn--ghost-danger btn--block mt-14" type="button" data-action="trash" data-id="' + esc(doc.id) + '">' + IC.trash + ' 휴지통으로 이동</button>') +
      '</div>';

    mountSheet(html, { label: doc.title || doc.name });
    const star = $('[data-action="detail-fav"]');
    if (star) {
      star.classList.toggle('on', !!doc.favorite);
      star.setAttribute('aria-pressed', doc.favorite ? 'true' : 'false');
    }

    bindDetail(doc, inTrash);
    renderPreview(doc);
  }

  function bindDetail(doc, inTrash) {
    if (inTrash) return;
    const title = $('#d-title');
    const folder = $('#d-folder');
    const tags = $('#d-tags');
    const memo = $('#d-memo');
    const saveState = $('#save-state');

    function flag() {
      if (!saveState) return;
      saveState.classList.add('on');
      clearTimeout(flag._t);
      flag._t = setTimeout(function () { saveState.classList.remove('on'); }, 1600);
    }

    async function save(patch) {
      const rec = findDoc(doc.id);
      if (!rec) return;
      Object.assign(rec, patch, { updatedAt: Date.now() });
      try {
        await cloudPutDoc(rec);
      } catch (e) {
        toast('저장하지 못했어요: ' + cloudError(e), 'warn');
        return;
      }
      flag();
      const h2 = $('.sheet__head h2');
      if (h2 && patch.title) h2.textContent = rec.title;
      if (state.route.name === 'docs') updateDocList();
    }

    if (title) {
      title.addEventListener('change', function () {
        const v = title.value.trim();
        if (!v) { title.value = doc.title; toast('제목은 비워 둘 수 없어요', 'warn'); return; }
        save({ title: v });
      });
    }
    if (folder) {
      folder.addEventListener('change', function () {
        save({ folderId: folder.value });
        toast('‘' + folderName(folder.value) + '’ 폴더로 옮겼어요', 'ok');
      });
    }
    if (tags) {
      tags.addEventListener('change', function () {
        const list = tags.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 12);
        tags.value = list.join(', ');
        save({ tags: list });
      });
    }
    if (memo) {
      memo.addEventListener('change', function () { save({ memo: memo.value }); });
    }
  }

  async function renderPreview(doc) {
    const box = $('#preview');
    if (!box) return;
    let row = null;
    try { row = await cloudBlob(doc); } catch (e) { row = null; }
    if (!row) {
      box.innerHTML = '<div class="preview__empty">' + fileIcon(doc) + '<p>파일 데이터를 찾을 수 없어요.<br>인터넷 연결을 확인하거나 다시 시도해 주세요.</p></div>';
      return;
    }
    const blob = row;
    const kind = doc.kind;

    if (state.previewUrl) { URL.revokeObjectURL(state.previewUrl); state.previewUrl = null; }
    const url = URL.createObjectURL(blob);
    state.previewUrl = url;

    if (kind === 'img') {
      box.innerHTML = '<img src="' + url + '" alt="' + esc(doc.title) + ' 미리보기">' +
        '<div class="preview__cap">' + esc(fmtSize(doc.size)) + ' · 이미지 미리보기</div>';
      return;
    }
    if (kind === 'pdf') {
      box.innerHTML =
        '<object class="preview__pdf" data="' + url + '#view=FitH' + '" type="application/pdf" aria-label="PDF 미리보기">' +
          '<div class="preview__empty">' + fileIcon(doc) +
            '<p><b>PDF 미리보기</b>를 이 브라우저가 열지 못했어요.<br>아래 <b>새 탭</b>이나 <b>다운로드</b>로 확인해 주세요.</p>' +
            '<button class="btn btn--sm btn--soft" type="button" data-action="open-tab">새 탭에서 열기</button>' +
          '</div>' +
        '</object>' +
        '<div class="preview__cap">PDF 미리보기 · 화면이 비어 있으면 <button type="button" data-action="open-tab" style="border:0;background:none;color:var(--primary);font-weight:700;font-size:11px;cursor:pointer;padding:0">새 탭에서 열기</button></div>';
      return;
    }
    if (isTextLike(doc) || kind === 'txt' || /\.csv$/i.test(doc.name || '')) {
      try {
        const text = await blob.slice(0, 300 * 1024).text();
        if (/\.csv$/i.test(doc.name || '')) {
          const table = csvToTable(text);
          if (table) {
            box.innerHTML = '<div style="width:100%;max-height:46dvh;overflow:auto">' + table + '</div>' +
              '<div class="preview__cap" style="width:100%">CSV 미리보기 (앞 200행)</div>';
            return;
          }
        }
        box.innerHTML = '<pre>' + esc(text || '(빈 파일)') + '</pre>' +
          '<div class="preview__cap" style="width:100%">텍스트 미리보기</div>';
      } catch (e) {
        box.innerHTML = '<div class="preview__empty">' + fileIcon(doc) + '<p>미리보기를 읽지 못했어요. 다운로드해 확인해 주세요.</p></div>';
      }
      return;
    }

    box.innerHTML = '<div class="preview__empty">' + fileIcon(doc) +
      '<p><b>' + esc(kindLabel(doc)) + '</b> 파일은 브라우저에서 바로 볼 수 없어요.<br>다운로드해서 확인해 주세요.</p></div>';
  }

  function csvToTable(text) {
    const lines = text.replace(/\r\n/g, '\n').split('\n').filter((l, i) => l.length || i === 0).slice(0, 200);
    if (!lines.length) return '';
    function split(line) {
      const out = [];
      let cur = '', inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if (ch === ',' && !inQ) { out.push(cur); cur = ''; }
        else cur += ch;
      }
      out.push(cur);
      return out;
    }
    const rows = lines.map(split);
    const head = rows.shift();
    return '<table><thead><tr>' + head.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map((r) => '<tr>' + r.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table>';
  }

  async function downloadDoc(doc) {
    try {
      const blob = await cloudBlob(doc);
      if (!blob) { toast('파일 데이터를 찾을 수 없어요', 'warn'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.name || (doc.title + '.bin');
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 20000);
      toast('다운로드를 시작했어요', 'ok');
    } catch (e) {
      toast('다운로드에 실패했어요', 'warn');
    }
  }

  async function shareDoc(doc) {
    try {
      const blob = await cloudBlob(doc);
      if (!blob) { toast('파일 데이터를 찾을 수 없어요', 'warn'); return; }
      const file = new File([blob], doc.name || (doc.title + '.bin'), { type: doc.mime || blob.type || 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: doc.title });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: doc.title, text: doc.name });
        return;
      }
      toast('이 브라우저는 공유를 지원하지 않아요. 다운로드해서 보내 주세요.', 'warn');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      toast('공유를 열지 못했어요', 'warn');
    }
  }

  async function openDocTab(doc) {
    try {
      const blob = await cloudBlob(doc);
      if (!blob) { toast('파일 데이터를 찾을 수 없어요', 'warn'); return; }
      const url = URL.createObjectURL(blob);
      const w = window.open(url, '_blank');
      if (!w) toast('팝업이 막혔어요. 다운로드로 확인해 주세요', 'warn');
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    } catch (e) {
      toast('새 탭에서 열지 못했어요', 'warn');
    }
  }

  /* ---------------------------------------------------------
     문서 동작
  --------------------------------------------------------- */
  async function toggleFav(id) {
    const doc = findDoc(id);
    if (!doc) return;
    doc.favorite = !doc.favorite;
    doc.updatedAt = Date.now();
    try { await cloudPutDoc(doc); } catch (e) { toast('저장하지 못했어요: ' + cloudError(e), 'warn'); }
    if (state.route.name === 'docs') updateDocList();
    if (state.detailId === id) openDetail(id, false);
    toast(doc.favorite ? '즐겨찾기에 담았어요' : '즐겨찾기에서 뺐어요');
  }

  async function softDelete(id) {
    const doc = findDoc(id);
    if (!doc) return;
    doc.deletedAt = Date.now();
    doc.updatedAt = Date.now();
    try { await cloudPutDoc(doc); } catch (e) { toast('옮기지 못했어요: ' + cloudError(e), 'warn'); return; }
    if (state.detailId === id) closeSheet();
    await loadAll();
    render();
    toast('휴지통으로 옮겼어요 · 설정에서 비울 수 있어요');
  }

  async function restoreDoc(id) {
    const doc = findDoc(id);
    if (!doc) return;
    doc.deletedAt = null;
    doc.updatedAt = Date.now();
    if (!folderById(doc.folderId)) doc.folderId = anyFolder() ? anyFolder().id : doc.folderId;
    try { await cloudPutDoc(doc); } catch (e) { toast('되살리지 못했어요: ' + cloudError(e), 'warn'); return; }
    if (state.detailId === id) closeSheet();
    await loadAll();
    render();
    toast('문서를 되살렸어요', 'ok');
  }

  async function destroyDoc(id) {
    const doc = findDoc(id);
    if (!doc) return;
    const ok = await confirmBox('완전히 삭제할까요?', '‘' + (doc.title || doc.name) + '’ 문서와 파일이 클라우드에서 지워집니다. 모든 기기에서 사라지고 되돌릴 수 없어요.', '삭제', true);
    if (!ok) return;
    try { await cloudDelDoc(doc); } catch (e) { toast('지우지 못했어요: ' + cloudError(e), 'warn'); return; }
    if (state.detailId === id) closeSheet();
    await loadAll();
    render();
    toast('문서를 완전히 지웠어요');
  }

  /* ---------------------------------------------------------
     폴더 동작
  --------------------------------------------------------- */
  async function createFolder() {
    const name = await dialog({
      title: '새 폴더',
      message: '문서를 담을 폴더 이름을 적어 주세요.',
      input: true,
      inputLabel: '폴더 이름',
      placeholder: '예: 12월 행사 자료',
      confirmText: '만들기',
    });
    if (name == null) return;
    if (!name) { toast('폴더 이름을 적어 주세요', 'warn'); return; }
    if (state.folders.some((f) => f.name === name)) { toast('같은 이름의 폴더가 이미 있어요', 'warn'); return; }
    const order = state.folders.reduce((m, f) => Math.max(m, f.order || 0), 0) + 1;
    try {
      await cloudPutFolder({ id: 'fld_' + uid(), name: name, createdAt: Date.now(), order: order, system: false });
    } catch (e) {
      toast('폴더를 만들지 못했어요: ' + cloudError(e), 'warn');
      return;
    }
    await loadAll();
    render();
    toast('‘' + name + '’ 폴더를 만들었어요', 'ok');
  }

  function openFolderMenu(id) {
    const f = folderById(id);
    if (!f) return;
    const n = docCountByFolder(id);
    const html =
      sheetHead(f.name) +
      '<div class="sheet__body">' +
        '<p class="note" style="padding:0 2px 4px;font-size:12.5px">문서 ' + n + '개 · ' + fmtSize(docSizeByFolder(id)) + '</p>' +
        '<div class="card list-card mt-8">' +
          '<button class="row" type="button" data-action="rename-folder" data-id="' + esc(id) + '">' +
            '<span class="row__ic">' + IC.pen + '</span><span class="row__body"><span class="row__title">이름 바꾸기</span></span><span class="row__chev">' + IC.chevron + '</span></button>' +
          '<button class="row" type="button" data-action="go-folder" data-id="' + esc(id) + '">' +
            '<span class="row__ic row__ic--amber">' + IC.folder + '</span><span class="row__body"><span class="row__title">문서 보기</span></span><span class="row__chev">' + IC.chevron + '</span></button>' +
          (f.name === '기타 문서' ? '' :
          '<button class="row row--danger" type="button" data-action="delete-folder" data-id="' + esc(id) + '">' +
            '<span class="row__ic row__ic--warn">' + IC.trash + '</span><span class="row__body"><span class="row__title">폴더 삭제</span>' +
            '<span class="row__desc">' + (n ? '안의 문서 ' + n + '개는 ‘기타 문서’로 옮겨집니다' : '빈 폴더입니다') + '</span></span><span class="row__chev">' + IC.chevron + '</span></button>') +
        '</div>' +
      '</div>';
    mountSheet(html, { label: f.name + ' 폴더 메뉴' });
  }

  async function renameFolder(id) {
    const f = folderById(id);
    if (!f) return;
    const name = await dialog({
      title: '폴더 이름 바꾸기',
      input: true,
      inputLabel: '폴더 이름',
      value: f.name,
      confirmText: '저장',
    });
    if (name == null) return;
    if (!name) { toast('폴더 이름을 적어 주세요', 'warn'); return; }
    if (name !== f.name && state.folders.some((x) => x.name === name)) { toast('같은 이름의 폴더가 이미 있어요', 'warn'); return; }
    f.name = name;
    try { await cloudPutFolder(f); } catch (e) { toast('이름을 바꾸지 못했어요: ' + cloudError(e), 'warn'); return; }
    await loadAll();
    closeSheet();
    render();
    toast('폴더 이름을 바꿨어요', 'ok');
  }

  async function deleteFolder(id) {
    const f = folderById(id);
    if (!f) return;
    if (f.name === '기타 문서') { toast('‘기타 문서’는 기본 폴더라 지울 수 없어요', 'warn'); return; }
    const n = docCountByFolder(id);
    const ok = await confirmBox(
      '‘' + f.name + '’ 폴더를 지울까요?',
      n ? '안에 있던 문서 ' + n + '개는 ‘기타 문서’ 폴더로 옮겨집니다. 문서는 지워지지 않아요.' : '빈 폴더를 지웁니다.',
      '폴더 삭제', true
    );
    if (!ok) return;
    let target = state.folders.find((x) => x.name === '기타 문서');
    if (!target) {
      target = { id: 'fld_' + uid(), name: '기타 문서', createdAt: Date.now(), order: 99, system: true };
      await cloudPutFolder(target);
    }
    const affected = state.docs.filter((d) => d.folderId === id);
    for (const d of affected) {
      d.folderId = target.id;
      await cloudPutDoc(d);
    }
    await cloudDelFolder(id);
    if (state.folderId === id) state.folderId = null;
    await loadAll();
    closeSheet();
    render();
    toast('폴더를 지웠어요' + (n ? ' · 문서는 기타 문서로 옮겼어요' : ''), 'ok');
  }

  function goFolder(id) {
    if (!folderById(id)) { toast('폴더를 찾을 수 없어요', 'warn'); return; }
    closeSheet();
    state.type = 'all';
    state.q = '';
    navigate('#/docs?folder=' + encodeURIComponent(id));
  }

  /* ---------------------------------------------------------
     백업 / 복구
  --------------------------------------------------------- */
  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      const fr = new FileReader();
      fr.onload = function () {
        const s = String(fr.result || '');
        resolve(s.slice(s.indexOf(',') + 1));
      };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }

  function base64ToBlob(b64, mime) {
    const bin = atob(b64);
    const len = bin.length;
    const u8 = new Uint8Array(len);
    for (let i = 0; i < len; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: mime || 'application/octet-stream' });
  }

  async function exportBackup() {
    if (state.busy) return;
    const total = state.docs.reduce((s, d) => s + (d.size || 0), 0);
    const ok = await confirmBox(
      '백업 파일을 만들까요?',
      '문서 ' + state.docs.length + '개(파일 ' + fmtSize(total) + ')를 JSON 한 파일로 내보냅니다.\n' +
      '파일이 크면 시간이 걸리고, 브라우저 탭이 잠시 느려질 수 있어요.',
      '내보내기'
    );
    if (!ok) return;

    state.busy = true;
    const layer = $('#sheets');
    layer.innerHTML =
      '<div class="scrim is-open"></div>' +
      '<div class="dialog is-open" role="dialog" aria-modal="true"><h3>백업 만드는 중…</h3>' +
      '<p id="bk-msg">파일을 읽고 있어요</p><div class="progress"><i id="bk-bar"></i></div></div>';

    try {
      const payload = {
        app: '문서관리',
        version: 1,
        exportedAt: new Date().toISOString(),
        folders: state.folders.map(function (f) {
          return { id: f.id, name: f.name, createdAt: f.createdAt, order: f.order, system: !!f.system };
        }),
        docs: [],
      };
      for (let i = 0; i < state.docs.length; i++) {
        const d = state.docs[i];
        let data = null;
        try {
          const blob = await cloudBlob(d);
          if (blob) data = await blobToBase64(blob);
        } catch (e) { data = null; }
        payload.docs.push({
          id: d.id, title: d.title, name: d.name, mime: d.mime, size: d.size,
          kind: d.kind, folderId: d.folderId, tags: d.tags || [], memo: d.memo || '',
          favorite: !!d.favorite, createdAt: d.createdAt, updatedAt: d.updatedAt,
          deletedAt: d.deletedAt || null, data: data,
        });
        const msg = $('#bk-msg');
        const bar = $('#bk-bar');
        if (msg) msg.textContent = (i + 1) + ' / ' + state.docs.length + ' 문서';
        if (bar) bar.style.width = Math.round(((i + 1) / state.docs.length) * 100) + '%';
      }

      const json = JSON.stringify(payload);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date();
      const pad = (v) => String(v).padStart(2, '0');
      a.href = url;
      a.download = '문서관리-백업-' + stamp.getFullYear() + pad(stamp.getMonth() + 1) + pad(stamp.getDate()) + '-' + pad(stamp.getHours()) + pad(stamp.getMinutes()) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
      closeSheet(true);
      toast('백업 파일을 내려받았어요', 'ok');
    } catch (e) {
      closeSheet(true);
      toast('백업을 만들지 못했어요: ' + (e && e.message ? e.message : '알 수 없는 오류'), 'warn');
    } finally {
      state.busy = false;
    }
  }

  function pickImport() {
    const input = $('#import-input');
    input.value = '';
    input.click();
  }

  async function importBackup(file) {
    let data;
    try {
      const text = await file.text();
      data = JSON.parse(text);
    } catch (e) {
      toast('JSON 파일을 읽지 못했어요', 'warn');
      return;
    }
    if (!data || data.app !== '문서관리' || !Array.isArray(data.docs)) {
      toast('‘문서관리’에서 내보낸 백업 파일이 아니에요', 'warn');
      return;
    }
    const ok = await confirmBox(
      '백업을 가져올까요?',
      '폴더 ' + ((data.folders || []).length) + '개, 문서 ' + data.docs.length + '개를 클라우드 문서함에 추가합니다.\n기존 문서는 그대로 남고, 같은 이름의 폴더는 하나로 합쳐져요.',
      '가져오기'
    );
    if (!ok) return;

    state.busy = true;
    try {
      const existing = await cloudFolders();
      const map = {};
      let createdFolders = 0;
      let orderBase = existing.reduce((m, f) => Math.max(m, f.order || 0), 0);
      for (const f of data.folders || []) {
        const hit = existing.find((x) => x.name === f.name);
        if (hit) { map[f.id] = hit.id; continue; }
        const rec = {
          id: 'fld_' + uid(), name: f.name, createdAt: f.createdAt || Date.now(),
          order: ++orderBase, system: !!f.system,
        };
        await cloudPutFolder(rec);
        existing.push(rec);
        map[f.id] = rec.id;
        createdFolders++;
      }

      let fallback = existing.find((x) => x.name === '기타 문서');
      if (!fallback) {
        fallback = { id: 'fld_' + uid(), name: '기타 문서', createdAt: Date.now(), order: ++orderBase, system: true };
        await cloudPutFolder(fallback);
        existing.push(fallback);
      }

      let added = 0;
      let skipped = 0;
      for (const d of data.docs) {
        const id = 'doc_' + uid();
        const name = d.name || (d.title || '문서');
        const mime = d.mime || '';
        const rec = {
          id: id,
          title: d.title || stripExt(name),
          name: name,
          mime: mime,
          size: Number(d.size) || 0,
          kind: d.kind || detectKind(name, mime),
          folderId: map[d.folderId] || fallback.id,
          path: null,
          tags: Array.isArray(d.tags) ? d.tags : [],
          memo: d.memo || '',
          favorite: !!d.favorite,
          createdAt: Number(d.createdAt) || Date.now(),
          updatedAt: Date.now(),
          deletedAt: d.deletedAt || null,
        };
        try {
          if (d.data) {
            const blob = base64ToBlob(d.data, mime);
            const file = new File([blob], name, { type: mime || 'application/octet-stream' });
            rec.path = await cloudUpload(file, rec);
            rec.size = rec.size || blob.size;
          }
          await cloudPutDoc(rec);
          added++;
        } catch (e) {
          skipped++;
        }
      }

      await loadAll();
      render();
      toast('백업에서 문서 ' + added + '개를 가져왔어' + (createdFolders ? ' · 폴더 ' + createdFolders + '개 추가' : '') + (skipped ? ' · ' + skipped + '개 실패' : ''), 'ok');
    } catch (e) {
      toast('가져오기에 실패했어요: ' + (e && e.message ? e.message : '알 수 없는 오류'), 'warn');
    } finally {
      state.busy = false;
    }
  }

  async function emptyTrash() {
    const list = trashedDocs();
    if (!list.length) { toast('휴지통이 이미 비어 있어요'); return; }
    const ok = await confirmBox('휴지통을 비울까요?', list.length + '개 문서를 클라우드에서 완전히 지웁니다. 모든 기기에서 사라지고 되돌릴 수 없어요.', '비우기', true);
    if (!ok) return;
    let failed = 0;
    for (const d of list) {
      try { await cloudDelDoc(d); } catch (e) { failed++; }
    }
    await loadAll();
    render();
    toast(failed ? '휴지통을 비웠어요 · ' + failed + '개는 지우지 못했어요' : '휴지통을 비웠어요', failed ? 'warn' : 'ok');
  }

  /* ---------------------------------------------------------
     이벤트
  --------------------------------------------------------- */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    const id = el.dataset.id;

    switch (a) {
      case 'go': navigate('#/' + el.dataset.view); break;
      case 'go-folder': goFolder(id); break;
      case 'go-trash':
        state.type = 'trash'; state.q = ''; state.folderId = null;
        navigate('#/docs'); break;
      case 'upload': openUpload(); break;
      case 'pick-files': $('#upload-input').click(); break;
      case 'commit-upload': commitUpload(); break;
      case 'pending-remove':
        state.pending.splice(Number(el.dataset.index), 1);
        renderUploadSheet();
        break;
      case 'close-sheet':
        closeSheet();
        if (state.route.name === 'doc') navigate(state.docBack || '#/docs', true);
        break;
      case 'open':
        state.docBack = location.hash.indexOf('#/doc/') === 0 ? state.docBack : (location.hash || '#/docs');
        navigate('#/doc/' + encodeURIComponent(id));
        break;
      case 'fav': toggleFav(id); break;
      case 'detail-fav': if (state.detailId) toggleFav(state.detailId); break;
      case 'trash': softDelete(id); break;
      case 'restore': restoreDoc(id); break;
      case 'destroy': destroyDoc(id); break;
      case 'download': { const d = findDoc(id || state.detailId); if (d) downloadDoc(d); break; }
      case 'share': { const d = findDoc(id || state.detailId); if (d) shareDoc(d); break; }
      case 'open-tab': { const d = findDoc(id || state.detailId); if (d) openDocTab(d); break; }
      case 'new-folder': closeSheet(); createFolder(); break;
      case 'folder-menu': openFolderMenu(id); break;
      case 'rename-folder': renameFolder(id); break;
      case 'delete-folder': deleteFolder(id); break;
      case 'type':
        state.type = el.dataset.type;
        if (state.type === 'trash') { state.folderId = null; }
        render();
        break;
      case 'clear-q':
        state.q = '';
        render();
        break;
      case 'clear-folder':
        state.folderId = null;
        navigate('#/docs');
        break;
      case 'export': exportBackup(); break;
      case 'import': pickImport(); break;
      case 'empty-trash': emptyTrash(); break;
      default: break;
    }
  });

  $('#upload-input').addEventListener('change', function (e) {
    if (!e.target.files || !e.target.files.length) return;
    if (!$('#dropzone')) { state.pending = []; if (state.uploadFolderId == null) state.uploadFolderId = state.folderId; }
    addPending(e.target.files);
    e.target.value = '';
  });

  $('#import-input').addEventListener('change', function (e) {
    const f = e.target.files && e.target.files[0];
    if (f) importBackup(f);
    e.target.value = '';
  });

  $('#fab').addEventListener('click', function () {
    if (state.detailId) return;
    openUpload();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if ($('.dialog.is-open')) return;
      if ($('#sheets').firstChild) closeSheet();
    }
  });

  window.addEventListener('hashchange', onRoute);

  /* ---------------------------------------------------------
     부팅
  --------------------------------------------------------- */
  async function boot() {
    if (!window.supabase || !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY) {
      $('#view').innerHTML = headBlock('', '클라우드에 연결하지 못했어요', null, '') +
        '<div class="card"><p style="font-size:13.5px;line-height:1.7">문서를 보관할 클라우드 설정(config.js)을 읽지 못했습니다.<br>인터넷 연결을 확인하고 새로고침해 주세요.</p></div>';
      return;
    }

    try {
      sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      });
    } catch (e) {
      $('#view').innerHTML = headBlock('', '클라우드에 연결하지 못했어요', null, '') +
        '<div class="card"><p style="font-size:13.5px;line-height:1.7">' + esc(cloudError(e)) + '</p></div>';
      return;
    }

    try {
      await ensureSession();
      await ensureSeed();
      await loadAll();
    } catch (e) {
      console.warn('load failed', e);
      $('#view').innerHTML = headBlock('', '문서함을 불러오지 못했어요', null, '') +
        '<div class="card"><p style="font-size:13.5px;line-height:1.7">' + esc(cloudError(e)) + '<br>인터넷 연결을 확인한 뒤 다시 열어 주세요.</p>' +
        '<button class="btn btn--soft btn--block mt-14" type="button" onclick="location.reload()">다시 시도</button></div>';
      return;
    }

    state.ready = true;
    onRoute();
    subscribe();
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('./sw.js?v=4').catch(function () { /* 오프라인 캐시는 없어도 동작 */ });
  }

  if (document.readyState === 'complete') registerSW();
  else window.addEventListener('load', registerSW);

  boot();
})();
