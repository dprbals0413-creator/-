/* share.js — 공유 링크 열람 페이지 (로그인 불필요) */
(function (global) {
  'use strict';
  const App = global.App;
  const root = document.getElementById('share-root');
  const esc = App.esc;

  function shell(inner) {
    return '<div class="share-page">' +
      '<div class="share-head"><div class="brand" style="max-width:520px;margin:0 auto">' +
        App.logoSvg() +
        '<div><b>' + esc(App.Api.cfg.APP_NAME) + '</b><span>' + esc(App.Api.cfg.COUNCIL_NAME) + '</span></div>' +
      '</div></div>' +
      '<div class="share-body">' + inner + '</div>' +
      '</div>';
  }

  function message(title, desc) {
    return shell('<div class="share-card" style="text-align:center;padding:34px 22px">' +
      '<div style="width:56px;height:56px;border-radius:50%;background:#eef5ff;color:#2f7cf6;display:flex;align-items:center;justify-content:center;margin:0 auto 14px">' + App.icon('lock', 'ic-lg') + '</div>' +
      '<h2 style="font-size:17px">' + title + '</h2>' +
      '<p style="margin-top:8px;font-size:13px;color:#6b7c99;line-height:1.7">' + desc + '</p>' +
      '<a class="btn btn-soft btn-block" href="index.html#/login" style="margin-top:18px">자치회 클라우드 열기</a>' +
      '</div>' +
      '<div class="share-foot">' + esc(App.Api.cfg.COUNCIL_NAME) + ' 문서 클라우드</div>');
  }

  function mockPreview(d) {
    if (App.isImage(d.file_name, d.mime_type)) {
      return '<div style="height:300px;border-radius:14px;background:linear-gradient(160deg,#dbeafe,#eff6ff 60%,#e0f2fe);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;color:#3b6bb5">' +
        '<div style="width:88px;color:#7ba7e8">' + App.logoSvg() + '</div>' +
        '<div style="font-size:11.5px;font-weight:600;opacity:.8">샘플 이미지 미리보기</div></div>';
    }
    if (App.isPdf(d.file_name, d.mime_type)) {
      return '<div style="background:#eef3fc;border-radius:14px;padding:18px 12px;display:flex;justify-content:center">' +
        '<div style="width:100%;max-width:300px;background:#fff;border-radius:4px;padding:22px 18px 34px;box-shadow:0 10px 26px rgba(20,50,110,.12)">' +
        '<h3 style="font-size:15px;text-align:center">' + esc(d.file_name.replace(/\.pdf$/i, '')) + '</h3>' +
        '<div style="height:2px;background:#1a2b4a;margin:10px 0 16px"></div>' +
        '<div style="font-size:11.5px;line-height:1.95;color:#2b3a55">1. 주요 안건<br>· 10월 안건 결과 보고<br>· 11월 안건 수렴<br>· 27년 임원 후보 모집 안내</div>' +
        '<div style="margin-top:14px;font-size:10.5px;color:#8b9ab3">샘플 미리보기</div>' +
        '</div></div>';
    }
    return '<div class="preview-fallback" style="background:#eef3fc;border-radius:14px">' + App.fileIcon(d.file_name, d.mime_type, true) +
      '<h4>미리보기를 지원하지 않는 형식입니다</h4><p>다운로드해서 확인해 주세요.</p></div>';
  }

  function render(d) {
    const demo = App.Api.mode === 'demo';
    const expired = !!d.is_expired || (d.expires_at && new Date(d.expires_at) < new Date());
    if (expired) {
      root.innerHTML = message('공유 기간이 끝났습니다', '이 문서의 공유 링크는 만료되었습니다.<br>필요하시면 자치회 임원에게 새 링크를 요청해 주세요.');
      return;
    }
    const canDownload = d.access_mode === 'download';
    let preview;
    if (demo || !d.url) preview = mockPreview(d);
    else if (App.isImage(d.file_name, d.mime_type)) preview = '<img src="' + esc(d.url) + '" alt="' + esc(d.file_name) + '">';
    else if (App.isPdf(d.file_name, d.mime_type)) preview = '<iframe src="' + esc(d.url) + '#toolbar=0" title="PDF 미리보기"></iframe>';
    else preview = '<div class="preview-fallback">' + App.fileIcon(d.file_name, d.mime_type, true) + '<h4>미리보기를 지원하지 않는 형식입니다</h4><p>다운로드해서 확인해 주세요.</p></div>';

    root.innerHTML = shell(
      '<div class="share-card">' +
        '<div style="display:flex;gap:12px;align-items:flex-start">' +
          App.fileIcon(d.file_name, d.mime_type, true) +
          '<div style="flex:1;min-width:0"><h2>' + esc(d.file_name) + '</h2>' +
          '<div class="s">' + App.fmtSize(d.size_bytes) + (d.expires_at ? ' · ' + App.fmtDate(d.expires_at) + '까지 공유' : '') + '</div>' +
          '<div style="margin-top:8px"><span class="role-pill on-light">' + App.icon('share', 'ic-sm') + ' 공유된 문서</span></div></div>' +
        '</div>' +
        '<div class="share-preview">' + preview + '</div>' +
        (canDownload
          ? (demo
            ? '<button class="btn btn-primary btn-block" id="sh-dl" style="margin-top:14px">' + App.icon('download', 'ic-sm') + ' 다운로드</button>'
            : '<a class="btn btn-primary btn-block" id="sh-dl" href="' + esc(d.url) + '" download="' + esc(d.file_name) + '" style="margin-top:14px">' + App.icon('download', 'ic-sm') + ' 다운로드</a>')
          : '<div class="banner" style="margin-top:14px;background:#f3f7ff;border-color:#cddffd;color:#2b4a7a">' + App.icon('eye') + '<div>보기 전용으로 공유된 문서입니다. 다운로드는 허용되지 않습니다.</div></div>') +
        (demo ? '<div class="banner" style="margin-top:10px">' + App.icon('info') + '<div>미리보기 모드의 샘플 문서입니다. 실제 파일은 Supabase 연결 후 표시됩니다.</div></div>' : '') +
      '</div>' +
      '<div class="share-foot">이 문서는 ' + esc(App.Api.cfg.COUNCIL_NAME) + ' 자치회 클라우드에서 공유되었습니다.<br>링크를 아는 사람만 열람할 수 있으며, 공유가 끝나면 접근할 수 없습니다.</div>'
    );

    const dl = root.querySelector('#sh-dl');
    if (dl && demo) dl.addEventListener('click', function () {
      App.toast('미리보기 모드에는 실제 파일이 없습니다.', 'err');
    });
  }

  async function start() {
    const token = new URLSearchParams(location.search).get('token');
    root.innerHTML = '<div class="boot-screen">' + App.logoSvg() + '<h1>공유 문서를 여는 중…</h1><div class="boot-spinner"></div></div>';
    App.Api.init();
    if (!token) { root.innerHTML = message('링크가 올바르지 않습니다', '공유 링크 주소를 다시 확인해 주세요.'); return; }
    try {
      let d = await App.Api.getSharedLink(token);
      // 미리보기 모드: 서버가 없으므로 링크에 담긴 샘플 정보로 화면을 보여준다.
      if (!d && App.Api.mode === 'demo') {
        const params = new URLSearchParams(location.search);
        if (params.get('demo') === '1') {
          if (!App.Demo.data) App.Demo.reset();
          const f = App.Demo.data.files.find(function (x) { return x.id === params.get('file'); });
          if (f) {
            d = {
              file_name: f.name, mime_type: f.mime_type, size_bytes: f.size_bytes,
              access_mode: params.get('mode') || 'view', expires_at: null,
              is_expired: false, url: null, demo: true
            };
          }
        }
      }
      if (!d) { root.innerHTML = message('문서를 찾을 수 없습니다', '공유가 취소되었거나 주소가 잘못되었습니다.<br>새 링크를 요청해 주세요.'); return; }
      render(d);
    } catch (e) {
      root.innerHTML = message('문서를 열지 못했습니다', esc(e.message || '') + '<br>잠시 후 다시 시도해 주세요.');
    }
  }

  start();
})(window);
