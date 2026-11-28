/* api.js — 데이터 계층: Supabase(실서버) / Demo(연결 전 화면 확인) */
(function (global) {
  'use strict';
  const App = global.App = global.App || {};

  const BASE = Object.assign({
    SUPABASE_URL: '',
    SUPABASE_ANON_KEY: '',
    COUNCIL_NAME: '성애원 아동자치회',
    APP_NAME: '자치회 클라우드',
    FILE_BUCKET: 'council-files',
    SHARE_BUCKET: 'council-share',
    MAX_FILE_MB: 50
  }, global.CLOUD_CONFIG || {});

  // 앱 설정 화면에서 저장한 값(config.js보다 우선)
  let saved = null;
  try { saved = JSON.parse(global.localStorage.getItem('council.config') || 'null'); } catch (e) { saved = null; }
  if (saved && saved.SUPABASE_URL && saved.SUPABASE_ANON_KEY) {
    BASE.SUPABASE_URL = saved.SUPABASE_URL;
    BASE.SUPABASE_ANON_KEY = saved.SUPABASE_ANON_KEY;
  }

  const CLEAN_URL = String(BASE.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const CLEAN_KEY = String(BASE.SUPABASE_ANON_KEY || '').trim();
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(CLEAN_URL) && CLEAN_KEY.length > 20;

  const Demo = App.Demo;
  const DEMO_FLAG = 'council.demo.session';
  // '1'이면 로그인 없이 자동으로 들어가지 않고 로그인 화면을 먼저 보여 준다.
  // (프로필 화면에서 스스로 로그아웃/로그인 화면으로 갔을 때만 켜진다)
  const GUEST_OFF_KEY = 'council.guest.off';
  const nowIso = function () { return new Date().toISOString(); };
  const deep = function (v) { return JSON.parse(JSON.stringify(v)); };

  const Api = App.Api = {
    mode: configured ? 'supabase' : 'demo',
    sb: null,
    cfg: BASE,
    configured: configured,
    lastError: null,
    guestError: null,
    guestSession: false,
    init: function () {
      if (Api.mode === 'supabase' && global.supabase && global.supabase.createClient) {
        Api.sb = global.supabase.createClient(CLEAN_URL, CLEAN_KEY, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
      }
      return Api.mode;
    },
    saveConfig: function (url, key) {
      global.localStorage.setItem('council.config', JSON.stringify({ SUPABASE_URL: url, SUPABASE_ANON_KEY: key }));
    },
    clearConfig: function () {
      global.localStorage.removeItem('council.config');
    },
    guestDisabled: function () {
      try { return global.localStorage.getItem(GUEST_OFF_KEY) === '1'; } catch (e) { return false; }
    },
    setGuestDisabled: function (v) {
      try {
        if (v) global.localStorage.setItem(GUEST_OFF_KEY, '1');
        else global.localStorage.removeItem(GUEST_OFF_KEY);
      } catch (e) {}
    }
  };

  const AUTH_MESSAGES = [
    [/invalid login credentials/i, '이메일 또는 비밀번호가 맞지 않습니다.'],
    [/email not confirmed/i, '이메일 인증이 필요합니다. 받은 메일의 인증 링크를 눌러 주세요.'],
    [/user already registered/i, '이미 가입된 이메일입니다. 로그인해 주세요.'],
    [/password should be at least (\d+)/i, '비밀번호가 너무 짧습니다. 6자 이상으로 정해 주세요.'],
    [/unable to validate email address/i, '이메일 주소 형식을 확인해 주세요.'],
    [/signups not allowed/i, '현재 회원가입이 막혀 있습니다. 관리자에게 문의해 주세요.'],
    [/email rate limit exceeded|over_email_send_rate_limit/i, '메일 발송 횟수를 넘었습니다. 잠시 후 다시 시도해 주세요.'],
    [/for security purposes.*(\d+) seconds/i, '잠시 후 다시 시도해 주세요.'],
    [/failed to fetch|networkerror/i, '서버에 연결하지 못했습니다. 인터넷 연결과 Supabase 주소를 확인해 주세요.'],
    [/anonymous.*(disabled|not enabled)|anonymous_provider_disabled/i, '게스트 접속이 서버에서 꺼져 있습니다. 관리자에게 알려 주세요.']
  ];
  function koAuthError(msg) {
    for (let i = 0; i < AUTH_MESSAGES.length; i++) {
      if (AUTH_MESSAGES[i][0].test(msg)) return AUTH_MESSAGES[i][1];
    }
    return msg;
  }

  function fail(error) {
    let msg = (error && (error.message || error.error_description || error.hint)) || '알 수 없는 오류가 발생했습니다.';
    msg = koAuthError(msg);
    Api.lastError = msg;
    throw new Error(msg);
  }
  function sure(res) {
    if (res.error) fail(res.error);
    return res.data;
  }

  /* =========================================================
     AUTH
     ========================================================= */
  Api.session = async function () {
    if (Api.mode === 'demo') {
      if (!Demo.currentUserId && global.localStorage.getItem(DEMO_FLAG) === '1') {
        Demo.reset();
        Demo.currentUserId = 'u-1';
      }
      return Demo.currentUserId ? { user: { id: Demo.currentUserId } } : null;
    }
    const res = await Api.sb.auth.getSession();
    return res.data ? res.data.session : null;
  };

  /* 로그인 없이 바로 들어가기 -------------------------------------
     세션이 없으면 익명(게스트) 로그인을 만든다. 익명 사용자는
     가입 트리거가 프로필(방문자 / is_guest)을 만들어 주므로
     업로드·공유·투표가 모두 같은 표/저장소를 그대로 쓴다. */
  Api.ensureSession = async function () {
    if (Api.mode === 'demo') return null;
    const cur = await Api.session();
    if (cur && cur.user) return cur;
    if (Api.guestDisabled()) return null;
    if (Api.guestBusy) return null;
    Api.guestBusy = true;
    try {
      const res = await Api.sb.auth.signInAnonymously();
      if (res.error) {
        Api.guestError = koAuthError(res.error.message || res.error.error_description || '게스트 접속을 시작하지 못했습니다.');
        return null;
      }
      Api.guestError = null;
      const sess = res.data ? res.data.session : null;
      Api.guestSession = !!(sess && sess.user && sess.user.is_anonymous);
      return sess;
    } catch (e) {
      Api.guestError = koAuthError(e.message || '게스트 접속을 시작하지 못했습니다.');
      return null;
    } finally {
      Api.guestBusy = false;
    }
  };

  Api.onAuth = function (cb) {
    if (Api.mode === 'demo') return function () {};
    const sub = Api.sb.auth.onAuthStateChange(function (event, session) { cb(event, session); });
    return function () { try { sub.data.subscription.unsubscribe(); } catch (e) {} };
  };

  Api.signIn = async function (email, password) {
    if (Api.mode === 'demo') {
      const d = Demo.reset();
      const found = d.profiles.find(function (p) { return String(p.email).toLowerCase() === String(email).toLowerCase(); }) || d.profiles[0];
      Demo.currentUserId = found.id;
      global.localStorage.setItem(DEMO_FLAG, '1');
      return { user: { id: found.id } };
    }
    const res = await Api.sb.auth.signInWithPassword({ email: email, password: password });
    if (res.error) fail(res.error);
    Api.setGuestDisabled(false);
    Api.guestSession = false;
    return res.data;
  };

  Api.signUp = async function (opts) {
    if (Api.mode === 'demo') {
      Demo.reset();
      Demo.currentUserId = 'u-1';
      return { user: { id: 'u-1' }, session: { user: { id: 'u-1' } } };
    }
    const res = await Api.sb.auth.signUp({
      email: opts.email,
      password: opts.password,
      options: { data: { name: opts.name || '' } }
    });
    if (res.error) fail(res.error);
    return res.data;
  };

  Api.signOut = async function (opts) {
    if (Api.mode === 'demo') { Demo.currentUserId = null; global.localStorage.removeItem(DEMO_FLAG); return; }
    // guestOff: 로그아웃 뒤에 게스트로 자동 재접속하지 않고 로그인 화면을 보여 준다.
    Api.setGuestDisabled(!!(opts && opts.guestOff));
    await Api.sb.auth.signOut();
    Api.guestSession = false;
  };

  Api.resetPassword = async function (email) {
    if (Api.mode === 'demo') return;
    const res = await Api.sb.auth.resetPasswordForEmail(email, { redirectTo: global.location.origin + global.location.pathname });
    if (res.error) fail(res.error);
  };

  Api.updatePassword = async function (newPassword) {
    if (Api.mode === 'demo') return;
    const res = await Api.sb.auth.updateUser({ password: newPassword });
    if (res.error) fail(res.error);
    return res.data;
  };

  /* =========================================================
     PROFILES
     ========================================================= */
  Api.me = async function () {
    if (Api.mode === 'demo') return deep(Demo.me());
    const s = await Api.session();
    if (!s || !s.user) return null;
    const rows = sure(await Api.sb.from('profiles').select('*').eq('id', s.user.id).limit(1));
    if (!rows || !rows.length) {
      // 트리거 지연 등으로 아직 프로필이 없을 때를 대비한 보조 생성
      const u = s.user;
      const name = (u.user_metadata && u.user_metadata.name) || String(u.email || '').split('@')[0];
      const ins = await Api.sb.from('profiles').insert({ id: u.id, email: u.email, name: name, role: 'member', is_guest: !!u.is_anonymous });
      if (ins.error) throw new Error('프로필을 만들지 못했습니다. schema.sql의 프로필 트리거를 확인해 주세요. (' + ins.error.message + ')');
      return sure(await Api.sb.from('profiles').select('*').eq('id', u.id).single());
    }
    Api.guestSession = !!rows[0].is_guest;
    return rows[0];
  };

  Api.listProfiles = async function () {
    if (Api.mode === 'demo') return deep(Demo.data.profiles);
    const rows = sure(await Api.sb.from('profiles').select('*').order('created_at', { ascending: true }));
    // 로그인 없이 들어온 방문자(게스트)는 구성원 목록에서 뺀다.
    return (rows || []).filter(function (p) { return !p.is_guest; });
  };

  Api.updateName = async function (name) {
    if (Api.mode === 'demo') { Demo.me().name = name; return; }
    const me = await Api.me();
    sure(await Api.sb.from('profiles').update({ name: name }).eq('id', me.id));
  };

  Api.updateRole = async function (userId, role) {
    if (Api.mode === 'demo') {
      const p = Demo.data.profiles.find(function (x) { return x.id === userId; });
      if (p) p.role = role;
      return;
    }
    sure(await Api.sb.from('profiles').update({ role: role }).eq('id', userId));
  };

  /* =========================================================
     FOLDERS
     ========================================================= */
  Api.listFolders = async function () {
    if (Api.mode === 'demo') return deep(Demo.data.folders);
    return sure(await Api.sb.from('folders').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }));
  };

  Api.createFolder = async function (o) {
    if (Api.mode === 'demo') {
      const f = {
        id: 'f-' + App.uid().slice(0, 6), name: o.name, description: o.description || '',
        parent_id: o.parent_id || null, sort_order: (o.sort_order || (Demo.data.folders.length + 1)),
        is_default: false, created_by: Demo.currentUserId, created_at: nowIso()
      };
      Demo.data.folders.push(f);
      return f;
    }
    const me = await Api.me();
    const row = {
      name: o.name,
      description: o.description || '',
      parent_id: o.parent_id || null,
      sort_order: o.sort_order || 100,
      created_by: me.id
    };
    return sure(await Api.sb.from('folders').insert(row).select().single());
  };

  Api.updateFolder = async function (id, patch) {
    if (Api.mode === 'demo') {
      const f = Demo.data.folders.find(function (x) { return x.id === id; });
      if (f) Object.assign(f, patch);
      return f;
    }
    return sure(await Api.sb.from('folders').update(patch).eq('id', id).select().single());
  };

  Api.deleteFolder = async function (id) {
    if (Api.mode === 'demo') {
      const kids = Demo.data.folders.filter(function (x) { return x.parent_id === id; });
      const files = Demo.data.files.filter(function (x) { return x.folder_id === id; });
      if (kids.length) throw new Error('하위 폴더가 있어 삭제할 수 없습니다. 하위 폴더를 먼저 정리해 주세요.');
      if (files.length) throw new Error('폴더에 문서가 있어 삭제할 수 없습니다. 문서를 이동하거나 삭제해 주세요.');
      Demo.data.folders = Demo.data.folders.filter(function (x) { return x.id !== id; });
      return;
    }
    return sure(await Api.sb.from('folders').delete().eq('id', id));
  };

  /* =========================================================
     FILES
     ========================================================= */
  Api.listFiles = async function () {
    if (Api.mode === 'demo') {
      return deep(Demo.data.files.map(function (f) {
        const up = Demo.data.profiles.find(function (p) { return p.id === f.uploaded_by; });
        const ed = Demo.data.profiles.find(function (p) { return p.id === f.updated_by; });
        return Object.assign({}, f, {
          uploader: up ? { name: up.name, role: up.role } : null,
          updater: ed ? { name: ed.name } : null
        });
      }));
    }
    return sure(await Api.sb.from('files')
      .select('*, uploader:profiles!files_uploaded_by_fkey(name, role), updater:profiles!files_updated_by_fkey(name)')
      .order('created_at', { ascending: false }));
  };

  Api.favorites = async function () {
    if (Api.mode === 'demo') {
      return Demo.data.favorites.filter(function (f) { return f.user_id === Demo.currentUserId; }).map(function (f) { return f.file_id; });
    }
    const me = await Api.me();
    const rows = sure(await Api.sb.from('favorites').select('file_id').eq('user_id', me.id));
    return (rows || []).map(function (r) { return r.file_id; });
  };

  Api.toggleFavorite = async function (fileId) {
    if (Api.mode === 'demo') {
      const i = Demo.data.favorites.findIndex(function (f) { return f.file_id === fileId && f.user_id === Demo.currentUserId; });
      if (i >= 0) Demo.data.favorites.splice(i, 1); else Demo.data.favorites.push({ user_id: Demo.currentUserId, file_id: fileId });
      return i < 0;
    }
    const me = await Api.me();
    const existing = sure(await Api.sb.from('favorites').select('file_id').eq('user_id', me.id).eq('file_id', fileId));
    if (existing && existing.length) {
      sure(await Api.sb.from('favorites').delete().eq('user_id', me.id).eq('file_id', fileId));
      return false;
    }
    sure(await Api.sb.from('favorites').insert({ user_id: me.id, file_id: fileId }));
    return true;
  };

  function safeName(name) {
    return String(name).replace(/[\\/:*?"<>|#%{}^~\[\]`]/g, '_').slice(0, 120);
  }

  Api.uploadFiles = async function (list, folderId, onProgress) {
    const out = [];
    const me = await Api.me();
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (onProgress) onProgress(i, list.length, f, 'uploading');
      if (f.size > BASE.MAX_FILE_MB * 1024 * 1024) {
        if (onProgress) onProgress(i, list.length, f, 'error', BASE.MAX_FILE_MB + 'MB를 넘는 파일은 올릴 수 없습니다.');
        continue;
      }
      if (Api.mode === 'demo') {
        const row = {
          id: 'd-' + App.uid().slice(0, 6), folder_id: folderId, name: f.name,
          mime_type: f.type || '', size_bytes: f.size, is_deleted: false, is_important: false,
          uploaded_by: Demo.currentUserId, updated_by: Demo.currentUserId,
          created_at: nowIso(), updated_at: nowIso()
        };
        Demo.data.files.unshift(row);
        out.push(row);
        if (onProgress) onProgress(i, list.length, f, 'done');
        continue;
      }
      const path = folderId + '/' + App.uid() + '-' + safeName(f.name);
      const up = await Api.sb.storage.from(BASE.FILE_BUCKET).upload(path, f, {
        cacheControl: '3600', upsert: false, contentType: f.type || 'application/octet-stream'
      });
      if (up.error) { if (onProgress) onProgress(i, list.length, f, 'error', up.error.message); continue; }
      const ins = await Api.sb.from('files').insert({
        folder_id: folderId, name: f.name, storage_path: path,
        mime_type: f.type || 'application/octet-stream', size_bytes: f.size,
        uploaded_by: me.id, updated_by: me.id
      }).select().single();
      if (ins.error) {
        await Api.sb.storage.from(BASE.FILE_BUCKET).remove([path]);
        if (onProgress) onProgress(i, list.length, f, 'error', ins.error.message);
        continue;
      }
      out.push(ins.data);
      if (onProgress) onProgress(i, list.length, f, 'done');
    }
    return out;
  };

  Api.renameFile = async function (id, name) {
    if (Api.mode === 'demo') {
      const f = Demo.data.files.find(function (x) { return x.id === id; });
      if (f) { f.name = name; f.updated_at = nowIso(); f.updated_by = Demo.currentUserId; }
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('files').update({ name: name, updated_by: me.id, updated_at: nowIso() }).eq('id', id));
  };

  Api.setImportant = async function (id, v) {
    if (Api.mode === 'demo') {
      const f = Demo.data.files.find(function (x) { return x.id === id; });
      if (f) { f.is_important = v; f.updated_at = nowIso(); }
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('files').update({ is_important: v, updated_by: me.id, updated_at: nowIso() }).eq('id', id));
  };

  Api.moveFiles = async function (ids, folderId) {
    if (Api.mode === 'demo') {
      Demo.data.files.forEach(function (f) { if (ids.indexOf(f.id) >= 0) { f.folder_id = folderId; f.updated_at = nowIso(); } });
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('files').update({ folder_id: folderId, updated_by: me.id, updated_at: nowIso() }).in('id', ids));
  };

  Api.copyFiles = async function (ids, folderId) {
    const me = await Api.me();
    for (let i = 0; i < ids.length; i++) {
      if (Api.mode === 'demo') {
        const src = Demo.data.files.find(function (x) { return x.id === ids[i]; });
        if (!src) continue;
        Demo.data.files.unshift(Object.assign({}, src, {
          id: 'd-' + App.uid().slice(0, 6), folder_id: folderId, name: '복사본_' + src.name,
          created_at: nowIso(), updated_at: nowIso(), uploaded_by: Demo.currentUserId
        }));
        continue;
      }
      const src = sure(await Api.sb.from('files').select('*').eq('id', ids[i]).single());
      const newName = '복사본_' + src.name;
      const newPath = folderId + '/' + App.uid() + '-' + safeName(newName);
      const cp = await Api.sb.storage.from(BASE.FILE_BUCKET).copy(src.storage_path, newPath);
      if (cp.error) fail(cp.error);
      const ins = await Api.sb.from('files').insert({
        folder_id: folderId, name: newName, storage_path: newPath,
        mime_type: src.mime_type, size_bytes: src.size_bytes,
        uploaded_by: me.id, updated_by: me.id
      });
      if (ins.error) fail(ins.error);
    }
  };

  Api.trashFiles = async function (ids) {
    if (Api.mode === 'demo') {
      Demo.data.files.forEach(function (f) { if (ids.indexOf(f.id) >= 0) { f.is_deleted = true; f.deleted_at = nowIso(); } });
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('files').update({ is_deleted: true, deleted_at: nowIso(), updated_by: me.id }).in('id', ids));
  };

  Api.restoreFiles = async function (ids) {
    if (Api.mode === 'demo') {
      Demo.data.files.forEach(function (f) { if (ids.indexOf(f.id) >= 0) { f.is_deleted = false; f.deleted_at = null; } });
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('files').update({ is_deleted: false, deleted_at: null, updated_by: me.id }).in('id', ids));
  };

  Api.purgeFiles = async function (ids) {
    if (Api.mode === 'demo') {
      Demo.data.files = Demo.data.files.filter(function (f) { return ids.indexOf(f.id) < 0; });
      return;
    }
    const rows = sure(await Api.sb.from('files').select('storage_path').in('id', ids));
    const paths = (rows || []).map(function (r) { return r.storage_path; }).filter(Boolean);
    if (paths.length) {
      const rm = await Api.sb.storage.from(BASE.FILE_BUCKET).remove(paths);
      if (rm.error) fail(rm.error);
    }
    sure(await Api.sb.from('files').delete().in('id', ids));
  };

  Api.fileUrl = async function (file, download) {
    if (Api.mode === 'demo' || !file.storage_path) return null;
    const opts = download ? { download: file.name } : undefined;
    const res = await Api.sb.storage.from(BASE.FILE_BUCKET).createSignedUrl(file.storage_path, 600, opts);
    if (res.error) fail(res.error);
    return res.data.signedUrl;
  };

  /* =========================================================
     SHARE LINKS
     ========================================================= */
  Api.listShareLinks = async function () {
    if (Api.mode === 'demo') {
      return deep(Demo.data.share_links.map(function (s) {
        const f = Demo.data.files.find(function (x) { return x.id === s.file_id; });
        return Object.assign({}, s, { file: f ? { name: f.name, mime_type: f.mime_type } : null });
      }));
    }
    return sure(await Api.sb.from('share_links')
      .select('*, file:files!share_links_file_id_fkey(name, mime_type)')
      .order('created_at', { ascending: false }));
  };

  Api.createShareLink = async function (file, opts) {
    const token = (global.crypto && global.crypto.getRandomValues)
      ? Array.prototype.map.call(global.crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join('')
      : App.uid().replace(/-/g, '');
    const expiresAt = opts.days ? new Date(Date.now() + opts.days * 86400000).toISOString() : null;
    const linkUrl = 'share.html?token=' + token;

    if (Api.mode === 'demo') {
      Demo.data.share_links.unshift({
        id: 's-' + token.slice(0, 6), file_id: file.id, token: token, access_mode: opts.access_mode || 'view',
        created_by: Demo.currentUserId, expires_at: expiresAt, created_at: nowIso()
      });
      return { token: token, url: linkUrl + '&demo=1&file=' + encodeURIComponent(file.id) + '&mode=' + encodeURIComponent(opts.access_mode || 'view') + '&name=' + encodeURIComponent(file.name), expires_at: expiresAt };
    }
    const me = await Api.me();
    const sharePath = token + '/' + safeName(file.name);
    const dl = await Api.sb.storage.from(BASE.FILE_BUCKET).download(file.storage_path);
    if (dl.error) fail(dl.error);
    const up = await Api.sb.storage.from(BASE.SHARE_BUCKET).upload(sharePath, dl.data, {
      cacheControl: '3600', upsert: true, contentType: file.mime_type || 'application/octet-stream'
    });
    if (up.error) fail(up.error);
    const ins = await Api.sb.from('share_links').insert({
      file_id: file.id, token: token, access_mode: opts.access_mode || 'view',
      share_path: sharePath, created_by: me.id, expires_at: expiresAt
    }).select().single();
    if (ins.error) {
      await Api.sb.storage.from(BASE.SHARE_BUCKET).remove([sharePath]);
      fail(ins.error);
    }
    return { token: token, url: linkUrl, expires_at: expiresAt };
  };

  Api.revokeShareLink = async function (link) {
    if (Api.mode === 'demo') {
      Demo.data.share_links = Demo.data.share_links.filter(function (s) { return s.id !== link.id; });
      return;
    }
    if (link.share_path) {
      await Api.sb.storage.from(BASE.SHARE_BUCKET).remove([link.share_path]);
    }
    sure(await Api.sb.from('share_links').delete().eq('id', link.id));
  };

  Api.getSharedLink = async function (token) {
    if (Api.mode === 'demo') {
      if (!Demo.data) Demo.reset();
      const s = Demo.data.share_links.find(function (x) { return x.token === token; });
      if (!s) return null;
      const f = Demo.data.files.find(function (x) { return x.id === s.file_id; });
      if (!f) return null;
      return {
        file_name: f.name, mime_type: f.mime_type, size_bytes: f.size_bytes,
        access_mode: s.access_mode, expires_at: s.expires_at,
        is_expired: !!(s.expires_at && new Date(s.expires_at) < new Date()),
        url: null, demo: true
      };
    }
    const res = await Api.sb.rpc('get_shared_file', { p_token: token });
    if (res.error) fail(res.error);
    const row = Array.isArray(res.data) ? res.data[0] : res.data;
    if (!row) return null;
    const url = row.share_path
      ? CLEAN_URL + '/storage/v1/object/public/' + BASE.SHARE_BUCKET + '/' + String(row.share_path).split('/').map(encodeURIComponent).join('/')
      : null;
    return Object.assign({}, row, { url: url });
  };

  /* =========================================================
     ANNOUNCEMENTS
     ========================================================= */
  Api.listAnnouncements = async function () {
    if (Api.mode === 'demo') {
      return deep(Demo.data.announcements.map(function (a) {
        const p = Demo.data.profiles.find(function (x) { return x.id === a.created_by; });
        return Object.assign({}, a, { author: p ? { name: p.name, role: p.role } : null });
      }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }));
    }
    return sure(await Api.sb.from('announcements')
      .select('*, author:profiles!announcements_created_by_fkey(name, role)')
      .order('created_at', { ascending: false }));
  };

  Api.createAnnouncement = async function (o) {
    if (Api.mode === 'demo') {
      Demo.data.announcements.unshift({
        id: 'a-' + App.uid().slice(0, 6), title: o.title, content: o.content,
        is_important: !!o.is_important, created_by: Demo.currentUserId, created_at: nowIso()
      });
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('announcements').insert({
      title: o.title, content: o.content, is_important: !!o.is_important, created_by: me.id
    }));
  };

  Api.deleteAnnouncement = async function (id) {
    if (Api.mode === 'demo') { Demo.data.announcements = Demo.data.announcements.filter(function (a) { return a.id !== id; }); return; }
    sure(await Api.sb.from('announcements').delete().eq('id', id));
  };

  /* =========================================================
     AGENDAS
     ========================================================= */
  Api.listAgendas = async function () {
    if (Api.mode === 'demo') {
      return deep(Demo.data.agendas.map(function (a) {
        const votes = Demo.data.agenda_votes.filter(function (v) { return v.agenda_id === a.id; });
        return Object.assign({}, a, { votes: votes, my_vote: (votes.find(function (v) { return v.user_id === Demo.currentUserId; }) || {}).choice || null });
      }).sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }));
    }
    const me = await Api.me();
    const agendas = sure(await Api.sb.from('agendas')
      .select('*, creator:profiles!agendas_created_by_fkey(name)')
      .order('created_at', { ascending: false }));
    const votes = sure(await Api.sb.from('agenda_votes').select('*'));
    return (agendas || []).map(function (a) {
      const vs = (votes || []).filter(function (v) { return v.agenda_id === a.id; });
      const mine = vs.find(function (v) { return v.user_id === me.id; });
      return Object.assign({}, a, { votes: vs, my_vote: mine ? mine.choice : null });
    });
  };

  Api.vote = async function (agendaId, choice) {
    if (Api.mode === 'demo') {
      const row = Demo.data.agenda_votes.find(function (v) { return v.agenda_id === agendaId && v.user_id === Demo.currentUserId; });
      if (row) row.choice = choice; else Demo.data.agenda_votes.push({ agenda_id: agendaId, user_id: Demo.currentUserId, choice: choice });
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('agenda_votes').upsert({
      agenda_id: agendaId, user_id: me.id, choice: choice, created_at: nowIso()
    }, { onConflict: 'agenda_id,user_id' }));
  };

  Api.createAgenda = async function (o) {
    if (Api.mode === 'demo') {
      Demo.data.agendas.unshift({
        id: 'ag-' + App.uid().slice(0, 6), title: o.title, description: o.description,
        status: 'open', deadline: o.deadline || null, created_by: Demo.currentUserId, created_at: nowIso()
      });
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('agendas').insert({
      title: o.title, description: o.description, deadline: o.deadline || null, created_by: me.id
    }));
  };

  Api.closeAgenda = async function (id) {
    if (Api.mode === 'demo') { const a = Demo.data.agendas.find(function (x) { return x.id === id; }); if (a) a.status = 'closed'; return; }
    sure(await Api.sb.from('agendas').update({ status: 'closed' }).eq('id', id));
  };

  /* =========================================================
     NOTIFICATIONS
     ========================================================= */
  Api.listNotifications = async function () {
    if (Api.mode === 'demo') {
      return deep(Demo.data.notifications.filter(function (n) { return n.user_id === Demo.currentUserId; })
        .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); }));
    }
    const me = await Api.me();
    return sure(await Api.sb.from('notifications').select('*')
      .eq('user_id', me.id).order('created_at', { ascending: false }).limit(100));
  };

  Api.markRead = async function (ids) {
    if (!ids.length) return;
    if (Api.mode === 'demo') {
      Demo.data.notifications.forEach(function (n) { if (ids.indexOf(n.id) >= 0) n.read_at = nowIso(); });
      return;
    }
    sure(await Api.sb.from('notifications').update({ read_at: nowIso() }).in('id', ids));
  };

  Api.markAllRead = async function () {
    if (Api.mode === 'demo') {
      Demo.data.notifications.forEach(function (n) { if (n.user_id === Demo.currentUserId) n.read_at = nowIso(); });
      return;
    }
    const me = await Api.me();
    sure(await Api.sb.from('notifications').update({ read_at: nowIso() }).eq('user_id', me.id).is('read_at', null));
  };

  Api.subscribeNotifications = function (cb) {
    if (Api.mode === 'demo' || !Api.sb) return function () {};
    let ch = null;
    Api.me().then(function (me) {
      ch = Api.sb.channel('notifications-' + me.id)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + me.id }, function (payload) {
          cb(payload.new);
        }).subscribe();
    });
    return function () { if (ch) { try { Api.sb.removeChannel(ch); } catch (e) {} } };
  };

  /* =========================================================
     CONNECTION CHECK
     ========================================================= */
  Api.health = async function () {
    if (Api.mode === 'demo') return { mode: 'demo', ok: false };
    const res = await Api.sb.from('folders').select('id', { count: 'exact', head: true });
    if (res.error) return { mode: 'supabase', ok: false, message: res.error.message };
    return { mode: 'supabase', ok: true, folders: res.count };
  };

  Api.storageUsage = function (files) {
    return (files || []).reduce(function (s, f) { return s + (Number(f.size_bytes) || 0); }, 0);
  };
})(window);
