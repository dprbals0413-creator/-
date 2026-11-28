/* app.js — 부트스트랩, 라우터, 공통 셸 */
(function (global) {
  'use strict';
  const App = global.App = global.App || {};

  App.state = {
    me: null,
    profile: null,
    folders: [],
    files: [],
    favorites: [],
    notifications: [],
    announcements: [],
    agendas: [],
    booted: false,
    lastQuery: {},
    unsub: null
  };

  App.perms = function (profile) {
    const p = profile || {};
    const r = p.role || 'member';
    // 로그인 없이 들어온 방문자(is_guest)는 임원과 같은 쓰기 권한을 가진다.
    // 영구 삭제·사용자 관리(역할 변경)는 로그인한 관리자·회장만 가능하다.
    const guest = !!p.is_guest;
    const staff = guest || ['admin', 'president', 'vice_president', 'secretary'].indexOf(r) >= 0;
    return {
      role: r,
      guest: guest,
      staff: staff,
      admin: !guest && r === 'admin',
      canUpload: staff || r === 'treasurer',
      canWriteNotice: staff,
      canManageFolders: staff,
      canPurge: !guest && (r === 'admin' || r === 'president'),
      canManageUsers: !guest && r === 'admin',
      canSeeTrash: staff,
      canCreateAgenda: staff
    };
  };

  // 화면에 보여 줄 역할 이름 (게스트는 '게스트')
  App.roleName = function (profile) {
    const p = profile || {};
    return p.is_guest ? '게스트' : App.roleLabel(p.role);
  };

  App.go = function (hash) {
    if (location.hash === hash) { App.render(); return; }
    location.hash = hash;
  };

  App.unreadCount = function () {
    return (App.state.notifications || []).filter(function (n) { return !n.read_at; }).length;
  };

  App.reload = async function () {
    const st = App.state;
    if (!st.profile) return;
    const res = await Promise.all([
      App.Api.listFolders(),
      App.Api.listFiles(),
      App.Api.favorites(),
      App.Api.listAnnouncements(),
      App.Api.listAgendas(),
      App.Api.listNotifications()
    ]);
    st.folders = res[0] || [];
    st.files = res[1] || [];
    st.favorites = res[2] || [];
    st.announcements = res[3] || [];
    st.agendas = res[4] || [];
    st.notifications = res[5] || [];
  };

  App.folderById = function (id) {
    return (App.state.folders || []).find(function (f) { return f.id === id; }) || null;
  };
  App.fileById = function (id) {
    return (App.state.files || []).find(function (f) { return f.id === id; }) || null;
  };
  App.folderName = function (id) {
    const f = App.folderById(id);
    return f ? f.name : '문서함';
  };
  App.folderPath = function (id) {
    const out = [];
    let f = App.folderById(id), guard = 0;
    while (f && guard++ < 10) { out.unshift(f); f = App.folderById(f.parent_id); }
    return out;
  };
  App.childFolders = function (parentId) {
    return (App.state.folders || []).filter(function (f) { return (f.parent_id || null) === (parentId || null); })
      .sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
  };
  App.folderFiles = function (folderId, opts) {
    const o = opts || {};
    const all = App.state.files || [];
    return all.filter(function (f) {
      if (o.trash ? !f.is_deleted : f.is_deleted) return false;
      if (folderId && f.folder_id !== folderId) return false;
      if (o.favorites && App.state.favorites.indexOf(f.id) < 0) return false;
      if (o.important && !f.is_important) return false;
      return true;
    });
  };
  App.countFilesIn = function (folderId) {
    // includes subfolders
    let n = 0;
    const stack = [folderId];
    while (stack.length) {
      const cur = stack.pop();
      App.state.files.forEach(function (f) { if (f.folder_id === cur && !f.is_deleted) n++; });
      App.state.folders.forEach(function (f) { if (f.parent_id === cur) stack.push(f.id); });
    }
    return n;
  };

  /* ---------------------------------------------------------
     Shell chrome
     --------------------------------------------------------- */
  const TABS = [
    { key: 'home', label: '홈', icon: 'home', href: '#/home' },
    { key: 'docs', label: '문서', icon: 'folder', href: '#/docs' },
    { key: 'notifications', label: '알림', icon: 'bell', href: '#/notifications' },
    { key: 'profile', label: '내 정보', icon: 'user', href: '#/profile' }
  ];

  App.shell = function (active, inner) {
    const st = App.state;
    const p = st.profile || {};
    const unread = App.unreadCount();
    const perms = App.perms(p);

    const navHtml = TABS.map(function (t) {
      return '<a class="nav-item ' + (active === t.key ? 'on' : '') + '" href="' + t.href + '">' +
        App.icon(t.icon) + '<span>' + t.label + '</span>' +
        (t.key === 'notifications' && unread ? '<span class="nav-dot">' + (unread > 9 ? '9+' : unread) + '</span>' : '') +
        '</a>';
    }).join('');

    const sideLink = function (key, label, icon, href, badge) {
      return '<a class="side-link ' + (active === key ? 'on' : '') + '" href="' + href + '">' +
        App.icon(icon) + '<span>' + label + '</span>' +
        (badge ? '<span class="badge">' + badge + '</span>' : '') + '</a>';
    };

    return '<div class="shell">' +
      '<aside class="sidebar">' +
        '<div class="s-brand">' + App.logoSvg() +
          '<div><b>' + App.esc(App.Api.cfg.APP_NAME) + '</b><span>' + App.esc(App.Api.cfg.COUNCIL_NAME) + '</span></div>' +
        '</div>' +
        '<div class="s-label">메뉴</div>' +
        '<nav class="side-nav">' +
          sideLink('home', '홈', 'home', '#/home') +
          sideLink('docs', '문서함', 'folder', '#/docs') +
          sideLink('recent', '최근 문서', 'clock', '#/docs?view=recent') +
          sideLink('favorites', '즐겨찾기', 'star', '#/docs?view=favorites') +
          sideLink('agendas', '안건 투표', 'check-square', '#/agendas') +
          sideLink('announcements', '공지사항', 'megaphone', '#/announcements') +
          sideLink('notifications', '알림', 'bell', '#/notifications', unread || '') +
          sideLink('profile', '내 정보', 'user', '#/profile') +
        '</nav>' +
        '<div class="s-label">관리</div>' +
        '<nav class="side-nav">' +
          (perms.staff ? sideLink('trash', '휴지통', 'trash', '#/docs?view=trash') : '') +
          sideLink('shares', '공유 링크', 'link', '#/docs?view=shares') +
          (perms.canManageUsers ? sideLink('users', '사용자 관리', 'users', '#/admin/users') : '') +
          sideLink('settings', '연결 설정', 'settings', '#/settings') +
        '</nav>' +
        '<div class="s-user">' +
          '<div class="avatar single" style="width:34px;height:34px;font-size:14px">' + App.esc(App.initials(p.name)) + '</div>' +
          '<div><div class="u-n">' + App.esc(p.name || '') + '</div><div class="u-r">' + App.roleName(p) + '</div></div>' +
        '</div>' +
      '</aside>' +
      '<div class="main"><div class="screen">' + inner + '</div></div>' +
      '<nav class="bottom-nav">' + navHtml + '</nav>' +
      '</div>';
  };

  /* ---------------------------------------------------------
     Boot & routing
     --------------------------------------------------------- */
  let bootWatched = false;

  App.boot = async function () {
    const root = document.getElementById('app');
    const mode = App.Api.init();
    App.state.mode = mode;

    root.innerHTML = '<div class="boot-screen">' + App.logoSvg() +
      '<h1>' + App.esc(App.Api.cfg.APP_NAME) + '</h1>' +
      '<p>' + (mode === 'demo' ? '미리보기 모드로 여는 중…' : '클라우드에 연결하는 중…') + '</p>' +
      '<div class="boot-spinner"></div></div>';

    try {
      let session = await App.Api.session();
      // 로그인 화면에서 막히지 않도록: 세션이 없으면 익명(게스트)으로 바로 들어간다.
      if ((!session || !session.user) && mode !== 'demo') {
        root.innerHTML = '<div class="boot-screen">' + App.logoSvg() +
          '<h1>' + App.esc(App.Api.cfg.APP_NAME) + '</h1>' +
          '<p>바로 들어가는 중…</p>' +
          '<div class="boot-spinner"></div></div>';
        session = await App.Api.ensureSession();
      }
      if (session && session.user) {
        App.state.profile = await App.Api.me();
        App.state.me = session.user;
        await App.reload();
        App.startRealtime();
      } else {
        App.state.guestError = App.Api.guestError || null;
      }
    } catch (e) {
      console.warn('session restore failed', e);
      App.state.guestError = e.message || null;
      App.state.profile = null;
    }

    if (!bootWatched) {
      bootWatched = true;
      App.Api.onAuth(function (event, session) {
        if (event === 'PASSWORD_RECOVERY') {
          App.state.recoveryMode = true;
          App.go('#/login?mode=reset');
          App.render();
          return;
        }
        if (event === 'SIGNED_OUT') {
          App.state.profile = null; App.state.me = null;
          App.render();
        }
      });
    }
    App.state.booted = true;
    await App.render();
  };

  App.startRealtime = function () {
    if (App.state.unsub) { try { App.state.unsub(); } catch (e) {} }
    App.state.unsub = App.Api.subscribeNotifications(function (n) {
      App.state.notifications.unshift(n);
      if (App.currentRoute !== 'notifications') {
        App.toast(n.title + (n.body ? ' · ' + n.body : ''));
      }
      App.render();
    });
  };

  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '') || '/home';
    const qi = raw.indexOf('?');
    const path = qi >= 0 ? raw.slice(0, qi) : raw;
    const query = {};
    if (qi >= 0) {
      new URLSearchParams(raw.slice(qi + 1)).forEach(function (v, k) { query[k] = v; });
    }
    return { path: path || '/home', query: query };
  }

  App.render = async function () {
    const root = document.getElementById('app');
    if (!App.state.booted) return;
    const r = parseHash();
    App.state.lastQuery = r.query;

    if (!App.state.profile) {
      App.currentRoute = 'auth';
      await App.Screens.auth(root, r.query);
      return;
    }

    let name = 'home';
    let arg = null;
    if (r.path === '/' || r.path === '/home') name = 'home';
    else if (r.path === '/docs') name = 'docs';
    else if (r.path === '/folders') { name = 'docs'; r.query.folders = 'all'; }
    else if (r.path === '/notifications') name = 'notifications';
    else if (r.path === '/profile') name = 'profile';
    else if (r.path === '/agendas') name = 'agendas';
    else if (r.path === '/announcements') name = 'announcements';
    else if (r.path === '/admin/users') name = 'users';
    else if (r.path === '/settings') name = 'settings';
    else if (r.path === '/login') { name = 'auth'; }
    else if (r.path.indexOf('/files/') === 0) { name = 'file'; arg = r.path.split('/')[2]; }
    else name = 'home';

    if (name === 'auth') { App.currentRoute = 'auth'; await App.Screens.auth(root, r.query); return; }

    App.currentRoute = name;

    // refresh data for pages that show live counts
    try { await App.reload(); } catch (e) { console.warn(e); }

    const fn = App.Screens[name];
    if (!fn) { root.innerHTML = App.shell('home', '<div class="empty"><h4>페이지를 찾을 수 없습니다</h4></div>'); return; }
    // 매 렌더마다 새 호스트를 만들어 이전 화면의 이벤트 리스너가 남지 않게 한다.
    root.innerHTML = '';
    const host = document.createElement('div');
    root.appendChild(host);
    try {
      await fn(host, r.query, arg);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (e) {
      console.error(e);
      host.innerHTML = App.shell('home',
        '<div class="topbar"><div class="side left"></div><h2>오류</h2><div class="side right"></div></div>' +
        '<div class="page"><div class="banner"><span>' + App.icon('alert') + '</span><div>화면을 불러오지 못했습니다.<br><b>' +
        App.esc(e.message || String(e)) + '</b></div></div>' +
        '<button class="btn btn-soft" style="margin-top:14px" onclick="App.render()">다시 시도</button></div>');
    }
  };

  global.addEventListener('hashchange', function () {
    if (App.closeSheet) App.closeSheet();
    App.render();
  });
  global.addEventListener('load', function () {
    if (!App.state.booted) App.boot();
  });
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(function () { if (!App.state.booted) App.boot(); }, 0);
  }
})(window);
