/* screens.js — 화면 렌더러 */
(function (global) {
  'use strict';
  const App = global.App = global.App || {};
  const S = App.Screens = {};
  const esc = App.esc;

  const CATS = [
    { key: 'all', label: '전체', names: null },
    { key: 'meeting', label: '회의자료', names: ['회의록', '결재 완료 회의록'] },
    { key: 'notice', label: '공지문', names: ['공지사항'] },
    { key: 'form', label: '서식', names: ['각종 서식'] },
    { key: 'etc', label: '기타', names: ['안건 및 건의사항', '임원 자료', '행사 자료', '자치회 규칙 및 운영자료', '컴패션 후원사업', '기타 자료'] }
  ];
  const SORTS = [
    { key: 'new', label: '최신순' }, { key: 'old', label: '오래된 순' },
    { key: 'name', label: '이름순' }, { key: 'updated', label: '수정 날짜순' }, { key: 'size', label: '파일 크기순' }
  ];
  const TYPES = [
    { key: 'all', label: '모든 형식' }, { key: 'pdf', label: 'PDF' }, { key: 'hwp', label: '한글(HWP)' },
    { key: 'doc', label: '워드' }, { key: 'xls', label: '엑셀' }, { key: 'ppt', label: '프레젠테이션' },
    { key: 'img', label: '이미지' }, { key: 'zip', label: '압축파일' }
  ];

  function topbar(title, opts) {
    opts = opts || {};
    return '<div class="topbar">' +
      '<div class="side left">' + (opts.back ? '<a class="icon-btn" href="' + opts.back + '" aria-label="뒤로 가기">' + App.icon('chevron-left') + '</a>' : '') + '</div>' +
      '<h2>' + title + '</h2>' +
      '<div class="side right">' + (opts.right || '') + '</div>' +
      '</div>';
  }

  function demoBanner() {
    if (App.Api.mode !== 'demo') return '';
    return '<div class="banner">' + App.icon('info') +
      '<div><b>미리보기 모드</b> · 샘플 데이터로 보는 중입니다. ' +
      '<a class="link" href="#/settings">Supabase 연결</a>하면 실제로 저장됩니다.</div></div>';
  }

  function fileMeta(f) {
    const up = f.uploader && f.uploader.name ? ' · ' + esc(f.uploader.name) : '';
    return App.fmtDate(f.created_at) + ' · ' + App.fmtSize(f.size_bytes) + up;
  }

  function fileRow(f, opts) {
    opts = opts || {};
    const fav = App.state.favorites.indexOf(f.id) >= 0;
    const actions = opts.trash
      ? '<button class="icon-btn" data-restore="' + f.id + '" aria-label="복구" title="복구">' + App.icon('restore') + '</button>' +
        (App.perms(App.state.profile).canPurge ? '<button class="icon-btn" data-purge="' + f.id + '" aria-label="영구 삭제" title="영구 삭제" style="color:#ef4444">' + App.icon('trash') + '</button>' : '')
      : '<button class="icon-btn" data-dl="' + f.id + '" aria-label="다운로드" title="다운로드">' + App.icon('download') + '</button>' +
        '<button class="icon-btn" data-menu="' + f.id + '" aria-label="더보기" title="더보기">' + App.icon('more') + '</button>';
    return '<div class="file-row" data-file-id="' + f.id + '">' +
      App.fileIcon(f.name, f.mime_type) +
      '<a class="meta" href="#/files/' + f.id + '" style="color:inherit">' +
        '<div class="n">' +
          (f.is_important ? '<span class="pin" title="중요 문서">' + App.icon('pin-fill', 'ic-sm') + '</span>' : '') +
          '<span>' + esc(f.name) + '</span>' +
          (fav ? '<span class="pin" title="즐겨찾기">' + App.icon('star-fill', 'ic-sm') + '</span>' : '') +
        '</div>' +
        '<div class="s">' + (opts.hideFolder ? '' : '') + fileMeta(f) + '</div>' +
      '</a>' +
      '<div class="act">' + actions + '</div>' +
    '</div>';
  }

  function bindFileRowActions(root) {
    root.addEventListener('click', function (e) {
      const dl = e.target.closest('[data-dl]');
      if (dl) { e.preventDefault(); App.Actions.download(App.fileById(dl.getAttribute('data-dl'))); return; }
      const menu = e.target.closest('[data-menu]');
      if (menu) { e.preventDefault(); App.Actions.fileMenu(App.fileById(menu.getAttribute('data-menu'))); return; }
      const restore = e.target.closest('[data-restore]');
      if (restore) {
        e.preventDefault();
        const f = App.fileById(restore.getAttribute('data-restore'));
        App.Actions.restore([f]);
        return;
      }
      const purge = e.target.closest('[data-purge]');
      if (purge) {
        e.preventDefault();
        App.Actions.purge([App.fileById(purge.getAttribute('data-purge'))]);
        return;
      }
    });
  }

  function emptyBlock(icon, title, desc, actionHtml) {
    return '<div class="empty">' + App.icon(icon) + '<h4>' + title + '</h4><p>' + desc + '</p>' + (actionHtml || '') + '</div>';
  }

  function folderRow(f) {
    const n = App.countFilesIn(f.id);
    const subs = App.childFolders(f.id).length;
    const desc = f.description || (subs ? '하위 폴더 ' + subs + '개' : '폴더가 비어 있습니다.');
    return '<a class="folder-row" href="#/docs?folder=' + f.id + '">' + App.folderSvg() +
      '<div class="folder-body"><div class="n">' + esc(f.name) + '</div><div class="s">' + esc(desc) + '</div></div>' +
      (n ? '<span class="folder-count">' + n + '</span>' : '') +
      '<span class="chev">' + App.icon('chevron-right') + '</span></a>';
  }

  function sortSelect(q, extra) {
    return '<label class="select-mini">' + App.icon('filter', 'ic-sm') +
      '<select id="sort-sel">' + SORTS.map(function (s) {
        return '<option value="' + s.key + '"' + ((q.sort || 'new') === s.key ? ' selected' : '') + '>' + s.label + '</option>';
      }).join('') + '</select></label>';
  }

  function typeSelect(q) {
    return '<label class="select-mini">' +
      '<select id="type-sel">' + TYPES.map(function (t) {
        return '<option value="' + t.key + '"' + ((q.type || 'all') === t.key ? ' selected' : '') + '>' + t.label + '</option>';
      }).join('') + '</select></label>';
  }

  function sortFiles(files, key) {
    const arr = files.slice();
    const by = key || 'new';
    arr.sort(function (a, b) {
      if (by === 'old') return new Date(a.created_at) - new Date(b.created_at);
      if (by === 'name') return String(a.name).localeCompare(String(b.name), 'ko');
      if (by === 'updated') return new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at);
      if (by === 'size') return (b.size_bytes || 0) - (a.size_bytes || 0);
      return new Date(b.created_at) - new Date(a.created_at);
    });
    return arr;
  }

  function filterFiles(files, type) {
    if (!type || type === 'all') return files;
    return files.filter(function (f) { return App.rule(f.name, f.mime_type).key === type; });
  }

  /* =========================================================
     AUTH
     ========================================================= */
  S.auth = async function (root, q) {
    const mode = (q.mode === 'reset' || App.state.recoveryMode) ? 'reset' : (q.mode === 'signup' ? 'signup' : 'login');
    const demo = App.Api.mode === 'demo';
    if (mode === 'reset') {
      root.innerHTML =
        '<div class="auth-screen">' +
          '<div class="auth-brand">' + App.logoSvg() +
            '<h1>' + esc(App.Api.cfg.APP_NAME) + '</h1>' +
            '<p>새 비밀번호를 설정해 주세요.</p>' +
            '<span class="council">' + esc(App.Api.cfg.COUNCIL_NAME) + '</span>' +
          '</div>' +
          '<div class="auth-card">' +
            '<form id="reset-form" novalidate>' +
              '<div class="field"><label>새 비밀번호</label><div class="control">' + App.icon('lock') +
                '<input id="rs-pw" type="password" placeholder="6자 이상" autocomplete="new-password"></div></div>' +
              '<div class="field"><label>새 비밀번호 확인</label><div class="control">' + App.icon('lock') +
                '<input id="rs-pw2" type="password" placeholder="다시 입력" autocomplete="new-password"></div></div>' +
              '<button class="btn btn-primary btn-block" id="rs-go" type="submit">비밀번호 변경 후 로그인</button>' +
            '</form>' +
          '</div>' +
          '<div class="auth-foot">© 2026 ' + esc(App.Api.cfg.COUNCIL_NAME) + ' · 아동자치회 문서 클라우드</div>' +
        '</div>';
      const rsGo = root.querySelector('#rs-go');
      const pw1 = root.querySelector('#rs-pw');
      const pw2 = root.querySelector('#rs-pw2');
      root.querySelector('#reset-form').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const p1 = pw1.value, p2 = pw2.value;
        if (!p1 || p1.length < 6) { App.toast('비밀번호는 6자 이상으로 입력해 주세요.', 'err'); return; }
        if (p1 !== p2) { App.toast('비밀번호가 서로 다릅니다.', 'err'); return; }
        rsGo.disabled = true; rsGo.textContent = '변경 중…';
        try {
          await App.Api.updatePassword(p1);
          App.state.recoveryMode = false;
          App.toast('비밀번호가 변경되었습니다!', 'ok');
          App.state.profile = await App.Api.me();
          if (App.state.profile) {
            App.state.me = { id: App.state.profile.id };
            await App.reload();
            App.startRealtime();
            App.go('#/home');
            await App.render();
          } else {
            App.go('#/login');
            await App.render();
          }
        } catch (err) {
          App.toast(err.message || '비밀번호를 변경하지 못했습니다.', 'err');
          rsGo.disabled = false; rsGo.textContent = '비밀번호 변경 후 로그인';
        }
      });
      return;
    }
    root.innerHTML =
      '<div class="auth-screen">' +
        '<div class="auth-brand">' + App.logoSvg() +
          '<h1>' + esc(App.Api.cfg.APP_NAME) + '</h1>' +
          '<p>함께하는 자치회,<br>더 편리한 소통과 관리!</p>' +
          '<span class="council">' + esc(App.Api.cfg.COUNCIL_NAME) + '</span>' +
        '</div>' +
        '<div class="auth-card">' +
          '<div class="auth-tabs">' +
            '<a href="#/login" style="flex:1;text-align:center;padding:9px 0;border-radius:9px;font-size:14px;font-weight:600;' + (mode === 'login' ? 'background:#fff;color:#1f66e0;box-shadow:0 2px 8px rgba(23,65,138,.06)' : 'color:#6b7c99') + '">로그인</a>' +
            '<a href="#/login?mode=signup" style="flex:1;text-align:center;padding:9px 0;border-radius:9px;font-size:14px;font-weight:600;' + (mode === 'signup' ? 'background:#fff;color:#1f66e0;box-shadow:0 2px 8px rgba(23,65,138,.06)' : 'color:#6b7c99') + '">회원가입</a>' +
          '</div>' +
          '<form id="auth-form" novalidate>' +
          (mode === 'signup'
            ? '<div class="field"><label>이름</label><div class="control">' + App.icon('user') + '<input id="au-name" placeholder="홍길동" autocomplete="name"></div></div>'
            : '') +
          '<div class="field"><label>이메일</label><div class="control">' + App.icon('user') +
            '<input id="au-email" type="email" placeholder="name@example.com" autocomplete="username" inputmode="email"></div></div>' +
          '<div class="field"><label>비밀번호</label><div class="control">' + App.icon('lock') +
            '<input id="au-pw" type="password" placeholder="' + (mode === 'signup' ? '8자 이상' : '비밀번호') + '" autocomplete="' + (mode === 'signup' ? 'new-password' : 'current-password') + '"></div>' +
          '</div>' +
          '<button class="btn btn-primary btn-block" id="au-go" type="submit">' + (mode === 'signup' ? '회원가입' : '로그인') + '</button>' +
          '</form>' +
          (demo ? '<div class="auth-demo"><b>연결 전 미리보기</b><br>Supabase가 아직 연결되지 않았습니다.<br>아래 버튼을 누르면 샘플 데이터로 화면을 둘러볼 수 있습니다.' +
            '<button class="btn btn-soft btn-block" id="au-demo" style="margin-top:10px;height:40px">미리보기로 둘러보기</button></div>' : '') +
          (!demo ? '<div class="auth-guest">' +
            (App.state.guestError ? '<div class="auth-guest-err">' + esc(App.state.guestError) + '</div>' : '') +
            '<button class="btn btn-soft btn-block" id="au-guest" style="height:44px">로그인 없이 바로 들어가기</button>' +
            '<p class="auth-guest-note">자치회 구성원은 로그인 없이도 문서 열람·업로드·공유를 모두 쓸 수 있습니다.<br>관리자 계정으로 들어가려면 위에서 로그인하세요.</p>' +
          '</div>' : '') +
          '<p class="auth-note">' + (mode === 'signup' ? '가입 후 관리자가 역할(회장·서기 등)을 지정할 수 있습니다.' : '계정이 없으신가요? 회원가입을 눌러 주세요.') + '</p>' +
        '</div>' +
        '<div class="auth-foot">© 2026 ' + esc(App.Api.cfg.COUNCIL_NAME) + ' · 아동자치회 문서 클라우드</div>' +
      '</div>';

    const go = root.querySelector('#au-go');
    const email = root.querySelector('#au-email');
    const pw = root.querySelector('#au-pw');
    const name = root.querySelector('#au-name');

    async function submit() {
      const e = email.value.trim(), p = pw.value;
      if (!e || !p) { App.toast('이메일과 비밀번호를 입력해 주세요.', 'err'); return; }
      if (mode === 'signup' && !name.value.trim()) { App.toast('이름을 입력해 주세요.', 'err'); return; }
      go.disabled = true; go.textContent = '잠시만요…';
      try {
        if (mode === 'signup') {
          const res = await App.Api.signUp({ email: e, password: p, name: name.value.trim() });
          if (!res.session && App.Api.mode === 'supabase') {
            App.toast('가입 확인 메일을 보냈습니다. 메일에서 인증한 뒤 로그인해 주세요.', 'ok');
            go.disabled = false; go.textContent = '회원가입';
            return;
          }
        } else {
          await App.Api.signIn(e, p);
        }
        App.state.profile = await App.Api.me();
        if (!App.state.profile) throw new Error('프로필을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
        App.state.me = { id: App.state.profile.id };
        await App.reload();
        App.startRealtime();
        App.go('#/home');
        await App.render();
      } catch (err) {
        App.toast(err.message || '로그인하지 못했습니다.', 'err');
        go.disabled = false; go.textContent = mode === 'signup' ? '회원가입' : '로그인';
      }
    }

    root.querySelector('#auth-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      submit();
    });
    [email, pw, name].forEach(function (el) {
      if (!el) return;
      el.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); submit(); }
      });
    });

    const demoBtn = root.querySelector('#au-demo');
    if (demoBtn) demoBtn.addEventListener('click', async function () {
      this.disabled = true; this.textContent = '여는 중…';
      await App.Api.signIn('gyumin@example.com', 'demo1234');
      App.state.profile = await App.Api.me();
      App.state.me = { id: App.state.profile.id };
      await App.reload();
      App.go('#/home');
      await App.render();
    });

    // 로그인 없이 바로 들어가기 (익명 게스트 세션)
    const guestBtn = root.querySelector('#au-guest');
    if (guestBtn) guestBtn.addEventListener('click', async function () {
      const label = this.innerHTML;
      this.disabled = true; this.textContent = '들어가는 중…';
      try {
        App.Api.setGuestDisabled(false);
        const s = await App.Api.ensureSession();
        if (!s || !s.user) throw new Error(App.Api.guestError || '게스트 접속을 시작하지 못했습니다.');
        App.state.profile = await App.Api.me();
        if (!App.state.profile) throw new Error('프로필을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
        App.state.me = s.user;
        App.state.guestError = null;
        await App.reload();
        App.startRealtime();
        App.go('#/home');
        await App.render();
      } catch (err) {
        App.state.guestError = err.message || '게스트 접속을 시작하지 못했습니다.';
        App.toast(App.state.guestError, 'err');
        this.disabled = false; this.innerHTML = label;
      }
    });
  };

  /* =========================================================
     HOME
     ========================================================= */
  S.home = async function (root) {
    const st = App.state;
    const p = st.profile;
    const recent = sortFiles(st.files.filter(function (f) { return !f.is_deleted; }), 'new').slice(0, 4);
    const notices = (st.announcements || []).slice(0, 3);
    const openAgenda = (st.agendas || []).find(function (a) { return a.status === 'open'; }) || (st.agendas || [])[0];
    const meetingFolder = st.folders.find(function (f) { return f.name === '회의록'; });
    const docsHref = '#/docs';

    const quick = [
      { label: '문서함', icon: 'folder', href: docsHref },
      { label: '회의록', icon: 'calendar', href: meetingFolder ? '#/docs?folder=' + meetingFolder.id : docsHref },
      { label: '공지사항', icon: 'megaphone', href: '#/announcements' },
      { label: '안건 투표', icon: 'check-square', href: '#/agendas' }
    ].map(function (q) {
      return '<a class="quick" href="' + q.href + '"><span class="q-ic">' + App.icon(q.icon) + '</span><span>' + q.label + '</span></a>';
    }).join('');

    const noticeRows = notices.length ? notices.map(function (a) {
      return '<button class="notice-row ' + (a.is_important ? 'important' : '') + '" data-notice="' + a.id + '">' +
        '<span class="notice-dot"></span>' +
        '<span class="t">' + (a.is_important ? '<span class="pin">' + App.icon('pin-fill', 'ic-sm') + '</span> ' : '') + esc(a.title) + '</span>' +
        '<span class="d">' + App.fmtShort(a.created_at) + '</span></button>';
    }).join('') : emptyBlock('megaphone', '등록된 공지가 없습니다', '새 공지가 올라오면 여기에 보입니다.');

    const recentRows = recent.length ? recent.map(function (f) {
      return '<a class="recent-file" href="#/files/' + f.id + '">' + App.fileIcon(f.name, f.mime_type) +
        '<div style="flex:1;min-width:0"><div class="n" style="font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(f.name) + '</div>' +
        '<div style="font-size:11.5px;color:#8b9ab3;margin-top:2px">' + esc(App.folderName(f.folder_id)) + ' · ' + App.fmtShort(f.created_at) + '</div></div>' +
        '<span class="chev" style="color:#8b9ab3">' + App.icon('chevron-right') + '</span></a>';
    }).join('') : emptyBlock('file', '아직 문서가 없습니다', '문서함에서 첫 문서를 올려 보세요.');

    let agendaHtml = emptyBlock('check-square', '진행 중인 안건이 없습니다', '임원이 안건을 올리면 여기에서 투표할 수 있습니다.');
    if (openAgenda) {
      const t = tally(openAgenda);
      const mine = openAgenda.my_vote;
      agendaHtml = '<div class="agenda-mini">' +
        '<h4>' + esc(openAgenda.title) + '</h4>' +
        '<div class="desc">' + esc(openAgenda.description || '') + '</div>' +
        (openAgenda.deadline ? '<div class="deadline" style="margin-top:8px;font-size:11.5px;color:#f59e0b;font-weight:600">' + App.icon('clock', 'ic-sm') + ' ' + App.fmtDate(openAgenda.deadline) + '까지</div>' : '') +
        '<div class="tally">' +
          tallyRow('찬성', t.agree, t.total, 'agree') +
          tallyRow('반대', t.disagree, t.total, 'disagree') +
        '</div>' +
        (openAgenda.status === 'open'
          ? '<div class="vote-row"><button class="vote-btn ' + (mine === 'agree' ? 'mine' : '') + '" data-vote="agree" data-agenda="' + openAgenda.id + '">찬성 ' + t.agree + '</button>' +
            '<button class="vote-btn ' + (mine === 'disagree' ? 'mine' : '') + '" data-vote="disagree" data-agenda="' + openAgenda.id + '">반대 ' + t.disagree + '</button></div>'
          : '<div class="vote-state">' + App.icon('check', 'ic-sm') + ' 투표가 마감되었습니다</div>') +
        '<a href="#/agendas" style="display:inline-block;margin-top:11px;font-size:12.5px;font-weight:700">안건 전체 보기 →</a>' +
        '</div>';
    }

    root.innerHTML = App.shell('home',
      '<div class="hero">' +
        '<div class="hero-inner">' +
          '<div class="hero-top"><a class="icon-btn" href="#/settings" aria-label="설정">' + App.icon('settings') + '</a></div>' +
          '<div class="hero-brand">' + App.logoSvg() +
            '<div><h1>' + esc(App.Api.cfg.APP_NAME) + '</h1>' +
            '<p>함께하는 자치회,<br>더 편리한 소통과 관리!</p></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="home-panel"><div class="quick-card"><div class="quick-grid">' + quick + '</div></div></div>' +
      '<div class="home-body">' +
        demoBanner() +
        '<div class="home-cols">' +
          '<div>' +
            '<div class="section-head"><h3>' + App.icon('megaphone') + ' 최신 공지</h3><a class="more" href="#/announcements">더보기 ' + App.icon('chevron-right') + '</a></div>' +
            '<div class="card notice-list">' + noticeRows + '</div>' +
            '<div class="section-head"><h3>' + App.icon('clock') + ' 최근 문서</h3><a class="more" href="#/docs?view=recent">더보기 ' + App.icon('chevron-right') + '</a></div>' +
            '<div class="card" style="padding:4px 2px">' + recentRows + '</div>' +
          '</div>' +
          '<div>' +
            '<div class="section-head"><h3>' + App.icon('check-square') + ' 안건 투표</h3><a class="more" href="#/agendas">더보기 ' + App.icon('chevron-right') + '</a></div>' +
            '<div class="card">' + agendaHtml + '</div>' +
            '<div class="section-head"><h3>' + App.icon('folder') + ' 문서함 요약</h3></div>' +
            '<div class="card card-pad">' +
              '<div class="profile-stats" style="box-shadow:none;padding:4px 0">' +
                '<div class="st"><b>' + st.files.filter(function (f) { return !f.is_deleted; }).length + '</b><span>문서</span></div>' +
                '<div class="st"><b>' + st.folders.length + '</b><span>폴더</span></div>' +
                '<div class="st"><b>' + App.unreadCount() + '</b><span>새 알림</span></div>' +
              '</div>' +
              '<a class="btn btn-soft btn-block btn-sm" href="#/docs" style="margin-top:10px">문서함 열기</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>');

    root.addEventListener('click', function (e) {
      const n = e.target.closest('[data-notice]');
      if (n) {
        const a = App.state.announcements.find(function (x) { return x.id === n.getAttribute('data-notice'); });
        if (a) App.Actions.showAnnouncement(a);
        return;
      }
      const v = e.target.closest('[data-vote]');
      if (v) {
        const ag = App.state.agendas.find(function (x) { return x.id === v.getAttribute('data-agenda'); });
        if (ag) App.Actions.vote(ag, v.getAttribute('data-vote'));
      }
    });
  };

  function tally(a) {
    const votes = a.votes || [];
    const agree = votes.filter(function (v) { return v.choice === 'agree'; }).length;
    const disagree = votes.filter(function (v) { return v.choice === 'disagree'; }).length;
    const abstain = votes.filter(function (v) { return v.choice === 'abstain'; }).length;
    return { agree: agree, disagree: disagree, abstain: abstain, total: votes.length || 1 };
  }
  function tallyRow(label, n, total, cls) {
    const pct = total ? Math.round((n / total) * 100) : 0;
    return '<div class="tally-row"><span class="lab">' + label + '</span><span class="bar ' + cls + '"><span style="width:' + pct + '%"></span></span><span class="n">' + n + '</span></div>';
  }

  /* =========================================================
     DOCS
     ========================================================= */
  S.docs = async function (root, q) {
    const view = q.view || 'root';
    const folderId = q.folder || null;
    const folder = folderId ? App.folderById(folderId) : null;
    const perms = App.perms(App.state.profile);
    const searchOpen = q.search === '1';
    const showAllFolders = q.folders === 'all';

    let title = '문서함';
    let back = null;
    let right = '<a class="icon-btn" href="#/docs?search=1' + (folderId ? '&folder=' + folderId : '') + '" aria-label="검색">' + App.icon('search') + '</a>';
    if (perms.canManageFolders && view === 'root' && !folder) {
      right += '<button class="icon-btn" id="new-folder" aria-label="새 폴더" title="새 폴더">' + App.icon('folder-plus') + '</button>';
    }
    if (perms.canManageFolders && folder) {
      right += '<button class="icon-btn" id="folder-menu" aria-label="폴더 관리" title="폴더 관리">' + App.icon('more') + '</button>';
    }

    if (view === 'recent') { title = '최근 문서'; back = '#/docs'; }
    else if (view === 'favorites') { title = '즐겨찾기'; back = '#/docs'; }
    else if (view === 'trash') { title = '휴지통'; back = '#/docs'; }
    else if (view === 'shares') { title = '공유 링크'; back = '#/docs'; right = ''; }
    else if (folder) { title = esc(folder.name); back = folder.parent_id ? '#/docs?folder=' + folder.parent_id : '#/docs'; }

    if (view === 'trash' && !perms.staff) { App.go('#/docs'); return; }

    let body = '';

    /* ---------- shares view ---------- */
    if (view === 'shares') {
      let links = [];
      try { links = await App.Api.listShareLinks(); } catch (e) { links = []; }
      body = '<div class="page">' + demoBanner();
      body += links.length ? '<div class="card" style="margin-top:12px">' + links.map(function (l) {
        const expired = l.expires_at && new Date(l.expires_at) < new Date();
        return '<div class="share-row">' + App.icon('link') +
          '<div class="info"><div class="n">' + esc((l.file && l.file.name) || '삭제된 문서') + '</div>' +
          '<div class="s">' + (expired ? '만료됨' : (l.expires_at ? App.fmtDate(l.expires_at) + '까지' : '기간 없음')) + ' · ' + (l.access_mode === 'download' ? '다운로드 허용' : '보기만') + '</div></div>' +
          '<button class="btn btn-xs btn-soft" data-copy-link="' + l.token + '">복사</button>' +
          '<button class="btn btn-xs btn-danger" data-revoke="' + l.id + '">끄기</button>' +
          '</div>';
      }).join('') + '</div>'
        : emptyBlock('link', '공유 링크가 없습니다', '문서 상세 화면에서 공유 링크를 만들 수 있습니다.');
      body += '</div>';
      root.innerHTML = App.shell('shares', topbar(title, { back: back }) + body);
      root.addEventListener('click', function (e) {
        const c = e.target.closest('[data-copy-link]');
        if (c) {
          const url = new URL('share.html?token=' + c.getAttribute('data-copy-link'), location.href).href;
          App.copyText(url).then(function (ok) { App.toast(ok ? '공유 링크를 복사했습니다.' : '복사하지 못했습니다.', ok ? 'ok' : 'err'); });
          return;
        }
        const r = e.target.closest('[data-revoke]');
        if (r) {
          const link = links.find(function (x) { return x.id === r.getAttribute('data-revoke'); });
          if (link) App.Actions.revokeShare(link);
        }
      });
      return;
    }

    /* ---------- list data ---------- */
    let list = [];
    let folders = [];
    let heading = '';

    if (view === 'trash') {
      list = sortFiles(App.folderFiles(null, { trash: true }).filter(function (f) { return !folderId || f.folder_id === folderId; }), q.sort);
    } else if (view === 'favorites') {
      list = sortFiles(App.folderFiles(null, { favorites: true }).filter(function (f) { return !folderId || f.folder_id === folderId; }), q.sort);
    } else if (view === 'recent') {
      list = sortFiles(App.folderFiles(null).filter(function (f) { return !folderId || f.folder_id === folderId; }), 'new').slice(0, 30);
    } else if (folder) {
      folders = App.childFolders(folder.id);
      list = sortFiles(App.folderFiles(folder.id), q.sort);
    }

    if (!folder && (view === 'root' || view === 'recent' || view === 'favorites')) {
      const cat = q.cat || 'all';
      const catNames = (CATS.find(function (c) { return c.key === cat; }) || CATS[0]).names;
      folders = App.childFolders(null).filter(function (f) { return !catNames || catNames.indexOf(f.name) >= 0; });
    }

    if (view === 'root' && !folder) {
      heading = '';
    } else if (folder) {
      const path = App.folderPath(folder.id);
      heading = '<div class="breadcrumb"><a href="#/docs" style="color:#1f66e0;font-weight:600">문서함</a>' +
        path.map(function (f, i) {
          return App.icon('chevron-right') + (i === path.length - 1 ? '<span>' + esc(f.name) + '</span>' : '<a href="#/docs?folder=' + f.id + '" style="color:#1f66e0;font-weight:600">' + esc(f.name) + '</a>');
        }).join('') + '</div>';
    }

    /* ---------- chips ---------- */
    let chips = '';
    if (view === 'root' && !folder) {
      const cat = q.cat || 'all';
      chips = '<div class="chips">' + CATS.map(function (c) {
        return '<a class="chip ' + (cat === c.key ? 'on' : '') + '" href="#/docs?cat=' + c.key + '">' + c.label + '</a>';
      }).join('') + '</div>';
    }

    const searchBar = searchOpen
      ? '<div class="search-wrap"><div class="search-bar">' + App.icon('search') +
        '<input id="doc-search" placeholder="파일 이름으로 검색" autocomplete="off">' +
        '<a class="clear" href="#' + (location.hash.replace(/^#/, '') || '/docs').replace(/[?&]search=1/, '') + '">닫기</a></div></div>'
      : '';

    const toolbar = (view === 'trash')
      ? '<div class="toolbar"><span style="font-size:12px;color:#8b9ab3">' + list.length + '개 문서</span><span class="spacer"></span>' + sortSelect(q) + '</div>'
      : '<div class="toolbar"><span style="font-size:12px;color:#8b9ab3">' + list.length + '개 문서</span><span class="spacer"></span>' + typeSelect(q) + sortSelect(q) + '</div>';

    body += '<div class="page">' + demoBanner() + chips + searchBar + heading;

    if (folders.length) {
      const isRoot = view === 'root' && !folder;
      const shown = (isRoot && !showAllFolders) ? folders.slice(0, 3) : folders;
      body += '<div class="folder-list">' + shown.map(folderRow).join('') + '</div>';
      if (isRoot && !showAllFolders && folders.length > shown.length) {
        body += '<a class="btn btn-soft btn-block btn-sm" href="#/docs?folders=all" style="margin-top:9px">전체 폴더 ' + folders.length + '개 보기</a>';
      }
      if (isRoot && showAllFolders) {
        body += '<div style="text-align:right;margin-top:8px"><a href="#/docs" style="font-size:12.5px;font-weight:600;color:#6b7c99">접기</a></div>';
      }
    }

    if (view === 'root' && !folder) {
      const recent = sortFiles(App.folderFiles(null), 'new').slice(0, searchOpen ? 60 : 6);
      if (recent.length) {
        body += '<div class="section-head"><h3>' + App.icon(searchOpen ? 'search' : 'clock') + ' ' + (searchOpen ? '전체 문서' : '최근 문서') + '</h3>' +
          (searchOpen ? '<span class="more">' + recent.length + '개</span>' : '<a class="more" href="#/docs?view=recent">더보기 ' + App.icon('chevron-right') + '</a>') + '</div>';
        body += '<div class="file-list" id="doc-files">' + recent.map(function (f) { return fileRow(f); }).join('') + '</div>';
      }
    } else {
      body += toolbar;
      body += '<div class="file-list" id="doc-files">' +
        (list.length ? filterFiles(list, q.type).map(function (f) { return fileRow(f, { trash: view === 'trash' }); }).join('')
          : '') + '</div>';
      if (!list.length) {
        body += emptyBlock(
          view === 'trash' ? 'trash' : view === 'favorites' ? 'star' : folders.length ? 'file' : 'folder',
          view === 'trash' ? '휴지통이 비어 있습니다' : view === 'favorites' ? '즐겨찾기한 문서가 없습니다' : folders.length ? '이 폴더에 문서가 없습니다' : '폴더가 비어 있습니다',
          view === 'trash' ? '삭제한 문서는 이곳에 보관됩니다.' : '문서를 올리면 이곳에 표시됩니다.',
          (perms.canUpload && view !== 'trash') ? '<button class="btn btn-primary btn-sm" id="empty-upload">문서 업로드</button>' : ''
        );
      }
      if (view === 'trash' && list.length && perms.canPurge) {
        body += '<div class="toolbar" style="margin-top:12px"><span class="spacer"></span><button class="btn btn-xs btn-danger" id="trash-all">휴지통 비우기</button></div>';
      }
    }

    body += '</div>';

    const fab = (perms.canUpload && view !== 'trash' && view !== 'favorites')
      ? '<button class="fab" id="fab-upload" aria-label="문서 업로드">' + App.icon('plus') + '</button>' : '';

    root.innerHTML = App.shell(view === 'root' ? 'docs' : 'docs', topbar(title, { back: back, right: right }) + body + fab);

    bindFileRowActions(root);

    const fabBtn = root.querySelector('#fab-upload');
    if (fabBtn) fabBtn.addEventListener('click', function () { App.Actions.uploadSheet(folderId); });

    const newFolder = root.querySelector('#new-folder');
    if (newFolder) newFolder.addEventListener('click', function () {
      App.Actions.folderSheet({ parentId: folderId || '' });
    });

    const folderMenu = root.querySelector('#folder-menu');
    if (folderMenu && folder) folderMenu.addEventListener('click', function () {
      const items = [
        { icon: 'folder-plus', label: '하위 폴더 만들기', run: function () { App.Actions.folderSheet({ parentId: folder.id }); } },
        { icon: 'edit', label: '폴더 이름·설명 수정', run: function () { App.Actions.folderSheet({ folder: folder }); } },
        { icon: 'upload', label: '이 폴더에 문서 올리기', run: function () { App.Actions.uploadSheet(folder.id); } }
      ];
      App.openSheet({
        title: '<span style="font-size:14px;font-weight:600;color:#6b7c99">' + App.esc(folder.name) + '</span>',
        body: '<div class="menu-card" style="margin:0;box-shadow:none">' + items.map(function (it, i) {
          return '<button class="menu-item" data-fm="' + i + '"><span class="m-ic">' + App.icon(it.icon) + '</span><span class="m-t">' + it.label + '</span></button>';
        }).join('') + '</div>',
        onMount: function (ov) {
          ov.addEventListener('click', function (e) {
            const btn = e.target.closest('[data-fm]');
            if (!btn) return;
            App.closeSheet();
            setTimeout(items[Number(btn.getAttribute('data-fm'))].run, 80);
          });
        }
      });
    });
    const emptyUp = root.querySelector('#empty-upload');
    if (emptyUp) emptyUp.addEventListener('click', function () { App.Actions.uploadSheet(folderId); });

    const sortSel = root.querySelector('#sort-sel');
    if (sortSel) sortSel.addEventListener('change', function () {
      const params = new URLSearchParams(location.hash.split('?')[1] || '');
      params.set('sort', sortSel.value);
      location.hash = '/docs?' + params.toString();
    });
    const typeSel = root.querySelector('#type-sel');
    if (typeSel) typeSel.addEventListener('change', function () {
      const params = new URLSearchParams(location.hash.split('?')[1] || '');
      params.set('type', typeSel.value);
      location.hash = '/docs?' + params.toString();
    });

    const searchInput = root.querySelector('#doc-search');
    if (searchInput) {
      if (searchOpen) setTimeout(function () { searchInput.focus(); }, 60);
      searchInput.addEventListener('input', function () {
        const term = searchInput.value.trim().toLowerCase();
        let shown = 0;
        root.querySelectorAll('[data-file-id]').forEach(function (el) {
          const f = App.fileById(el.getAttribute('data-file-id'));
          const hit = !term || (f && f.name.toLowerCase().indexOf(term) >= 0);
          el.style.display = hit ? '' : 'none';
          if (hit) shown++;
        });
        root.querySelectorAll('.folder-row').forEach(function (el) {
          const nm = el.querySelector('.n').textContent.toLowerCase();
          el.style.display = (!term || nm.indexOf(term) >= 0) ? '' : 'none';
        });
        const cnt = root.querySelector('.toolbar span');
        if (cnt) cnt.textContent = term ? shown + '개 검색 결과' : shown + '개 문서';
      });
    }

    const trashAll = root.querySelector('#trash-all');
    if (trashAll) trashAll.addEventListener('click', function () {
      App.Actions.purge(App.folderFiles(null, { trash: true }));
    });
  };

  /* =========================================================
     FILE DETAIL
     ========================================================= */
  S.file = async function (root, q, id) {
    const st = App.state;
    const file = App.fileById(id);
    if (!file) {
      root.innerHTML = App.shell('docs', topbar('문서', { back: '#/docs' }) +
        '<div class="page">' + emptyBlock('file', '문서를 찾을 수 없습니다', '삭제되었거나 주소가 잘못되었습니다.', '<a class="btn btn-soft btn-sm" href="#/docs">문서함으로</a>') + '</div>');
      return;
    }
    const folder = App.folderById(file.folder_id);
    const perms = App.perms(st.profile);
    const fav = st.favorites.indexOf(file.id) >= 0;

    let preview = '';
    if (App.Api.mode === 'demo') {
      if (App.isPdf(file.name, file.mime_type)) preview = mockDoc(file);
      else if (App.isImage(file.name, file.mime_type)) {
        preview = '<div style="width:100%;height:100%;min-height:340px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;background:linear-gradient(160deg,#dbeafe,#eff6ff 60%,#e0f2fe);color:#3b6bb5">' +
          App.logoSvg('') + '<div style="font-size:12px;font-weight:600;opacity:.75">샘플 이미지 · ' + esc(file.name) + '</div></div>';
      } else preview = previewFallback(file);
    } else {
      try {
        const url = await App.Api.fileUrl(file, false);
        if (!url) preview = previewFallback(file);
        else if (App.isImage(file.name, file.mime_type)) preview = '<img src="' + esc(url) + '" alt="' + esc(file.name) + '">';
        else if (App.isPdf(file.name, file.mime_type)) preview = '<iframe src="' + esc(url) + '#toolbar=0" title="PDF 미리보기"></iframe>';
        else preview = previewFallback(file);
      } catch (e) { preview = previewFallback(file); }
    }

    const metaRows = [
      ['파일 형식', (App.rule(file.name, file.mime_type).label) + (file.mime_type ? ' (' + file.mime_type + ')' : '')],
      ['파일 크기', App.fmtSize(file.size_bytes)],
      ['폴더', folder ? folder.name : '-'],
      ['올린 사람', (file.uploader && file.uploader.name) || '-'],
      ['등록일', App.fmtDateTime(file.created_at)],
      ['수정일', App.fmtDateTime(file.updated_at || file.created_at)]
    ].map(function (r) {
      return '<div class="row"><span class="k">' + r[0] + '</span><span class="v">' + esc(r[1]) + '</span></div>';
    }).join('');

    const mine = file.uploaded_by === st.profile.id;
    const manageThis = perms.staff || mine;
    const secondary = [];
    if (perms.canUpload) secondary.push('<button class="menu-item" data-act="share"><span class="m-ic">' + App.icon('share') + '</span><span class="m-t">공유 링크 만들기</span><span class="chev">' + App.icon('chevron-right') + '</span></button>');
    secondary.push('<button class="menu-item" data-act="fav"><span class="m-ic">' + App.icon('star') + '</span><span class="m-t">' + (fav ? '즐겨찾기 해제' : '즐겨찾기에 추가') + '</span><span class="chev">' + App.icon('chevron-right') + '</span></button>');
    if (manageThis) {
      secondary.push('<button class="menu-item" data-act="important"><span class="m-ic">' + App.icon('pin') + '</span><span class="m-t">' + (file.is_important ? '중요 문서 해제' : '중요 문서로 등록') + '</span><span class="chev">' + App.icon('chevron-right') + '</span></button>');
      secondary.push('<button class="menu-item" data-act="rename"><span class="m-ic">' + App.icon('edit') + '</span><span class="m-t">이름 변경</span><span class="chev">' + App.icon('chevron-right') + '</span></button>');
      if (perms.staff) secondary.push('<button class="menu-item" data-act="move"><span class="m-ic">' + App.icon('move') + '</span><span class="m-t">다른 폴더로 이동</span><span class="chev">' + App.icon('chevron-right') + '</span></button>');
      secondary.push('<button class="menu-item" data-act="copy"><span class="m-ic">' + App.icon('copy') + '</span><span class="m-t">복사하기</span><span class="chev">' + App.icon('chevron-right') + '</span></button>');
      secondary.push('<button class="menu-item danger" data-act="trash"><span class="m-ic" style="background:#fdecec;color:#ef4444">' + App.icon('trash') + '</span><span class="m-t">휴지통으로 이동</span><span class="chev">' + App.icon('chevron-right') + '</span></button>');
    }

    root.innerHTML = App.shell('docs',
      topbar('문서 보기', {
        back: folder ? '#/docs?folder=' + folder.id : '#/docs',
        right: '<button class="icon-btn" id="file-more" aria-label="더보기">' + App.icon('more') + '</button>'
      }) +
      '<div class="detail-wrap">' + demoBanner() +
        '<div class="detail-grid"><div>' +
          '<div class="preview-frame">' + preview + '</div>' +
        '</div><div>' +
          '<div class="detail-card">' +
            '<div class="detail-title">' + App.fileIcon(file.name, file.mime_type, true) +
              '<div style="flex:1;min-width:0"><h3>' + esc(file.name) + '</h3>' +
              '<div class="sub">' + App.fmtSize(file.size_bytes) + ' · ' + App.fmtDate(file.created_at) + '</div></div>' +
            '</div>' +
            '<div class="detail-actions">' +
              '<button class="btn btn-soft" id="dl-btn">' + App.icon('download', 'ic-sm') + ' 다운로드</button>' +
              '<button class="btn btn-primary" id="share-btn">' + App.icon('share', 'ic-sm') + ' 공유</button>' +
            '</div>' +
            '<div class="meta-table">' + metaRows + '</div>' +
          '</div>' +
          '<div class="menu-card">' + secondary.join('') + '</div>' +
        '</div></div>' +
      '</div>');

    root.querySelector('#dl-btn').addEventListener('click', function () { App.Actions.download(file); });
    const fbDl = root.querySelector('#fb-dl');
    if (fbDl) fbDl.addEventListener('click', function () { App.Actions.download(file); });
    root.querySelector('#share-btn').addEventListener('click', function () {
      if (perms.canUpload) App.Actions.shareSheet(file);
      else App.toast('공유 링크는 임원 이상만 만들 수 있습니다.', 'err');
    });
    root.querySelector('#file-more').addEventListener('click', function () { App.Actions.fileMenu(file); });
    root.addEventListener('click', function (e) {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.getAttribute('data-act');
      if (act === 'share') App.Actions.shareSheet(file);
      if (act === 'fav') App.Actions.toggleFavorite(file);
      if (act === 'important') App.Actions.toggleImportant(file);
      if (act === 'rename') App.Actions.rename(file);
      if (act === 'move') App.Actions.moveSheet([file], 'move');
      if (act === 'copy') App.Actions.moveSheet([file], 'copy');
      if (act === 'trash') App.Actions.trash([file]);
    });
  };

  function previewFallback(file) {
    return '<div class="preview-fallback">' + App.fileIcon(file.name, file.mime_type, true) +
      '<h4>미리보기를 지원하지 않는 형식입니다</h4>' +
      '<p>' + esc(App.rule(file.name, file.mime_type).label) + ' 파일은 다운로드해서 확인해 주세요.<br>PDF와 이미지는 앱에서 바로 볼 수 있습니다.</p>' +
      '<button class="btn btn-soft btn-sm" id="fb-dl" style="margin-top:14px">' + App.icon('download', 'ic-sm') + ' 다운로드</button></div>';
  }

  function mockDoc(file) {
    return '<div class="mock-doc">' +
      '<h3>' + esc(file.name.replace(/\.pdf$/i, '')) + '</h3>' +
      '<div class="rule"></div>' +
      '<div style="font-size:11.5px;line-height:1.9;color:#2b3a55">' +
        '<b style="font-size:12px">1. 주요 안건</b>' +
        '<ol style="margin-top:4px">' +
          '<li>10월 안건 결과 보고</li>' +
          '<li>11월 안건 수렴</li>' +
          '<li>27년 임원 후보 모집 안내</li>' +
        '</ol>' +
        '<div style="margin-top:14px;padding-top:10px;border-top:1px solid #e7eefb;color:#8b9ab3;font-size:10.5px">샘플 미리보기 · 실제 문서는 Supabase 연결 후 표시됩니다</div>' +
      '</div>' +
      '<div class="watermark">' + App.logoSvg() + '</div>' +
    '</div>';
  }

  /* =========================================================
     NOTIFICATIONS
     ========================================================= */
  S.notifications = async function (root) {
    const st = App.state;
    const items = (st.notifications || []).slice().sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    const unread = items.filter(function (n) { return !n.read_at; }).length;

    const iconFor = function (n) {
      if (n.type === 'file') return { cls: 'file', ic: 'file' };
      if (n.type === 'share') return { cls: 'share', ic: 'share' };
      if (n.type === 'important') return { cls: 'important', ic: 'pin' };
      if (n.type === 'vote') return { cls: '', ic: 'check-square' };
      if (n.type === 'announcement') return { cls: '', ic: 'megaphone' };
      return { cls: '', ic: 'bell' };
    };

    let html = '';
    let lastDay = '';
    items.forEach(function (n) {
      const day = App.dayLabel(n.created_at);
      if (day !== lastDay) { html += '<div class="notif-day">' + day + '</div>'; lastDay = day; }
      const ic = iconFor(n);
      html += '<button class="notif ' + (n.read_at ? '' : 'unread') + '" data-notif="' + n.id + '">' +
        '<span class="n-ic ' + ic.cls + '">' + App.icon(ic.ic) + '</span>' +
        '<span class="n-body"><span class="t">' + esc(n.title) + '</span>' +
        '<span class="b">' + esc(n.body || '') + '</span>' +
        '<span class="d">' + App.timeAgo(n.created_at) + '</span></span>' +
        (n.read_at ? '' : '<span class="unread-dot"></span>') +
        '</button>';
    });

    root.innerHTML = App.shell('notifications',
      topbar('알림', {
        right: '<button class="icon-btn" id="read-all" aria-label="모두 읽음" title="모두 읽음">' + App.icon('check') + '</button>'
      }) +
      '<div class="page">' +
        (unread ? '<div style="padding:12px 4px 0;font-size:12.5px;color:#6b7c99">읽지 않은 알림 <b style="color:#1f66e0">' + unread + '</b>개</div>' : '') +
        (items.length ? '<div class="notif-list">' + html + '</div>'
          : emptyBlock('bell', '알림이 없습니다', '새 공지, 문서 업로드, 회의록 등록 소식이 이곳에 도착합니다.')) +
      '</div>');

    root.addEventListener('click', function (e) {
      const b = e.target.closest('[data-notif]');
      if (!b) return;
      const n = App.state.notifications.find(function (x) { return x.id === b.getAttribute('data-notif'); });
      if (n) App.Actions.openNotification(n);
    });
    root.querySelector('#read-all').addEventListener('click', async function () {
      try {
        await App.Api.markAllRead();
        await App.reload();
        App.toast('모든 알림을 읽음으로 표시했습니다.');
        App.render();
      } catch (err) { App.toast('실패: ' + err.message, 'err'); }
    });
  };

  /* =========================================================
     PROFILE
     ========================================================= */
  S.profile = async function (root) {
    const st = App.state;
    const p = st.profile;
    const perms = App.perms(p);
    const mine = st.files.filter(function (f) { return !f.is_deleted && f.uploaded_by === p.id; }).length;

    const guide = {
      admin: '모든 권한을 가집니다. 구성원 역할 변경, 문서·폴더 관리, 휴지통 영구 삭제까지 할 수 있습니다.',
      president: '회의록·공지·안건을 등록하고 문서를 관리합니다. 휴지통 영구 삭제가 가능합니다.',
      vice_president: '회장과 함께 공지·안건·문서를 등록하고 폴더를 관리합니다.',
      secretary: '회의록과 공지를 등록하고 문서를 정리합니다. 폴더를 만들 수 있습니다.',
      treasurer: '문서를 업로드하고 자료를 확인할 수 있습니다. 공지·폴더 관리는 임원만 가능합니다.',
      member: '문서를 열람·다운로드하고 안건에 투표할 수 있습니다. 업로드는 임원에게 요청해 주세요.'
    };
    // 로그인 없이 들어온 방문자 안내
    const guestGuide = '로그인 없이 이용하는 방문자입니다. 문서 열람·다운로드·업로드, 폴더 만들기, 공지·안건·공유 링크까지 모두 쓸 수 있습니다. 영구 삭제와 사용자 관리는 로그인한 관리자만 할 수 있습니다.';
    const isGuest = !!p.is_guest;

    const menuItem = function (href, icon, title, sub, cls) {
      return '<a class="menu-item ' + (cls || '') + '" href="' + href + '">' +
        '<span class="m-ic">' + App.icon(icon) + '</span><span class="m-t">' + title + '</span>' +
        (sub ? '<span class="m-s">' + sub + '</span>' : '') +
        '<span class="chev">' + App.icon('chevron-right') + '</span></a>';
    };

    root.innerHTML = App.shell('profile',
      '<div class="profile-hero"><div class="who">' +
        '<div class="avatar">' + esc(App.initials(p.name)) + '</div>' +
        '<div style="flex:1;min-width:0"><h2>' + esc(p.name || '이름 없음') + '</h2>' +
          '<div class="mail">' + esc(p.email || (isGuest ? '로그인 없이 이용 중' : '')) + '</div>' +
          '<span class="role-pill">' + App.icon('shield', 'ic-sm') + ' ' + App.roleName(p) + '</span>' +
        '</div>' +
        '<button class="icon-btn" id="edit-name" aria-label="이름 변경" style="color:#fff;background:rgba(255,255,255,.16)">' + App.icon('edit') + '</button>' +
      '</div></div>' +
      '<div class="profile-body">' +
        '<div class="profile-stats">' +
          '<div class="st"><b>' + mine + '</b><span>내가 올린 문서</span></div>' +
          '<div class="st"><b>' + st.favorites.length + '</b><span>즐겨찾기</span></div>' +
          '<div class="st"><b>' + App.unreadCount() + '</b><span>새 알림</span></div>' +
        '</div>' +
        demoBanner() +
        '<div class="menu-card">' +
          menuItem('#/docs?view=favorites', 'star', '즐겨찾기', st.favorites.length + '개') +
          menuItem('#/docs?view=recent', 'clock', '최근 문서', '') +
          (perms.staff ? menuItem('#/docs?view=trash', 'trash', '휴지통', '') : '') +
          menuItem('#/docs?view=shares', 'link', '공유 링크 관리', '') +
          (perms.canManageUsers ? menuItem('#/admin/users', 'users', '사용자 관리', '역할·권한 변경') : '') +
        '</div>' +
        '<div class="menu-card">' +
          menuItem('#/settings', 'settings', '연결 설정', App.Api.mode === 'demo' ? '연결 필요' : '연결됨') +
          menuItem('#/announcements', 'megaphone', '공지사항', '') +
          menuItem('#/agendas', 'check-square', '안건 투표', '') +
        '</div>' +
        '<div class="role-guide"><b>' + App.roleName(p) + ' 권한</b><br>' + (isGuest ? guestGuide : guide[p.role]) + '</div>' +
        '<div class="menu-card"><button class="menu-item ' + (isGuest ? '' : 'danger') + '" id="logout">' +
          '<span class="m-ic"' + (isGuest ? '' : ' style="background:#fdecec;color:#ef4444"') + '>' + App.icon(isGuest ? 'user' : 'logout') + '</span>' +
          '<span class="m-t">' + (isGuest ? '관리자 계정으로 로그인' : '로그아웃') + '</span>' +
          (isGuest ? '<span class="m-s">로그인 화면으로</span>' : '') + '</button></div>' +
        '<p style="text-align:center;font-size:11px;color:#8b9ab3;margin-top:18px">' + esc(App.Api.cfg.APP_NAME) + ' · ' + esc(App.Api.cfg.COUNCIL_NAME) + '<br>v1.0 · Supabase ' + (App.Api.mode === 'demo' ? '미연결' : '연결됨') + '</p>' +
      '</div>');

    root.querySelector('#edit-name').addEventListener('click', async function () {
      const name = await App.prompt({ title: '이름 변경', value: p.name, confirmText: '저장' });
      if (!name || name === p.name) return;
      try {
        await App.Api.updateName(name);
        App.state.profile.name = name;
        App.toast('이름을 변경했습니다.' + (App.Api.mode === 'demo' ? ' (미리보기)' : ''), 'ok');
        App.render();
      } catch (e) { App.toast('실패: ' + e.message, 'err'); }
    });
    root.querySelector('#logout').addEventListener('click', async function () {
      const isGuestNow = !!App.state.profile.is_guest;
      const ok = await App.confirm({
        title: isGuestNow ? '로그인 화면으로' : '로그아웃',
        message: isGuestNow
          ? '관리자 계정으로 로그인할 수 있는 화면으로 이동합니다. 로그인하지 않아도 다시 게스트로 들어올 수 있습니다.'
          : '이 기기에서 로그아웃할까요?',
        confirmText: isGuestNow ? '이동' : '로그아웃'
      });
      if (!ok) return;
      try {
        // 스스로 나간 경우에는 게스트로 자동 재접속하지 않고 로그인 화면을 보여 준다.
        await App.Api.signOut({ guestOff: true });
        App.state.profile = null; App.state.me = null;
        if (App.state.unsub) { App.state.unsub(); App.state.unsub = null; }
        App.go('#/login');
        App.render();
      } catch (e) { App.toast('실패: ' + e.message, 'err'); }
    });
  };

  /* =========================================================
     ANNOUNCEMENTS
     ========================================================= */
  S.announcements = async function (root) {
    const st = App.state;
    const perms = App.perms(st.profile);
    const list = (st.announcements || []).slice().sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });

    const rows = list.map(function (a) {
      return '<button class="notice-row ' + (a.is_important ? 'important' : '') + '" data-ann="' + a.id + '" style="padding:15px 14px;background:#fff;border-radius:15px;box-shadow:0 2px 8px rgba(23,65,138,.06);margin-bottom:8px;width:100%">' +
        '<span style="flex:none;width:34px;height:34px;border-radius:10px;background:' + (a.is_important ? '#fff2e8' : '#eef5ff') + ';color:' + (a.is_important ? '#ea6a24' : '#2f7cf6') + ';display:flex;align-items:center;justify-content:center">' + App.icon(a.is_important ? 'pin' : 'megaphone') + '</span>' +
        '<span style="flex:1;min-width:0;text-align:left">' +
          '<span style="display:block;font-size:14px;font-weight:700;letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(a.title) + '</span>' +
          '<span style="display:block;font-size:11.5px;color:#8b9ab3;margin-top:4px">' + esc((a.author && a.author.name) || '자치회') + ' · ' + App.fmtDate(a.created_at) + '</span>' +
        '</span>' +
        '<span style="color:#8b9ab3">' + App.icon('chevron-right') + '</span></button>';
    }).join('');

    root.innerHTML = App.shell('announcements',
      topbar('공지사항', {
        back: '#/home',
        right: perms.canWriteNotice ? '<button class="icon-btn" id="an-new" aria-label="공지 작성">' + App.icon('plus') + '</button>' : ''
      }) +
      '<div class="page">' + demoBanner() +
        (list.length ? '<div style="padding-top:12px">' + rows + '</div>'
          : emptyBlock('megaphone', '등록된 공지가 없습니다', '임원이 공지를 올리면 이곳에 표시됩니다.',
            perms.canWriteNotice ? '<button class="btn btn-primary btn-sm" id="an-new2">공지 작성</button>' : '')) +
      '</div>');

    const open = function (id) {
      const a = App.state.announcements.find(function (x) { return x.id === id; });
      if (a) App.Actions.showAnnouncement(a);
    };
    root.addEventListener('click', function (e) {
      const b = e.target.closest('[data-ann]');
      if (b) open(b.getAttribute('data-ann'));
    });
    ['an-new', 'an-new2'].forEach(function (id) {
      const b = root.querySelector('#' + id);
      if (b) b.addEventListener('click', function () { App.Actions.announcementSheet(); });
    });
  };

  /* =========================================================
     AGENDAS
     ========================================================= */
  S.agendas = async function (root) {
    const st = App.state;
    const perms = App.perms(st.profile);
    const list = (st.agendas || []).slice().sort(function (a, b) {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return new Date(b.created_at) - new Date(a.created_at);
    });

    const cards = list.map(function (a) {
      const t = tally(a);
      const mine = a.my_vote;
      const closed = a.status !== 'open';
      const totalVotes = (a.votes || []).length;
      return '<div class="agenda-card">' +
        '<div style="display:flex;align-items:flex-start;gap:8px">' +
          '<h4 style="flex:1">' + esc(a.title) + '</h4>' +
          (closed ? '<span class="folder-count">마감</span>' : '<span class="folder-count" style="background:#eef5ff;color:#1f66e0">진행 중</span>') +
        '</div>' +
        '<div class="desc">' + esc(a.description || '') + '</div>' +
        (a.deadline ? '<div class="deadline">' + App.icon('clock') + ' ' + App.fmtDate(a.deadline) + '까지 · ' + totalVotes + '명 참여</div>' : '') +
        '<div class="tally">' + tallyRow('찬성', t.agree, t.total, 'agree') + tallyRow('반대', t.disagree, t.total, 'disagree') + tallyRow('기권', t.abstain, t.total, 'abstain') + '</div>' +
        (closed
          ? '<div class="vote-state">' + App.icon('check', 'ic-sm') + ' 투표가 마감되었습니다' + (mine ? ' · 내 선택: ' + ({ agree: '찬성', disagree: '반대', abstain: '기권' })[mine] : '') + '</div>'
          : '<div class="vote-row">' +
              '<button class="vote-btn ' + (mine === 'agree' ? 'mine' : '') + '" data-av="agree" data-id="' + a.id + '">찬성</button>' +
              '<button class="vote-btn ' + (mine === 'disagree' ? 'mine' : '') + '" data-av="disagree" data-id="' + a.id + '">반대</button>' +
              '<button class="vote-btn ' + (mine === 'abstain' ? 'mine' : '') + '" data-av="abstain" data-id="' + a.id + '">기권</button>' +
            '</div>') +
        (perms.staff && !closed ? '<div style="margin-top:10px;text-align:right"><button class="btn btn-xs btn-ghost" data-close="' + a.id + '">투표 마감</button></div>' : '') +
        '</div>';
    }).join('');

    root.innerHTML = App.shell('agendas',
      topbar('안건 투표', {
        back: '#/home',
        right: perms.canCreateAgenda ? '<button class="icon-btn" id="ag-new" aria-label="안건 작성">' + App.icon('plus') + '</button>' : ''
      }) +
      '<div class="page">' + demoBanner() +
        (list.length ? cards : emptyBlock('check-square', '안건이 없습니다', '임원이 안건을 올리면 투표할 수 있습니다.',
          perms.canCreateAgenda ? '<button class="btn btn-primary btn-sm" id="ag-new2">안건 올리기</button>' : '')) +
      '</div>');

    root.addEventListener('click', function (e) {
      const v = e.target.closest('[data-av]');
      if (v) {
        const ag = App.state.agendas.find(function (x) { return x.id === v.getAttribute('data-id'); });
        if (ag) App.Actions.vote(ag, v.getAttribute('data-av'));
        return;
      }
      const c = e.target.closest('[data-close]');
      if (c) {
        App.confirm({ title: '투표 마감', message: '마감하면 더 이상 투표할 수 없습니다.', confirmText: '마감' }).then(async function (ok) {
          if (!ok) return;
          try {
            await App.Api.closeAgenda(c.getAttribute('data-close'));
            App.toast('투표를 마감했습니다.', 'ok');
            await App.reload(); App.render();
          } catch (err) { App.toast('실패: ' + err.message, 'err'); }
        });
      }
    });
    ['ag-new', 'ag-new2'].forEach(function (id) {
      const b = root.querySelector('#' + id);
      if (b) b.addEventListener('click', function () { App.Actions.agendaSheet(); });
    });
  };

  /* =========================================================
     ADMIN USERS
     ========================================================= */
  S.users = async function (root) {
    const perms = App.perms(App.state.profile);
    if (!perms.canManageUsers) {
      root.innerHTML = App.shell('profile', topbar('사용자 관리', { back: '#/profile' }) +
        '<div class="page">' + emptyBlock('lock', '접근 권한이 없습니다', '사용자 관리는 관리자만 볼 수 있습니다.') + '</div>');
      return;
    }
    let users = [];
    try { users = await App.Api.listProfiles(); } catch (e) { users = []; }
    const roles = ['admin', 'president', 'vice_president', 'secretary', 'treasurer', 'member'];

    const rows = users.map(function (u) {
      const self = u.id === App.state.profile.id;
      return '<div class="user-row">' +
        '<div class="avatar single ' + App.roleTone(u.role) + '" style="width:38px;height:38px;font-size:15px">' + esc(App.initials(u.name)) + '</div>' +
        '<div class="u-body"><div class="n">' + esc(u.name) + (self ? ' <span style="font-size:11px;color:#8b9ab3">(나)</span>' : '') + '</div>' +
        '<div class="e">' + esc(u.email || '') + '</div></div>' +
        '<select data-user="' + u.id + '"' + (self ? ' disabled title="내 역할은 변경할 수 없습니다"' : '') + '>' +
          roles.map(function (r) { return '<option value="' + r + '"' + (u.role === r ? ' selected' : '') + '>' + App.roleLabel(r) + '</option>'; }).join('') +
        '</select></div>';
    }).join('');

    root.innerHTML = App.shell('users',
      topbar('사용자 관리', { back: '#/profile' }) +
      '<div class="page">' + demoBanner() +
        '<div class="banner" style="background:#f3f7ff;border-color:#cddffd;color:#2b4a7a">' + App.icon('info') +
          '<div>역할을 바꾸면 권한이 즉시 적용됩니다. 관리자는 모든 권한, 회장·부회장·서기·회계는 문서 관리 권한을 가집니다.</div></div>' +
        '<div class="card" style="margin-top:12px">' + (rows || emptyBlock('users', '구성원이 없습니다', '')) + '</div>' +
        '<div class="role-guide" style="margin-top:14px"><b>역할별 권한</b><br>' +
          '관리자 · 모든 기능 + 사용자 역할 변경 + 영구 삭제<br>' +
          '회장 · 공지/안건/문서/폴더 관리 + 영구 삭제<br>' +
          '부회장 · 공지/안건/문서/폴더 관리<br>' +
          '서기 · 공지/안건/문서/폴더 관리<br>' +
          '회계 · 문서 업로드와 편집<br>' +
          '일반 회원 · 열람·다운로드·투표' +
        '</div>' +
      '</div>');

    root.addEventListener('change', async function (e) {
      const sel = e.target.closest('[data-user]');
      if (!sel) return;
      const uid = sel.getAttribute('data-user');
      const role = sel.value;
      const u = users.find(function (x) { return x.id === uid; });
      const ok = await App.confirm({
        title: '역할 변경',
        message: '<b>' + esc(u.name) + '</b> 님의 역할을 <b>' + App.roleLabel(role) + '</b>(으)로 바꿀까요?',
        confirmText: '변경'
      });
      if (!ok) { App.render(); return; }
      try {
        await App.Api.updateRole(uid, role);
        App.toast('역할을 변경했습니다.' + (App.Api.mode === 'demo' ? ' (미리보기)' : ''), 'ok');
        await App.reload(); App.render();
      } catch (err) { App.toast('실패: ' + err.message, 'err'); App.render(); }
    });
  };

  /* =========================================================
     SETTINGS
     ========================================================= */
  S.settings = async function (root) {
    const cfg = App.Api.cfg;
    const mode = App.Api.mode;
    root.innerHTML = App.shell('settings',
      topbar('연결 설정', { back: '#/profile' }) +
      '<div class="page">' +
        '<div class="card card-pad" style="margin-top:12px">' +
          '<div style="display:flex;align-items:center;gap:10px">' +
            '<span class="m-ic" style="width:38px;height:38px;border-radius:11px;background:' + (mode === 'demo' ? '#fff2e8' : '#e8f8ef') + ';color:' + (mode === 'demo' ? '#ea6a24' : '#16a34a') + ';display:flex;align-items:center;justify-content:center">' + App.icon(mode === 'demo' ? 'alert' : 'cloud') + '</span>' +
            '<div style="flex:1"><div style="font-size:14.5px;font-weight:700">' + (mode === 'demo' ? '미리보기 모드' : 'Supabase 연결됨') + '</div>' +
            '<div style="font-size:12px;color:#8b9ab3;margin-top:2px">' + (mode === 'demo' ? '아직 실제 클라우드에 연결되지 않았습니다.' : esc(cfg.SUPABASE_URL)) + '</div></div>' +
            '<button class="btn btn-xs btn-soft" id="health">연결 확인</button>' +
          '</div>' +
          '<div id="health-out" style="margin-top:10px"></div>' +
        '</div>' +

        '<div class="section-head"><h3>' + App.icon('key') + ' Supabase 연결</h3></div>' +
        '<div class="card card-pad">' +
          '<p style="font-size:12px;color:#6b7c99;line-height:1.7">Supabase 프로젝트를 만든 뒤 <b>Settings → API</b>에서 Project URL과 anon public key를 복사해 넣어 주세요. 아래 SQL을 먼저 실행해야 표와 권한이 만들어집니다.</p>' +
          '<div class="field" style="margin-top:12px"><label>Project URL</label><div class="control"><input id="cf-url" placeholder="https://xxxxx.supabase.co" value="' + esc(cfg.SUPABASE_URL || '') + '"></div></div>' +
          '<div class="field"><label>anon public key</label><div class="control"><input id="cf-key" placeholder="eyJhbGciOi..." value="' + esc(cfg.SUPABASE_ANON_KEY || '') + '"></div></div>' +
          '<button class="btn btn-primary btn-block" id="cf-save">저장하고 새로고침</button>' +
          (mode === 'supabase' ? '<button class="btn btn-ghost btn-block" id="cf-clear" style="margin-top:8px">저장된 연결 설정 지우기</button>' : '') +
        '</div>' +

        '<div class="section-head"><h3>' + App.icon('shield') + ' 준비 순서</h3></div>' +
        '<div class="card card-pad" style="font-size:12.5px;line-height:1.85;color:#26334d">' +
          '<b>1.</b> supabase.com에서 새 프로젝트 만들기<br>' +
          '<b>2.</b> SQL Editor에서 <code>supabase/schema.sql</code> 전체 실행<br>' +
          '<b>3.</b> Authentication → Providers에서 Email 로그인 켜기<br>' +
          '<b>4.</b> 위에 Project URL과 anon key를 넣고 저장<br>' +
          '<b>5.</b> 처음 가입한 계정이 자동으로 <b>관리자</b>가 됩니다.<br>' +
          '<b>6.</b> 내 정보 → 사용자 관리에서 구성원 역할 지정' +
        '</div>' +

        '<div class="section-head"><h3>' + App.icon('file') + ' config.js로 설정하기</h3></div>' +
        '<div class="card card-pad"><p style="font-size:12px;color:#6b7c99;line-height:1.7">파일을 직접 고치는 방법도 있습니다. <code>config.js</code>의 두 값을 채우면 위 입력값 없이도 연결됩니다.</p>' +
          '<pre style="margin-top:10px;background:#f6f9ff;border:1px solid #e6eefb;border-radius:10px;padding:12px;font-size:11px;line-height:1.7;overflow:auto;color:#26334d">window.CLOUD_CONFIG = {\n  SUPABASE_URL: "https://xxxxx.supabase.co",\n  SUPABASE_ANON_KEY: "eyJhbGciOi..."\n};</pre>' +
        '</div>' +

        '<div class="section-head"><h3>' + App.icon('info') + ' 앱 정보</h3></div>' +
        '<div class="card card-pad" style="font-size:12.5px;color:#6b7c99;line-height:1.8">' +
          esc(cfg.APP_NAME) + ' · ' + esc(cfg.COUNCIL_NAME) + '<br>' +
          '저장 공간: <b>' + esc(cfg.FILE_BUCKET) + '</b> · 공유 링크: <b>' + esc(cfg.SHARE_BUCKET) + '</b><br>' +
          '파일당 최대 ' + cfg.MAX_FILE_MB + 'MB' +
        '</div>' +

        (mode === 'demo' ? '<div class="banner" style="margin-top:14px">' + App.icon('info') + '<div>지금은 샘플 데이터로 동작합니다. 연결 후에는 이 화면의 문서·폴더가 실제 Supabase 저장소에 보관됩니다.</div></div>' : '') +
      '</div>');

    root.querySelector('#cf-save').addEventListener('click', function () {
      const url = root.querySelector('#cf-url').value.trim().replace(/\/+$/, '');
      const key = root.querySelector('#cf-key').value.trim();
      if (!/^https:\/\/.+\.supabase\.(co|in)$/.test(url)) { App.toast('Project URL 형식을 확인해 주세요. 예: https://abcd.supabase.co', 'err'); return; }
      if (key.length < 20) { App.toast('anon public key를 확인해 주세요.', 'err'); return; }
      App.Api.saveConfig(url, key);
      location.reload();
    });
    const clear = root.querySelector('#cf-clear');
    if (clear) clear.addEventListener('click', async function () {
      const ok = await App.confirm({ title: '연결 설정 지우기', message: '저장된 Supabase 주소와 키를 지우고 미리보기 모드로 돌아갑니다.', confirmText: '지우기', danger: true });
      if (!ok) return;
      App.Api.clearConfig();
      location.reload();
    });
    root.querySelector('#health').addEventListener('click', async function () {
      this.disabled = true;
      const out = root.querySelector('#health-out');
      out.innerHTML = '<div style="font-size:12px;color:#8b9ab3">확인 중…</div>';
      try {
        const r = await App.Api.health();
        out.innerHTML = r.ok
          ? '<div class="banner" style="margin:0;background:#eefaf2;border-color:#c9efd8;color:#166534">' + App.icon('check') + '<div>연결 정상 · 폴더 ' + (r.folders || 0) + '개를 확인했습니다.</div></div>'
          : '<div class="banner" style="margin:0">' + App.icon('alert') + '<div>' + (r.mode === 'demo' ? '아직 Supabase가 연결되지 않았습니다.' : '연결에 문제가 있습니다: ' + esc(r.message || '')) + '</div></div>';
      } catch (e) {
        out.innerHTML = '<div class="banner" style="margin:0">' + App.icon('alert') + '<div>확인 실패: ' + esc(e.message) + '</div></div>';
      }
      this.disabled = false;
    });
  };
})(window);
