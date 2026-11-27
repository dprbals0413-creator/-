/* actions.js — 업로드·이름변경·이동·공유·삭제 등 실제 동작 */
(function (global) {
  'use strict';
  const App = global.App = global.App || {};
  const A = App.Actions = {};

  const demoNote = function () {
    return App.Api.mode === 'demo' ? ' (미리보기 모드 · 새로고침하면 초기화됩니다)' : '';
  };
  const after = async function () {
    await App.reload();
    App.render();
  };

  A.folderOptions = function (selected, allowRoot) {
    const out = [];
    if (allowRoot) out.push('<option value="">' + App.esc(allowRoot) + '</option>');
    const walk = function (parentId, depth) {
      App.childFolders(parentId).forEach(function (f) {
        out.push('<option value="' + f.id + '"' + (selected === f.id ? ' selected' : '') + '>' +
          '&nbsp;'.repeat(depth * 3) + App.esc(f.name) + '</option>');
        walk(f.id, depth + 1);
      });
    };
    walk(null, 0);
    return out.join('');
  };

  A.needPerm = function (kind) {
    const p = App.perms(App.state.profile);
    if (kind === 'upload' && !p.canUpload) { App.toast('업로드 권한이 없습니다. 관리자에게 문의해 주세요.', 'err'); return false; }
    if (kind === 'manage' && !p.staff) { App.toast('이 작업은 임원 이상만 할 수 있습니다.', 'err'); return false; }
    if (kind === 'admin' && !p.admin) { App.toast('관리자만 할 수 있는 작업입니다.', 'err'); return false; }
    return true;
  };

  /* ---------------------------------------------------------
     Upload
     --------------------------------------------------------- */
  A.uploadSheet = function (folderId) {
    if (!A.needPerm('upload')) return;
    const p = App.perms(App.state.profile);
    let picked = [];
    let target = folderId || '';

    const overlay = App.openSheet({
      title: '문서 업로드',
      body:
        '<div class="field"><label>올릴 폴더</label><div class="control"><select id="up-folder">' +
        A.folderOptions(target, '폴더를 선택하세요') + '</select></div></div>' +
        '<div class="upload-drop" id="up-drop">' + App.icon('upload') +
          '<b>파일을 선택하거나 여기로 끌어다 놓으세요</b>' +
          '<span>PDF · HWP · HWPX · DOCX · XLSX · PPTX · JPG · PNG 등 · 파일당 ' + App.Api.cfg.MAX_FILE_MB + 'MB까지</span>' +
        '</div>' +
        '<input type="file" id="up-input" multiple hidden accept=".pdf,.hwp,.hwpx,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.gif,.webp,.bmp,.zip,.txt,.csv,.md,.rtf,.odt">' +
        '<div class="upload-items" id="up-list"></div>' +
        '<div class="progress" id="up-prog" hidden><span></span></div>' +
        '<button class="btn btn-primary btn-block" id="up-go" style="margin-top:14px" disabled>업로드</button>' +
        '<p class="hint" style="margin-top:9px;font-size:11.5px;color:#8b9ab3;line-height:1.6">업로드한 문서는 자치회 구성원에게 알림이 가고, 문서함에 바로 표시됩니다.' +
        (App.Api.mode === 'demo' ? '<br><b>미리보기 모드</b>에서는 실제 서버에 저장되지 않습니다.' : '') + '</p>',
      onMount: function (root) {
        const input = root.querySelector('#up-input');
        const drop = root.querySelector('#up-drop');
        const list = root.querySelector('#up-list');
        const go = root.querySelector('#up-go');
        const prog = root.querySelector('#up-prog');
        const folderSel = root.querySelector('#up-folder');
        if (folderId) folderSel.value = folderId;

        function renderList() {
          list.innerHTML = picked.map(function (f, i) {
            return '<div class="upload-item">' + App.fileIcon(f.name, f.type) +
              '<span class="n">' + App.esc(f.name) + '</span>' +
              '<span class="sz">' + App.fmtSize(f.size) + '</span>' +
              '<button class="icon-btn" data-rm="' + i + '" style="width:26px;height:26px">' + App.icon('close', 'ic-sm') + '</button></div>';
          }).join('');
          go.disabled = !picked.length;
          go.textContent = picked.length ? picked.length + '개 파일 업로드' : '업로드';
        }
        function add(files) {
          Array.prototype.forEach.call(files, function (f) {
            if (!picked.some(function (x) { return x.name === f.name && x.size === f.size; })) picked.push(f);
          });
          renderList();
        }
        drop.addEventListener('click', function () { input.click(); });
        input.addEventListener('change', function () { add(input.files); input.value = ''; });
        drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.style.borderColor = '#2f7cf6'; });
        drop.addEventListener('dragleave', function () { drop.style.borderColor = ''; });
        drop.addEventListener('drop', function (e) {
          e.preventDefault(); drop.style.borderColor = '';
          if (e.dataTransfer && e.dataTransfer.files) add(e.dataTransfer.files);
        });
        list.addEventListener('click', function (e) {
          const b = e.target.closest('[data-rm]');
          if (b) { picked.splice(Number(b.getAttribute('data-rm')), 1); renderList(); }
        });

        go.addEventListener('click', async function () {
          const fid = folderSel.value;
          if (!fid) { App.toast('폴더를 선택해 주세요.', 'err'); return; }
          if (!picked.length) return;
          go.disabled = true; go.textContent = '업로드 중…';
          prog.hidden = false;
          const bar = prog.querySelector('span');
          try {
            const done = await App.Api.uploadFiles(picked, fid, function (i, total, f, state, msg) {
              bar.style.width = Math.round(((i + (state === 'done' ? 1 : 0.4)) / total) * 100) + '%';
              const rowEl = list.children[i];
              if (rowEl) {
                const st = rowEl.querySelector('.st') || document.createElement('span');
                st.className = 'st ' + (state === 'done' ? 'ok' : state === 'error' ? 'err' : '');
                st.textContent = state === 'done' ? '완료' : state === 'error' ? '실패' : '업로드 중';
                if (!st.parentNode) rowEl.appendChild(st);
                if (state === 'error' && msg) st.title = msg;
              }
            });
            App.closeSheet();
            if (done.length) {
              App.toast(done.length + '개 파일을 업로드했습니다.' + demoNote(), 'ok');
              await after();
              App.go('#/docs?folder=' + fid);
            } else {
              App.toast('업로드하지 못했습니다. 파일 권한과 형식을 확인해 주세요.', 'err');
              App.render();
            }
          } catch (e) {
            App.toast('업로드 실패: ' + e.message, 'err');
            go.disabled = false; go.textContent = '다시 시도';
          }
        });
      }
    });
    return overlay;
  };

  /* ---------------------------------------------------------
     Download / preview
     --------------------------------------------------------- */
  A.download = async function (file) {
    if (!file) return;
    if (App.Api.mode === 'demo') {
      App.confirm({
        title: '미리보기 모드입니다',
        message: '샘플 데이터에는 실제 파일이 들어 있지 않습니다.<br>Supabase를 연결하면 이 문서를 그대로 내려받을 수 있습니다.',
        confirmText: '연결 설정 열기', cancelText: '닫기'
      }).then(function (ok) { if (ok) { App.closeSheet(); App.go('#/settings'); } });
      return;
    }
    try {
      const url = await App.Api.fileUrl(file, true);
      const a = document.createElement('a');
      a.href = url; a.download = file.name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      App.toast('다운로드를 시작했습니다.', 'ok');
    } catch (e) { App.toast('다운로드 실패: ' + e.message, 'err'); }
  };

  /* ---------------------------------------------------------
     Rename / move / copy / trash
     --------------------------------------------------------- */
  A.rename = async function (file) {
    if (!A.needPerm('upload')) return;
    const name = await App.prompt({
      title: '이름 변경',
      value: file.name,
      message: '문서 이름을 새로 입력해 주세요.',
      confirmText: '변경'
    });
    if (!name || name === file.name) return;
    try {
      await App.Api.renameFile(file.id, name);
      App.toast('이름을 변경했습니다.' + demoNote(), 'ok');
      await after();
    } catch (e) { App.toast('변경 실패: ' + e.message, 'err'); }
  };

  A.moveSheet = function (files, mode) {
    if (!A.needPerm('upload')) return;
    const ids = files.map(function (f) { return f.id; });
    const isCopy = mode === 'copy';
    App.openSheet({
      title: (isCopy ? '복사' : '이동') + '할 폴더 선택',
      body: '<p style="font-size:12.5px;color:#6b7c99;margin-bottom:10px">' +
        (ids.length > 1 ? ids.length + '개 문서' : App.esc(files[0].name)) + '을(를) 옮길 폴더입니다.</p>' +
        '<div class="field"><div class="control"><select id="mv-folder">' + A.folderOptions('', null) + '</select></div></div>' +
        '<button class="btn btn-primary btn-block" id="mv-go" style="margin-top:12px">' + (isCopy ? '복사' : '이동') + '</button>',
      onMount: function (root) {
        root.querySelector('#mv-go').addEventListener('click', async function () {
          const fid = root.querySelector('#mv-folder').value;
          if (!fid) { App.toast('폴더를 선택해 주세요.', 'err'); return; }
          this.disabled = true;
          try {
            if (isCopy) await App.Api.copyFiles(ids, fid);
            else await App.Api.moveFiles(ids, fid);
            App.closeSheet();
            App.toast((isCopy ? '복사했습니다.' : '이동했습니다.') + demoNote(), 'ok');
            await after();
          } catch (e) { App.toast('실패: ' + e.message, 'err'); this.disabled = false; }
        });
      }
    });
  };

  A.trash = async function (files) {
    if (!A.needPerm('upload')) return;
    const ok = await App.confirm({
      title: '휴지통으로 이동',
      message: (files.length > 1 ? files.length + '개 문서를' : '이 문서를') + ' 휴지통으로 옮길까요?<br>휴지통에서 언제든 복구할 수 있습니다.',
      confirmText: '휴지통으로'
    });
    if (!ok) return;
    try {
      await App.Api.trashFiles(files.map(function (f) { return f.id; }));
      App.toast('휴지통으로 옮겼습니다.' + demoNote(), 'ok');
      await after();
    } catch (e) { App.toast('실패: ' + e.message, 'err'); }
  };

  A.restore = async function (files) {
    try {
      await App.Api.restoreFiles(files.map(function (f) { return f.id; }));
      App.toast('복구했습니다.' + demoNote(), 'ok');
      await after();
    } catch (e) { App.toast('복구 실패: ' + e.message, 'err'); }
  };

  A.purge = async function (files) {
    if (!App.perms(App.state.profile).canPurge) { App.toast('영구 삭제는 관리자·회장만 할 수 있습니다.', 'err'); return; }
    const ok = await App.confirm({
      title: '영구 삭제',
      message: '영구 삭제하면 되돌릴 수 없습니다.<br><b>' + (files.length > 1 ? files.length + '개 문서' : App.esc(files[0].name)) + '</b>를 삭제할까요?',
      confirmText: '영구 삭제', danger: true
    });
    if (!ok) return;
    try {
      await App.Api.purgeFiles(files.map(function (f) { return f.id; }));
      App.toast('영구 삭제했습니다.', 'ok');
      await after();
    } catch (e) { App.toast('실패: ' + e.message, 'err'); }
  };

  A.toggleFavorite = async function (file) {
    try {
      const now = await App.Api.toggleFavorite(file.id);
      App.toast(now ? '즐겨찾기에 추가했습니다.' : '즐겨찾기에서 뺐습니다.');
      await after();
    } catch (e) { App.toast('실패: ' + e.message, 'err'); }
  };

  A.toggleImportant = async function (file) {
    if (!A.needPerm('upload')) return;
    try {
      await App.Api.setImportant(file.id, !file.is_important);
      App.toast(file.is_important ? '중요 문서에서 해제했습니다.' : '중요 문서로 등록했습니다.' + demoNote());
      await after();
    } catch (e) { App.toast('실패: ' + e.message, 'err'); }
  };

  /* ---------------------------------------------------------
     File action menu
     --------------------------------------------------------- */
  A.fileMenu = function (file) {
    if (!file) return;
    const p = App.perms(App.state.profile);
    const mine = App.state.profile && file.uploaded_by === App.state.profile.id;
    const manageThis = p.staff || mine;
    const items = [];
    items.push({ label: '다운로드', icon: 'download', run: function () { A.download(file); } });
    if (p.canUpload) items.push({ label: '공유 링크 만들기', icon: 'share', run: function () { A.shareSheet(file); } });
    items.push({ label: file.is_important ? '중요 문서 해제' : '중요 문서로 등록', icon: 'pin', run: function () { A.toggleImportant(file); } });
    items.push({ label: App.state.favorites.indexOf(file.id) >= 0 ? '즐겨찾기 해제' : '즐겨찾기 추가', icon: 'star', run: function () { A.toggleFavorite(file); } });
    if (manageThis) {
      items.push({ label: '이름 변경', icon: 'edit', run: function () { A.rename(file); } });
      if (p.staff) items.push({ label: '다른 폴더로 이동', icon: 'move', run: function () { A.moveSheet([file], 'move'); } });
      items.push({ label: '복사', icon: 'copy', run: function () { A.moveSheet([file], 'copy'); } });
      items.push({ label: '휴지통으로', icon: 'trash', danger: true, run: function () { A.trash([file]); } });
    }
    App.openSheet({
      title: '<span style="font-size:14px;font-weight:600;color:#6b7c99">' + App.esc(file.name) + '</span>',
      body: '<div class="menu-card" style="margin:0;box-shadow:none">' + items.map(function (it, i) {
        return '<button class="menu-item ' + (it.danger ? 'danger' : '') + '" data-mi="' + i + '">' +
          '<span class="m-ic">' + App.icon(it.icon) + '</span><span class="m-t">' + it.label + '</span></button>';
      }).join('') + '</div>',
      onMount: function (root) {
        root.addEventListener('click', function (e) {
          const b = e.target.closest('[data-mi]');
          if (!b) return;
          App.closeSheet();
          const it = items[Number(b.getAttribute('data-mi'))];
          setTimeout(it.run, 60);
        });
      }
    });
  };

  /* ---------------------------------------------------------
     Share
     --------------------------------------------------------- */
  A.shareSheet = function (file) {
    if (!A.needPerm('upload')) return;
    let accessMode = 'view';
    let days = 7;
    App.openSheet({
      title: '공유 링크 만들기',
      body:
        '<p style="font-size:12.5px;color:#6b7c99;line-height:1.6">링크를 아는 사람은 로그인 없이 이 문서를 볼 수 있습니다.<br>필요 없으면 언제든 링크를 끌 수 있습니다.</p>' +
        '<p style="font-size:11.5px;color:#8b9ab3;line-height:1.6;margin-top:6px">공유 링크는 지금 시점의 문서 사본을 공유합니다. 문서를 수정한 뒤에는 새 링크를 만들어 주세요.</p>' +
        '<div style="margin-top:14px"><label style="font-size:12.5px;font-weight:600;color:#6b7c99">공유 범위</label>' +
        '<div class="opt-grid" style="margin-top:7px">' +
        '<button class="opt on" data-mode="view">보기만</button>' +
        '<button class="opt" data-mode="download">다운로드 허용</button>' +
        '</div></div>' +
        '<div style="margin-top:14px"><label style="font-size:12.5px;font-weight:600;color:#6b7c99">링크 유효기간</label>' +
        '<div class="opt-grid" style="margin-top:7px">' +
        '<button class="opt" data-days="1">1일</button>' +
        '<button class="opt on" data-days="7">7일</button>' +
        '<button class="opt" data-days="30">30일</button>' +
        '</div></div>' +
        '<button class="btn btn-primary btn-block" id="sh-go" style="margin-top:16px">링크 만들기</button>' +
        '<div id="sh-result" style="margin-top:14px"></div>',
      onMount: function (root) {
        root.querySelectorAll('[data-mode]').forEach(function (b) {
          b.addEventListener('click', function () {
            accessMode = b.getAttribute('data-mode');
            root.querySelectorAll('[data-mode]').forEach(function (x) { x.classList.toggle('on', x === b); });
          });
        });
        root.querySelectorAll('[data-days]').forEach(function (b) {
          b.addEventListener('click', function () {
            days = Number(b.getAttribute('data-days'));
            root.querySelectorAll('[data-days]').forEach(function (x) { x.classList.toggle('on', x === b); });
          });
        });
        root.querySelector('#sh-go').addEventListener('click', async function () {
          this.disabled = true; this.textContent = '만드는 중…';
          try {
            const res = await App.Api.createShareLink(file, { access_mode: accessMode, days: days });
            const full = new URL(res.url, location.href).href;
            const box = root.querySelector('#sh-result');
            box.innerHTML = '<div class="banner" style="background:#f3f7ff;border-color:#cddffd;color:#2b4a7a;margin:0">' +
              App.icon('lock') + '<div>공유 링크가 만들어졌습니다.' + (res.expires_at ? '<br>' + App.fmtDate(res.expires_at) + '까지 유효' : '') + '</div></div>' +
              '<div class="field" style="margin-top:10px"><div class="control"><input readonly value="' + App.esc(full) + '" id="sh-url"></div></div>' +
              '<button class="btn btn-soft btn-block" id="sh-copy">' + App.icon('link', 'ic-sm') + ' 링크 복사</button>';
            box.querySelector('#sh-copy').addEventListener('click', async function () {
              const ok = await App.copyText(full);
              App.toast(ok ? '링크를 복사했습니다.' : '복사하지 못했습니다. 링크를 길게 눌러 복사해 주세요.', ok ? 'ok' : 'err');
            });
            this.textContent = '링크 다시 만들기';
            this.disabled = false;
            App.state.lastShare = full;
            await App.reload();
          } catch (e) {
            this.disabled = false; this.textContent = '다시 시도';
            App.toast('공유 링크 생성 실패: ' + e.message, 'err');
          }
        });
      }
    });
  };

  A.revokeShare = async function (link) {
    const ok = await App.confirm({ title: '공유 링크 끄기', message: '이 링크로는 더 이상 문서를 볼 수 없습니다.', confirmText: '링크 끄기', danger: true });
    if (!ok) return;
    try {
      await App.Api.revokeShareLink(link);
      App.toast('공유 링크를 껐습니다.' + demoNote(), 'ok');
      await after();
    } catch (e) { App.toast('실패: ' + e.message, 'err'); }
  };

  /* ---------------------------------------------------------
     Folders
     --------------------------------------------------------- */
  A.folderSheet = function (opts) {
    const isEdit = !!opts.folder;
    const folder = opts.folder;
    if (!A.needPerm('manage')) return;
    App.openSheet({
      title: isEdit ? '폴더 수정' : '새 폴더',
      body:
        '<div class="field"><label>폴더 이름</label><div class="control">' +
        '<input id="fd-name" value="' + App.esc(folder ? folder.name : '') + '" placeholder="예: 3월 활동 자료" maxlength="40"></div></div>' +
        '<div class="field"><label>설명 (선택)</label><div class="control">' +
        '<input id="fd-desc" value="' + App.esc(folder ? (folder.description || '') : '') + '" placeholder="이 폴더에 무엇을 모을까요?" maxlength="80"></div></div>' +
        (isEdit ? '' : '<div class="field"><label>상위 폴더</label><div class="control"><select id="fd-parent">' +
          A.folderOptions(opts.parentId || '', '최상위 폴더') + '</select></div></div>') +
        '<button class="btn btn-primary btn-block" id="fd-go" style="margin-top:6px">' + (isEdit ? '저장' : '폴더 만들기') + '</button>' +
        (isEdit ? '<button class="btn btn-danger btn-block" id="fd-del" style="margin-top:8px">폴더 삭제</button>' : ''),
      onMount: function (root) {
        root.querySelector('#fd-go').addEventListener('click', async function () {
          const name = root.querySelector('#fd-name').value.trim();
          if (!name) { App.toast('폴더 이름을 입력해 주세요.', 'err'); return; }
          const description = root.querySelector('#fd-desc').value.trim();
          this.disabled = true;
          try {
            if (isEdit) {
              await App.Api.updateFolder(folder.id, { name: name, description: description });
              App.toast('폴더를 수정했습니다.' + demoNote(), 'ok');
            } else {
              const parent = root.querySelector('#fd-parent').value || null;
              await App.Api.createFolder({ name: name, description: description, parent_id: parent });
              App.toast('폴더를 만들었습니다.' + demoNote(), 'ok');
            }
            App.closeSheet();
            await after();
          } catch (e) { App.toast('실패: ' + e.message, 'err'); this.disabled = false; }
        });
        const del = root.querySelector('#fd-del');
        if (del) del.addEventListener('click', async function () {
          App.closeSheet();
          const ok = await App.confirm({
            title: '폴더 삭제', message: '폴더 안에 문서나 하위 폴더가 있으면 삭제할 수 없습니다.<br><b>' + App.esc(folder.name) + '</b> 폴더를 삭제할까요?',
            confirmText: '삭제', danger: true
          });
          if (!ok) return;
          try {
            await App.Api.deleteFolder(folder.id);
            App.toast('폴더를 삭제했습니다.' + demoNote(), 'ok');
            await after();
            if (location.hash.indexOf('folder=' + folder.id) >= 0) App.go('#/docs');
          } catch (e) { App.toast(e.message, 'err'); }
        });
      }
    });
  };

  /* ---------------------------------------------------------
     Announcements
     --------------------------------------------------------- */
  A.announcementSheet = function () {
    if (!A.needPerm('manage')) return;
    App.openSheet({
      title: '새 공지사항',
      body:
        '<div class="field"><label>제목</label><div class="control"><input id="an-title" placeholder="공지 제목" maxlength="80"></div></div>' +
        '<div class="field"><label>내용</label><div class="control"><textarea id="an-content" placeholder="공지 내용을 입력하세요" style="min-height:150px"></textarea></div></div>' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#26334d;margin:2px 0 12px">' +
        '<input type="checkbox" id="an-important" style="width:17px;height:17px"> 중요 공지로 표시</label>' +
        '<button class="btn btn-primary btn-block" id="an-go">공지 등록</button>',
      onMount: function (root) {
        root.querySelector('#an-go').addEventListener('click', async function () {
          const title = root.querySelector('#an-title').value.trim();
          const content = root.querySelector('#an-content').value.trim();
          if (!title) { App.toast('제목을 입력해 주세요.', 'err'); return; }
          this.disabled = true;
          try {
            await App.Api.createAnnouncement({ title: title, content: content, is_important: root.querySelector('#an-important').checked });
            App.closeSheet();
            App.toast('공지사항을 등록했습니다.' + demoNote(), 'ok');
            await after();
          } catch (e) { App.toast('실패: ' + e.message, 'err'); this.disabled = false; }
        });
      }
    });
  };

  A.showAnnouncement = function (a) {
    App.openSheet({
      title: '',
      body:
        '<div style="padding:2px 2px 4px">' +
        (a.is_important ? '<span class="role-pill on-light" style="margin:0 0 8px">중요</span>' : '') +
        '<h3 style="font-size:18px;letter-spacing:-.03em;line-height:1.4">' + App.esc(a.title) + '</h3>' +
        '<div style="margin-top:7px;font-size:12px;color:#8b9ab3">' +
        App.esc((a.author && a.author.name) || '자치회') + ' · ' + App.fmtDateTime(a.created_at) + '</div>' +
        '<div style="margin-top:14px;font-size:13.5px;line-height:1.8;color:#26334d;white-space:pre-wrap">' + App.esc(a.content || '') + '</div>' +
        (App.perms(App.state.profile).staff ? '<button class="btn btn-danger btn-sm" id="an-del" style="margin-top:20px">공지 삭제</button>' : '') +
        '</div>',
      onMount: function (root) {
        const del = root.querySelector('#an-del');
        if (del) del.addEventListener('click', async function () {
          const ok = await App.confirm({ title: '공지 삭제', message: '이 공지를 삭제할까요?', confirmText: '삭제', danger: true });
          if (!ok) return;
          try {
            await App.Api.deleteAnnouncement(a.id);
            App.closeSheet(); App.toast('삭제했습니다.' + demoNote(), 'ok');
            await after();
          } catch (e) { App.toast('실패: ' + e.message, 'err'); }
        });
      }
    });
  };

  /* ---------------------------------------------------------
     Agendas
     --------------------------------------------------------- */
  A.agendaSheet = function () {
    if (!A.needPerm('manage')) return;
    App.openSheet({
      title: '새 안건',
      body:
        '<div class="field"><label>안건 제목</label><div class="control"><input id="ag-title" placeholder="예: 12월 행사 예산" maxlength="80"></div></div>' +
        '<div class="field"><label>설명</label><div class="control"><textarea id="ag-desc" placeholder="안건 내용과 투표 안내를 적어 주세요"></textarea></div></div>' +
        '<div class="field"><label>투표 마감일 (선택)</label><div class="control"><input type="date" id="ag-deadline"></div></div>' +
        '<button class="btn btn-primary btn-block" id="ag-go">안건 올리기</button>',
      onMount: function (root) {
        root.querySelector('#ag-go').addEventListener('click', async function () {
          const title = root.querySelector('#ag-title').value.trim();
          if (!title) { App.toast('안건 제목을 입력해 주세요.', 'err'); return; }
          this.disabled = true;
          try {
            const d = root.querySelector('#ag-deadline').value;
            await App.Api.createAgenda({
              title: title, description: root.querySelector('#ag-desc').value.trim(),
              deadline: d ? new Date(d + 'T23:59:00').toISOString() : null
            });
            App.closeSheet();
            App.toast('안건을 올렸습니다.' + demoNote(), 'ok');
            await after();
          } catch (e) { App.toast('실패: ' + e.message, 'err'); this.disabled = false; }
        });
      }
    });
  };

  A.vote = async function (agenda, choice) {
    try {
      await App.Api.vote(agenda.id, choice);
      App.toast('투표했습니다.' + demoNote(), 'ok');
      await after();
    } catch (e) { App.toast('실패: ' + e.message, 'err'); }
  };

  /* ---------------------------------------------------------
     Notifications
     --------------------------------------------------------- */
  A.openNotification = async function (n) {
    try {
      if (!n.read_at) await App.Api.markRead([n.id]);
    } catch (e) { /* ignore */ }
    if (n.link) App.go(n.link); else { await App.reload(); App.render(); }
  };
})(window);
