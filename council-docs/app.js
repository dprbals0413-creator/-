/* =========================================================
   자치회 문서관리 — 좌측 작성 / 우측 실시간 양식
   왼쪽에서 쓰면 오른쪽 A4 양식이 바로 바뀝니다.
   저장은 Supabase(council_documents)로 자동, 모든 기기 공유.
   ========================================================= */
(function () {
  'use strict';

  var CFG = window.COUNCIL_CONFIG || {};
  var TABLE = CFG.TABLE || 'council_documents';
  var ORG = CFG.DEFAULT_ORG || '성애원 아동자치회';
  var CACHE_KEY = 'council-docs::v1';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------- 작은 도구 ---------------- */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function has(v) { return v != null && String(v).trim() !== ''; }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function uid() { return 'cd_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function localDT(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function localDate(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function hhm(x) {
    var d = x instanceof Date ? x : new Date(x);
    if (isNaN(d)) return '';
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function shortDate(x) {
    if (!x) return '';
    var d = new Date(x); if (isNaN(d)) return '';
    var now = new Date();
    if (d.toDateString() === now.toDateString()) return hhm(d);
    if (d.getFullYear() === now.getFullYear()) return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }
  function fmtDateTime(v) {
    if (!has(v)) return '';
    var s = String(v);
    var withTime = /T\d{2}:\d{2}| \d{2}:\d{2}/.test(s);
    var d = new Date(withTime ? s : s + 'T00:00');
    if (isNaN(d)) return s;
    var w = '일월화수목금토'[d.getDay()];
    var out = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + w + ')';
    if (withTime) out += ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    return out;
  }
  function numOf(v) {
    var n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function money(n) { return Number(n || 0).toLocaleString('ko-KR'); }

  /* =========================================================
     1. 양식 정의 (입력 항목 + 기본값)
     ========================================================= */
  var T = {
    minutes: {
      key: 'minutes', name: '자치회 회의록', short: '회의록', icon: '🗒️',
      desc: '회차·참석·안건별 논의와 결정 정리',
      approval: false,
      groups: [
        {
          title: '기본 정보', fields: [
            { k: 'org', label: '기관·자치회명', type: 'text', ph: ORG },
            { k: 'round', label: '회차', type: 'text', ph: '2026년 제12차' },
            { k: 'date', label: '일시', type: 'datetime' },
            { k: 'place', label: '장소', type: 'text', ph: '성애원 2층 회의실' },
            { k: 'author', label: '작성자', type: 'text', ph: '이름' },
            { k: 'attendCount', label: '참석 인원', type: 'number', ph: '12', unit: '명' }
          ]
        },
        {
          title: '참석 명단', fields: [
            { k: 'attendees', label: '참석 위원', type: 'textarea', rows: 2, wide: true, ph: '김하늘, 박서준, 이지우 …' }
          ]
        },
        {
          title: '안건별 논의 · 결정', fields: [
            {
              k: 'agendas', type: 'rows', label: '안건', addLabel: '안건 추가',
              cols: [
                { k: 'title', label: '안건', w: 2 },
                { k: 'discussion', label: '논의 내용', w: 3, multiline: true },
                { k: 'decision', label: '결정 사항', w: 2, multiline: true }
              ],
              newRow: function () { return { title: '', discussion: '', decision: '' }; }
            }
          ]
        },
        {
          title: '마무리', fields: [
            { k: 'nextSchedule', label: '다음 일정', type: 'text', wide: true, ph: '2026년 1월 9일 16:00 · 2층 회의실' },
            { k: 'notes', label: '비고', type: 'textarea', rows: 2, wide: true }
          ]
        }
      ],
      defaults: function () {
        return {
          title: '', org: ORG, round: '', date: localDT(), place: '', author: '',
          attendCount: '', attendees: '', agendas: [], nextSchedule: '', notes: ''
        };
      }
    },

    plan: {
      key: 'plan', name: '프로그램 계획서', short: '계획서', icon: '📋',
      desc: '일정표·예산표까지, 합계 자동 계산',
      approval: true,
      groups: [
        {
          title: '기본 정보', fields: [
            { k: 'org', label: '기관·자치회명', type: 'text', ph: ORG },
            { k: 'author', label: '작성자', type: 'text', ph: '이름' },
            { k: 'date', label: '일시', type: 'datetime' },
            { k: 'place', label: '장소', type: 'text', ph: '성애원 강당' },
            { k: 'target', label: '대상', type: 'text', ph: '자치회 위원' },
            { k: 'headcount', label: '인원', type: 'text', ph: '20명' }
          ]
        },
        {
          title: '목적', fields: [
            { k: 'purpose', label: '프로그램 목적', type: 'textarea', rows: 3, wide: true, ph: '이 프로그램은 …' }
          ]
        },
        {
          title: '세부 일정', fields: [
            {
              k: 'schedule', type: 'rows', label: '시간별 진행', addLabel: '일정 추가',
              cols: [
                { k: 'time', label: '시간', w: 1.1, ph: '14:00' },
                { k: 'content', label: '내용', w: 3, multiline: true },
                { k: 'who', label: '담당', w: 1.1 }
              ],
              newRow: function () { return { time: '', content: '', who: '' }; }
            }
          ]
        },
        {
          title: '소요 예산', fields: [
            {
              k: 'budget', type: 'rows', label: '예산 항목', addLabel: '예산 항목 추가', sumKey: 'amount',
              cols: [
                { k: 'item', label: '항목', w: 2 },
                { k: 'detail', label: '산출 내역', w: 3, multiline: true },
                { k: 'amount', label: '금액(원)', w: 1.5, type: 'number' }
              ],
              newRow: function () { return { item: '', detail: '', amount: '' }; }
            }
          ]
        },
        {
          title: '기대 효과', fields: [
            { k: 'expected', label: '기대 효과', type: 'textarea', rows: 3, wide: true }
          ]
        }
      ],
      defaults: function () {
        return {
          title: '', org: ORG, author: '', date: localDT(), place: '', target: '', headcount: '',
          purpose: '', schedule: [], budget: [], expected: ''
        };
      }
    },

    proposal: {
      key: 'proposal', name: '안건 제안서', short: '제안서', icon: '💡',
      desc: '배경·실행 방안·필요 예산까지 한 장',
      approval: true,
      groups: [
        {
          title: '기본 정보', fields: [
            { k: 'org', label: '기관·자치회명', type: 'text', ph: ORG },
            { k: 'proposer', label: '제안자', type: 'text', ph: '이름' },
            { k: 'date', label: '제안일', type: 'date' },
            { k: 'author', label: '작성자', type: 'text', ph: '이름' }
          ]
        },
        {
          title: '제안 내용', fields: [
            { k: 'background', label: '제안 배경 · 이유', type: 'textarea', rows: 4, wide: true, ph: '지금 자치회에서는 …' },
            { k: 'action', label: '구체적 실행 방안', type: 'textarea', rows: 4, wide: true, ph: '1) …\n2) …' }
          ]
        },
        {
          title: '필요 물품 · 예산', fields: [
            {
              k: 'supplies', type: 'rows', label: '품목', addLabel: '품목 추가', sumKey: 'cost',
              cols: [
                { k: 'item', label: '품명', w: 3 },
                { k: 'qty', label: '수량', w: 1, ph: '1' },
                { k: 'cost', label: '예상 금액(원)', w: 1.6, type: 'number' }
              ],
              newRow: function () { return { item: '', qty: '1', cost: '' }; }
            }
          ]
        }
      ],
      defaults: function () {
        return { title: '', org: ORG, proposer: '', date: localDate(), author: '', background: '', action: '', supplies: [] };
      }
    },

    attendance: {
      key: 'attendance', name: '자치회 출석부', short: '출석부', icon: '✅',
      desc: '출결 표시하면 출석률 자동 계산',
      approval: false,
      groups: [
        {
          title: '회의 정보', fields: [
            { k: 'org', label: '기관·자치회명', type: 'text', ph: ORG },
            { k: 'round', label: '회차', type: 'text', ph: '2026년 제12차' },
            { k: 'date', label: '회의 일시', type: 'datetime' },
            { k: 'place', label: '장소', type: 'text', ph: '성애원 2층 회의실' },
            { k: 'author', label: '작성자', type: 'text', ph: '이름' }
          ]
        },
        {
          title: '위원 출결', fields: [
            {
              k: 'members', type: 'rows', label: '위원 명단', addLabel: '위원 추가', stat: 'attendance',
              cols: [
                { k: 'name', label: '이름', w: 1.3 },
                { k: 'role', label: '역할', w: 1.2, ph: '위원장' },
                { k: 'status', label: '출결', w: 1.4, type: 'select', options: [['O', '출석 O'], ['△', '지각 △'], ['X', '결석 X']] },
                { k: 'note', label: '비고', w: 1.6 }
              ],
              newRow: function () { return { name: '', role: '', status: 'O', note: '' }; }
            }
          ]
        },
        {
          title: '비고', fields: [
            { k: 'notes', label: '비고', type: 'textarea', rows: 2, wide: true }
          ]
        }
      ],
      defaults: function () {
        return { title: '', org: ORG, round: '', date: localDT(), place: '', author: '', members: [], notes: '' };
      }
    },

    notice: {
      key: 'notice', name: '안내문 · 가정통신문', short: '안내문', icon: '📢',
      desc: '수신·일시·준비물을 갖춘 안내문',
      approval: true,
      groups: [
        {
          title: '기본 정보', fields: [
            { k: 'org', label: '발신 기관', type: 'text', ph: ORG },
            { k: 'sender', label: '발신 명의', type: 'text', ph: '성애원 아동자치회장' },
            { k: 'recipient', label: '수신', type: 'text', wide: true, ph: '자치회 위원 및 보호자' },
            { k: 'date', label: '일시', type: 'datetime' },
            { k: 'place', label: '장소', type: 'text' },
            { k: 'prep', label: '준비물', type: 'text', wide: true, ph: '필기도구, 실내화' },
            { k: 'contact', label: '문의처', type: 'text', wide: true, ph: '성애원 아동자치회 031-000-0000' }
          ]
        },
        {
          title: '안내 내용', fields: [
            { k: 'body', label: '본문', type: 'textarea', rows: 9, wide: true, ph: '안녕하세요. 성애원 아동자치회입니다.\n\n…' }
          ]
        },
        {
          title: '덧붙임', fields: [
            { k: 'notes', label: '추가 안내', type: 'textarea', rows: 2, wide: true }
          ]
        }
      ],
      defaults: function () {
        return {
          title: '', org: ORG, sender: ORG + '장', recipient: '', date: localDT(), place: '',
          prep: '', contact: '', body: '', notes: ''
        };
      }
    }
  };
  var TPL_ORDER = ['minutes', 'plan', 'proposal', 'attendance', 'notice'];

  /* =========================================================
     2. A4 양식 렌더러 (오른쪽 미리보기)
     ========================================================= */
  function approvalTable() {
    return '<table class="t-appr"><tbody>' +
      '<tr><th>담당</th><th>검토</th><th>승인</th></tr>' +
      '<tr><td></td><td></td><td></td></tr>' +
      '</tbody></table>';
  }

  function sheetHead(d, withAppr) {
    var org = has(d.org) ? d.org : ORG;
    return '<div class="doc-top">' +
      '<div class="doc-org">' + esc(org) + '</div>' +
      (withAppr ? approvalTable() : '') +
      '</div>' +
      '<h1 class="doc-title">' + (has(d.title) ? esc(d.title) : '<span class="ph">제목을 입력하세요</span>') + '</h1>' +
      '<div class="doc-rule"></div><div class="doc-rule-thin"></div>';
  }

  /* rows: [ [ [label, value], ... ], ... ] */
  function metaRows(rows) {
    return '<table class="t-meta"><tbody>' + rows.map(function (pairs) {
      var html = '';
      pairs.forEach(function (p) {
        var span = pairs.length === 1 ? ' colspan="3"' : '';
        html += '<th>' + esc(p[0]) + '</th><td' + span + '>' + (has(p[1]) ? esc(p[1]) : '') + '</td>';
      });
      return '<tr>' + html + '</tr>';
    }).join('') + '</tbody></table>';
  }

  function secH(n, text) {
    return '<h2 class="s-h"><span class="s-n">' + n + '</span>' + esc(text) + '</h2>';
  }

  function para(text) {
    if (!has(text)) return '<div class="s-p s-empty"><span class="ph">내용을 입력하세요</span></div>';
    return '<div class="s-p">' + esc(text) + '</div>';
  }

  function signBlock(d, withSeal) {
    var org = has(d.org) ? d.org : ORG;
    var who = d.sender || d.author || '';
    return '<div class="doc-sign">' +
      '<div class="ds-org">' + esc(org) + '</div>' +
      (has(d.date) ? '<div class="ds-line">' + esc(fmtDateTime(d.date)) + '</div>' : '') +
      (has(who) ? '<div class="ds-author">' + esc(who) + '</div>' : '') +
      (withSeal ? '<div class="ds-seal">직인</div>' : '') +
      '</div>';
  }

  function attStats(members) {
    var list = (members || []).filter(function (m) { return has(m.name) || has(m.status); });
    var o = 0, late = 0, abs = 0;
    list.forEach(function (m) {
      var s = String(m.status || '').trim();
      if (s === '△') late++;
      else if (s === 'X') abs++;
      else if (s === 'O' || s === '') o++;
      else o++;
    });
    var total = list.length;
    var rate = total ? Math.round((o / total) * 100) : 0;
    return { o: o, late: late, abs: abs, total: total, rate: rate };
  }

  function sumRows(rows, key) {
    return (rows || []).reduce(function (s, r) { return s + numOf(r[key]); }, 0);
  }

  var RENDER = {
    minutes: function (d) {
      var ags = (d.agendas || []).filter(function (a) { return has(a.title) || has(a.discussion) || has(a.decision); });
      var body;
      if (!ags.length) {
        body = '<tr class="empty"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>' +
          '<tr class="empty"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>' +
          '<tr class="empty"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>';
      } else {
        body = ags.map(function (a, i) {
          return '<tr><td class="c">' + (i + 1) + '</td>' +
            '<td class="b">' + (has(a.title) ? esc(a.title) : '') + '</td>' +
            '<td>' + (has(a.discussion) ? esc(a.discussion) : '') + '</td>' +
            '<td>' + (has(a.decision) ? esc(a.decision) : '') + '</td></tr>';
        }).join('');
      }
      return sheetHead(d, false) +
        metaRows([
          [['회차', d.round], ['일시', fmtDateTime(d.date)]],
          [['장소', d.place], ['작성자', d.author]],
          [['참석 인원', has(d.attendCount) ? d.attendCount + '명' : '']]
        ]) +
        secH(1, '참석 명단') + para(d.attendees) +
        secH(2, '안건별 논의 및 결정') +
        '<table class="t-grid"><thead><tr>' +
        '<th style="width:9%">연번</th><th style="width:24%">안건</th><th>논의 내용</th><th style="width:24%">결정 사항</th>' +
        '</tr></thead><tbody>' + body + '</tbody></table>' +
        secH(3, '다음 일정') + para(d.nextSchedule) +
        secH(4, '비고') + para(d.notes) +
        signBlock(d, false);
    },

    plan: function (d) {
      var sch = (d.schedule || []).filter(function (r) { return has(r.time) || has(r.content) || has(r.who); });
      var schBody = sch.length ? sch.map(function (r) {
        return '<tr><td class="c">' + (has(r.time) ? esc(r.time) : '') + '</td>' +
          '<td>' + (has(r.content) ? esc(r.content) : '') + '</td>' +
          '<td class="c">' + (has(r.who) ? esc(r.who) : '') + '</td></tr>';
      }).join('') : '<tr class="empty"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr><tr class="empty"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>';

      var bud = (d.budget || []).filter(function (r) { return has(r.item) || has(r.detail) || has(r.amount); });
      var total = sumRows(bud, 'amount');
      var budBody = bud.length ? bud.map(function (r) {
        return '<tr><td>' + (has(r.item) ? esc(r.item) : '') + '</td>' +
          '<td>' + (has(r.detail) ? esc(r.detail) : '') + '</td>' +
          '<td class="num">' + (has(r.amount) ? money(numOf(r.amount)) : '') + '</td></tr>';
      }).join('') : '<tr class="empty"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>';

      return sheetHead(d, true) +
        metaRows([
          [['기관명', d.org || ORG], ['작성자', d.author]],
          [['일시', fmtDateTime(d.date)], ['장소', d.place]],
          [['대상', d.target], ['인원', d.headcount]]
        ]) +
        secH(1, '프로그램 목적') + para(d.purpose) +
        secH(2, '세부 일정') +
        '<table class="t-grid"><thead><tr><th style="width:18%">시간</th><th>내용</th><th style="width:18%">담당</th></tr></thead>' +
        '<tbody>' + schBody + '</tbody></table>' +
        secH(3, '소요 예산') +
        '<table class="t-grid"><thead><tr><th style="width:26%">항목</th><th>산출 내역</th><th style="width:22%">금액(원)</th></tr></thead>' +
        '<tbody>' + budBody + '</tbody>' +
        '<tfoot><tr><td class="lbl">합계</td><td></td><td class="num">' + money(total) + '</td></tr></tfoot></table>' +
        secH(4, '기대 효과') + para(d.expected) +
        signBlock(d, false);
    },

    proposal: function (d) {
      var sup = (d.supplies || []).filter(function (r) { return has(r.item) || has(r.cost) || has(r.qty); });
      var total = sumRows(sup, 'cost');
      var body = sup.length ? sup.map(function (r) {
        return '<tr><td>' + (has(r.item) ? esc(r.item) : '') + '</td>' +
          '<td class="c">' + (has(r.qty) ? esc(r.qty) : '') + '</td>' +
          '<td class="num">' + (has(r.cost) ? money(numOf(r.cost)) : '') + '</td></tr>';
      }).join('') : '<tr class="empty"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>';

      return sheetHead(d, true) +
        metaRows([
          [['제안자', d.proposer], ['제안일', fmtDateTime(d.date)]],
          [['소속', d.org || ORG]]
        ]) +
        secH(1, '제안 배경 및 이유') + para(d.background) +
        secH(2, '구체적 실행 방안') + para(d.action) +
        secH(3, '필요 물품 및 예산') +
        '<table class="t-grid"><thead><tr><th>품명</th><th style="width:16%">수량</th><th style="width:24%">예상 금액(원)</th></tr></thead>' +
        '<tbody>' + body + '</tbody>' +
        '<tfoot><tr><td class="lbl">합계</td><td></td><td class="num">' + money(total) + '</td></tr></tfoot></table>' +
        signBlock(d, false);
    },

    attendance: function (d) {
      var mem = (d.members || []).filter(function (m) { return has(m.name) || has(m.status) || has(m.role); });
      var st = attStats(mem);
      var body = mem.length ? mem.map(function (m, i) {
        var s = String(m.status || '').trim();
        var mark = s === '△' ? '△' : s === 'X' ? 'X' : s === 'O' ? 'O' : '';
        return '<tr><td class="c">' + (i + 1) + '</td>' +
          '<td>' + (has(m.name) ? esc(m.name) : '') + '</td>' +
          '<td class="c">' + (has(m.role) ? esc(m.role) : '') + '</td>' +
          '<td class="c" style="font-weight:800">' + mark + '</td>' +
          '<td>' + (has(m.note) ? esc(m.note) : '') + '</td></tr>';
      }).join('') : (function () {
        var out = '';
        for (var i = 0; i < 8; i++) out += '<tr class="empty"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>';
        return out;
      })();

      return sheetHead(d, false) +
        metaRows([
          [['회차', d.round], ['회의 일시', fmtDateTime(d.date)]],
          [['장소', d.place], ['작성자', d.author]]
        ]) +
        secH(1, '위원 출결 현황') +
        '<table class="t-grid"><thead><tr>' +
        '<th style="width:9%">연번</th><th style="width:22%">이름</th><th style="width:20%">역할</th><th style="width:16%">출결</th><th>비고</th>' +
        '</tr></thead><tbody>' + body + '</tbody></table>' +
        '<p class="legend"><b>O</b> 출석 · <b>△</b> 지각 · <b>X</b> 결석</p>' +
        secH(2, '출석 현황') +
        '<div class="stat-box"><div class="sb-main">출석 <em>' + st.o + '명</em> / 전체 ' + st.total + '명</div>' +
        '<div class="sb-sub">지각 ' + st.late + '명 · 결석 ' + st.abs + '명<br>출석률 <b>' + st.rate + '%</b></div></div>' +
        (has(d.notes) ? secH(3, '비고') + para(d.notes) : '') +
        '<div class="doc-sign"><div class="ds-org">' + esc(d.org || ORG) + ' 자치회장</div>' +
        '<div class="ds-line" style="margin-top:6mm">(서명 또는 직인)</div></div>';
    },

    notice: function (d) {
      return sheetHead(d, true) +
        metaRows([
          [['수신', d.recipient], ['발신', d.sender]],
          [['일시', fmtDateTime(d.date)], ['장소', d.place]],
          [['준비물', d.prep]]
        ]) +
        secH(1, '안내 내용') + para(d.body) +
        (has(d.notes) ? secH(2, '추가 안내') + para(d.notes) : '') +
        (has(d.contact) ? '<p style="font-size:9.4pt;color:#444;margin:6mm 0 0">※ 문의처 : ' + esc(d.contact) + '</p>' : '') +
        signBlock(d, true);
    }
  };

  /* =========================================================
     3. 상태 · 클라우드
     ========================================================= */
  var state = {
    docs: [],
    doc: null,
    dirty: {},
    timers: {},
    saving: {},
    pending: {},
    lastSaved: {},
    ready: false,
    cloudOk: true,
    real: false
  };
  var sb = null;

  function visibleDocs() {
    return state.docs.slice().sort(function (a, b) {
      return String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
    });
  }

  function saveCache() {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        at: Date.now(),
        docs: state.docs.map(function (d) {
          return { id: d.id, title: d.title, template: d.template, data: d.data, created_at: d.created_at, updated_at: d.updated_at };
        })
      }));
    } catch (e) { /* 저장 공간이 없으면 넘어감 */ }
  }
  function loadCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      return obj && Array.isArray(obj.docs) ? obj : null;
    } catch (e) { return null; }
  }

  async function cloudList() {
    var res = await sb.from(TABLE)
      .select('id,title,template,data,created_at,updated_at')
      .is('deleted_at', null)
      .order('updated_at', { ascending: false });
    if (res.error) throw res.error;
    return res.data || [];
  }

  async function cloudSave(doc) {
    var row = {
      id: doc.id,
      title: has(doc.data.title) ? String(doc.data.title).trim() : '',
      template: doc.template,
      data: doc.data,
      updated_at: new Date().toISOString()
    };
    var res = await sb.from(TABLE).upsert(row).select('updated_at').single();
    if (res.error) throw res.error;
    return res.data.updated_at;
  }

  async function cloudSoftDelete(id) {
    var res = await sb.from(TABLE).update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (res.error) throw res.error;
  }
  async function cloudRestore(id) {
    var res = await sb.from(TABLE).update({ deleted_at: null }).eq('id', id);
    if (res.error) throw res.error;
  }

  /* ---------------- 저장 표시 ---------------- */
  function setChip(kind, text) {
    var el = $('#saveChip');
    if (!el) return;
    el.dataset.state = kind;
    el.textContent = text;
  }
  function updateSub() {
    var el = $('#edSub');
    if (!el || !state.doc) return;
    var t = T[state.doc.template] || T.minutes;
    var saved = state.lastSaved[state.doc.id];
    el.textContent = t.name + (saved ? ' · 마지막 저장 ' + hhm(saved) : '') + ' · 모든 기기 자동 저장';
  }

  function markDirty() {
    var doc = state.doc;
    if (!doc) return;
    doc.updated_at = new Date().toISOString();
    state.dirty[doc.id] = true;
    setChip('saving', '저장 중…');
    clearTimeout(state.timers[doc.id]);
    var id = doc.id;
    state.timers[id] = setTimeout(function () { saveDoc(id); }, 700);
  }

  /* 한 문서의 저장은 한 번에 하나만 — 순서가 뒤바뀌어 옛 내용이 덮어쓰지 않도록 */
  async function saveDoc(id) {
    var doc = null;
    for (var i = 0; i < state.docs.length; i++) if (state.docs[i].id === id) doc = state.docs[i];
    if (!doc || !state.dirty[id]) return;
    if (state.saving[id]) { state.pending[id] = true; return; }
    state.saving[id] = true;
    clearTimeout(state.timers[id]);
    var snapshot = JSON.stringify(doc.data);
    var tpl = doc.template;
    try {
      var ts = await cloudSave({ id: id, template: tpl, data: doc.data });
      state.lastSaved[id] = ts;
      doc.updated_at = ts;
      if (JSON.stringify(doc.data) === snapshot && doc.template === tpl) delete state.dirty[id];
      if (state.doc && state.doc.id === id) {
        setChip('saved', '저장됨 ' + hhm(ts));
        updateSub();
      }
      if (!state.cloudOk) { state.cloudOk = true; hideBanner(); }
      saveCache();
      renderList();
    } catch (e) {
      console.warn('save failed', e);
      state.cloudOk = false;
      if (state.doc && state.doc.id === id) setChip('error', '저장 안 됨');
      showBanner('클라우드에 저장하지 못했어요. 연결되면 자동으로 다시 저장합니다.');
    } finally {
      state.saving[id] = false;
      if (state.pending[id]) {
        state.pending[id] = false;
        if (state.dirty[id]) saveDoc(id);
      }
    }
  }

  function flushDirty() {
    var jobs = Object.keys(state.dirty).map(function (id) { return saveDoc(id); });
    return Promise.all(jobs);
  }

  /* =========================================================
     4. 왼쪽 편집기
     ========================================================= */
  function startHTML() {
    return '<div class="start">' +
      '<div class="start-kicker">' + esc(ORG) + '</div>' +
      '<h1>어떤 문서를 작성할까요?</h1>' +
      '<p>왼쪽에서 쓰면 오른쪽에 실제 양식 그대로 나타납니다. 저장은 자동으로 되어 다른 기기에서도 그대로 열립니다.</p>' +
      '<div class="tpl-cards">' + tplCardsHTML() + '</div>' +
      '</div>';
  }

  function tplCardsHTML() {
    return TPL_ORDER.map(function (k) {
      var t = T[k];
      return '<button type="button" class="tpl-card" data-tpl="' + k + '">' +
        '<span class="tc-ic">' + t.icon + '</span>' +
        '<strong>' + esc(t.name) + '</strong>' +
        '<span>' + esc(t.desc) + '</span>' +
        '</button>';
    }).join('');
  }

  function fieldHTML(f, d) {
    var id = 'f_' + f.k;
    var wide = f.wide ? ' wide' : '';
    var label = '<label for="' + id + '">' + esc(f.label) +
      (f.unit ? ' <span class="hint">(' + esc(f.unit) + ')</span>' : '') + '</label>';
    var val = d[f.k];

    if (f.type === 'rows') return rowsHTML(f, d);

    var inner = '';
    if (f.type === 'textarea') {
      inner = label + '<textarea id="' + id + '" data-k="' + f.k + '" rows="' + (f.rows || 3) + '" placeholder="' + esc(f.ph || '') + '">' + esc(val || '') + '</textarea>';
    } else if (f.type === 'datetime') {
      inner = label + '<input id="' + id + '" data-k="' + f.k + '" type="datetime-local" value="' + esc(val || '') + '">';
    } else if (f.type === 'date') {
      inner = label + '<input id="' + id + '" data-k="' + f.k + '" type="date" value="' + esc(val || '') + '">';
    } else if (f.type === 'number') {
      inner = label + '<input id="' + id + '" data-k="' + f.k + '" type="text" inputmode="numeric" value="' + esc(val || '') + '" placeholder="' + esc(f.ph || '') + '">';
    } else {
      inner = label + '<input id="' + id + '" data-k="' + f.k + '" type="text" value="' + esc(val || '') + '" placeholder="' + esc(f.ph || '') + '">';
    }
    return '<div class="field' + wide + '">' + inner + '</div>';
  }

  function rowsHTML(f, d) {
    var arr = Array.isArray(d[f.k]) ? d[f.k] : (d[f.k] = []);
    var cols = f.cols;
    var grid = 'grid-template-columns:' + cols.map(function (c) { return (c.w || 1) + 'fr'; }).join(' ') + ' 32px';
    var html = '<div class="field wide">' +
      '<div class="rows-head"><span class="rows-lab">' + esc(f.label) + '</span>' +
      '<button type="button" class="rows-add" data-add="' + f.k + '">＋ ' + esc(f.addLabel || '행 추가') + '</button></div>' +
      '<div class="rows" data-rows-for="' + f.k + '">';

    html += '<div class="row row-h" style="' + grid + '">' +
      cols.map(function (c) { return '<div class="rcell">' + esc(c.label) + '</div>'; }).join('') +
      '<div class="rcell"></div></div>';

    if (!arr.length) {
      html += '<div class="rows-empty">아직 없습니다 — 오른쪽 위 <b>＋</b> 버튼으로 추가하세요.</div>';
    }

    arr.forEach(function (row, i) {
      html += '<div class="row" style="' + grid + '">';
      cols.forEach(function (c) {
        var v = row[c.k] == null ? '' : row[c.k];
        var cell = '<div class="rcell" data-label="' + esc(c.label) + '">';
        if (c.type === 'select') {
          cell += '<select data-k="' + f.k + '" data-r="' + i + '" data-c="' + c.k + '">' +
            (c.options || []).map(function (o) {
              return '<option value="' + esc(o[0]) + '"' + (String(v) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
            }).join('') + '</select>';
        } else if (c.multiline) {
          cell += '<textarea data-k="' + f.k + '" data-r="' + i + '" data-c="' + c.k + '" rows="2" placeholder="' + esc(c.ph || '') + '">' + esc(v) + '</textarea>';
        } else {
          cell += '<input type="text" ' + (c.type === 'number' ? 'inputmode="numeric" ' : '') +
            'data-k="' + f.k + '" data-r="' + i + '" data-c="' + c.k + '" value="' + esc(v) + '" placeholder="' + esc(c.ph || '') + '">';
        }
        html += cell + '</div>';
      });
      html += '<div class="rcell row-op"><button type="button" class="row-del" data-del="' + f.k + '" data-r="' + i + '" aria-label="행 삭제" title="이 행 삭제">✕</button></div>';
      html += '</div>';
    });

    html += '</div>';

    if (f.sumKey) {
      html += '<div class="calc-line" data-stat="' + f.k + '"></div>';
    } else if (f.stat === 'attendance') {
      html += '<div class="calc-line" data-stat="attendance"></div>';
    }
    html += '</div>';
    return html;
  }

  function findField(key) {
    var t = T[state.doc.template] || T.minutes;
    for (var i = 0; i < t.groups.length; i++) {
      var fs = t.groups[i].fields;
      for (var j = 0; j < fs.length; j++) if (fs[j].k === key && fs[j].type === 'rows') return fs[j];
    }
    return null;
  }

  function updateStats() {
    var d = state.doc && state.doc.data;
    if (!d) return;
    var att = $('[data-stat="attendance"]');
    if (att) {
      var st = attStats(d.members);
      att.innerHTML = '<span>출석 <b>' + st.o + '</b>명 · 지각 <b>' + st.late + '</b>명 · 결석 <b>' + st.abs + '</b>명</span>' +
        '<span>출석률 <b>' + st.rate + '%</b></span>';
    }
    $$('[data-stat]').forEach(function (el) {
      var k = el.getAttribute('data-stat');
      if (!k || k === 'attendance') return;
      var f = findField(k);
      if (!f || !f.sumKey) return;
      el.innerHTML = '<span>합계</span><span><b>' + money(sumRows(d[k], f.sumKey)) + '</b>원</span>';
    });
  }

  function autoGrow(el) {
    if (!el || el.tagName !== 'TEXTAREA') return;
    el.style.height = 'auto';
    el.style.height = Math.max(el.scrollHeight, 38) + 'px';
  }
  function autoGrowAll() { $$('#editor textarea').forEach(autoGrow); }

  var renderCount = 0;
  function renderEditor() {
    renderCount++;
    var ed = $('#editor');
    if (!ed) return;
    if (!state.doc) {
      ed.innerHTML = startHTML();
      setChip(state.cloudOk ? 'idle' : 'error', state.cloudOk ? '모든 기기 저장' : '오프라인');
      return;
    }
    var t = T[state.doc.template] || T.minutes;
    var d = state.doc.data;
    var html = '<div class="ed-head">' +
      '<div class="ed-crumbs"><span class="ed-badge">' + esc(t.short) + '</span>' +
      '<button type="button" class="ed-switch" id="btnSwitchTpl">양식 바꾸기</button></div>' +
      '<input class="ed-title" data-k="title" type="text" value="' + esc(d.title || '') + '" placeholder="' + esc(t.name) + ' 제목" aria-label="문서 제목">' +
      '<div class="ed-sub" id="edSub"></div>' +
      '</div>';

    html += t.groups.map(function (g, gi) {
      return '<section class="group"><h2 class="group-h"><span class="num">' + (gi + 1) + '</span>' + esc(g.title) + '</h2>' +
        '<div class="fgrid">' + g.fields.map(function (f) { return fieldHTML(f, d); }).join('') + '</div></section>';
    }).join('');

    html += '<div class="ed-foot">' +
      '<button class="btn btn--soft" type="button" data-act="dup">복제</button>' +
      '<button class="btn" type="button" data-act="print">인쇄·PDF</button>' +
      '<button class="btn btn--danger" type="button" data-act="delete">삭제</button>' +
      '</div>';

    ed.innerHTML = html;
    autoGrowAll();
    updateStats();
    updateSub();
  }

  /* ---------------- 편집기 이벤트 ---------------- */
  var previewQueued = false;
  function queuePreview() {
    if (previewQueued) return;
    previewQueued = true;
    requestAnimationFrame(function () { previewQueued = false; renderPreview(); });
  }

  function onEditorInput(e) {
    var el = e.target;
    if (!el || !el.dataset) return;
    var k = el.dataset.k;
    if (!k || !state.doc) return;
    var d = state.doc.data;

    if (el.dataset.r != null) {
      var i = Number(el.dataset.r);
      var arr = Array.isArray(d[k]) ? d[k] : (d[k] = []);
      if (!arr[i]) arr[i] = {};
      arr[i][el.dataset.c] = el.value;
    } else {
      d[k] = el.value;
    }

    if (el.tagName === 'TEXTAREA') autoGrow(el);
    if (k === 'title') { /* 목록 제목은 저장 때 반영 */ }
    updateStats();
    queuePreview();
    markDirty();
  }

  function onEditorClick(e) {
    var tgt = e.target;

    var card = tgt.closest('.tpl-card');
    if (card) { createDoc(card.getAttribute('data-tpl')); return; }

    var add = tgt.closest('[data-add]');
    if (add) {
      var f = findField(add.getAttribute('data-add'));
      if (!f || !state.doc) return;
      if (!Array.isArray(state.doc.data[f.k])) state.doc.data[f.k] = [];
      state.doc.data[f.k].push(f.newRow());
      renderEditor(); renderPreview(); markDirty();
      var box = $('[data-rows-for="' + f.k + '"]');
      var lastRow = box && box.lastElementChild;
      var focusEl = lastRow && lastRow.querySelector('input, textarea, select');
      if (focusEl) {
        focusEl.focus({ preventScroll: true });
        var pane = $('#editPane');
        var top = focusEl.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop;
        pane.scrollTo({ top: Math.max(0, top - 160), behavior: 'smooth' });
      }
      return;
    }

    var del = tgt.closest('[data-del]');
    if (del) {
      var f2 = findField(del.getAttribute('data-del'));
      var idx = Number(del.getAttribute('data-r'));
      if (!f2 || !state.doc) return;
      var arr = state.doc.data[f2.k] || [];
      arr.splice(idx, 1);
      renderEditor(); renderPreview(); markDirty();
      return;
    }

    if (tgt.closest('#btnSwitchTpl')) { openTemplatePicker('switch'); return; }

    var act = tgt.closest('[data-act]');
    if (act) {
      var a = act.getAttribute('data-act');
      if (a === 'dup') duplicateDoc();
      else if (a === 'delete') confirmDelete();
      else if (a === 'print') doPrint();
    }
  }

  /* =========================================================
     5. 오른쪽 미리보기
     ========================================================= */
  function renderPreview() {
    var sheet = $('#sheet');
    if (!sheet) return;
    if (!state.doc) {
      sheet.innerHTML = '<div class="sheet-blank"><div><strong>왼쪽에서 양식을 골라 주세요</strong>' +
        '<span>작성하는 내용이 이 자리에 실제 문서 모양으로 나타납니다.</span></div></div>';
      $('#pvKind').textContent = 'A4';
      fitSheet();
      return;
    }
    var t = T[state.doc.template] || T.minutes;
    var fn = RENDER[state.doc.template] || RENDER.minutes;
    sheet.innerHTML = fn(state.doc.data || {});
    $('#pvKind').textContent = t.short;
    fitSheet();
    updateStats();
  }

  function fitSheet() {
    var wrap = $('#sheetWrap'), sheet = $('#sheet'), fit = $('#sheetFit'), scaler = $('#sheetScaler');
    if (!wrap || !sheet || !fit || !scaler) return;
    var narrow = window.innerWidth < 980;
    var pad = narrow ? 20 : 36;
    var avail = Math.max(200, wrap.clientWidth - pad);
    var w = sheet.offsetWidth || 794;
    var scale = Math.min(1, avail / w);
    if (state.real && narrow) scale = 1;
    scaler.style.transform = 'scale(' + scale + ')';
    fit.style.width = Math.round(w * scale) + 'px';
    fit.style.height = Math.round(sheet.offsetHeight * scale) + 'px';
    var btn = $('#btnZoom');
    if (btn) {
      if (scale < 0.94) { btn.hidden = false; btn.textContent = state.real ? '맞춤' : '확대'; }
      else btn.hidden = true;
    }
  }

  /* =========================================================
     6. 문서 동작
     ========================================================= */
  function newDocObject(templateKey) {
    var t = T[templateKey] || T.minutes;
    var now = new Date().toISOString();
    return { id: uid(), title: '', template: t.key, data: t.defaults(), created_at: now, updated_at: now };
  }

  function createDoc(templateKey) {
    var doc = newDocObject(templateKey);
    state.docs.push(doc);
    openDoc(doc.id);
    markDirty();
    setMobileMode('edit');
    var ed = $('#editor');
    if (ed) ed.scrollTop = 0;
    var ti = $('.ed-title');
    if (ti) setTimeout(function () { ti.focus(); }, 60);
  }

  function openDoc(id) {
    flushDirty();
    var doc = null;
    for (var i = 0; i < state.docs.length; i++) if (state.docs[i].id === id) doc = state.docs[i];
    state.doc = doc || null;
    state.real = false;
    try { history.replaceState(null, '', doc ? '#' + doc.id : location.pathname + location.search); } catch (e) { }
    renderEditor();
    renderPreview();
    renderList();
    var chipState = 'idle';
    var chipText = '모든 기기 저장';
    if (doc && state.lastSaved[doc.id]) chipText = '저장됨 ' + hhm(state.lastSaved[doc.id]);
    setChip(chipState, chipText);
  }

  function duplicateDoc() {
    if (!state.doc) return;
    var src = state.doc;
    var copy = {
      id: uid(),
      title: (has(src.data.title) ? src.data.title : (T[src.template] || T.minutes).name) + ' (복사)',
      template: src.template,
      data: JSON.parse(JSON.stringify(src.data)),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    copy.data.title = copy.title;
    state.docs.push(copy);
    openDoc(copy.id);
    markDirty();
    toast('문서를 복제했어요');
  }

  function confirmDelete() {
    if (!state.doc) return;
    var doc = state.doc;
    var t = T[doc.template] || T.minutes;
    var name = has(doc.data.title) ? doc.data.title : t.name + ' (제목 없음)';
    openModal({
      title: '문서를 삭제할까요?',
      sub: '삭제한 문서는 목록에서 사라집니다. 잠시 동안은 되돌릴 수 있습니다.',
      body: '<div style="font-size:13.5px;font-weight:700;background:#f6f7f3;border:1px solid var(--line);border-radius:10px;padding:11px 13px">' + esc(name) + '</div>',
      actions: [
        { label: '취소', cls: '', onClick: closeModal },
        { label: '삭제', cls: 'btn--danger', onClick: function () { closeModal(); deleteDoc(doc); } }
      ]
    });
  }

  async function deleteDoc(doc) {
    state.docs = state.docs.filter(function (d) { return d.id !== doc.id; });
    delete state.dirty[doc.id];
    if (state.doc && state.doc.id === doc.id) {
      var next = visibleDocs()[0];
      state.doc = null;
      openDoc(next ? next.id : null);
    }
    renderList();
    saveCache();
    try {
      await cloudSoftDelete(doc.id);
    } catch (e) {
      console.warn('delete failed', e);
      showBanner('삭제를 클라우드에 반영하지 못했어요. 연결 후 다시 시도해 주세요.');
      return;
    }
    toast('문서를 삭제했어요', {
      label: '되돌리기',
      onClick: async function () {
        try {
          await cloudRestore(doc.id);
          doc.updated_at = new Date().toISOString();
          state.docs.push(doc);
          openDoc(doc.id);
          toast('문서를 되살렸어요');
        } catch (e) { toast('되살리지 못했어요'); }
      }
    });
  }

  function openTemplatePicker(mode) {
    var cards = TPL_ORDER.map(function (k) {
      var t = T[k];
      return '<button type="button" class="tpl-card" data-pick="' + k + '">' +
        '<span class="tc-ic">' + t.icon + '</span>' +
        '<strong>' + esc(t.name) + '</strong>' +
        '<span>' + esc(t.desc) + '</span></button>';
    }).join('');
    openModal({
      title: mode === 'switch' ? '양식 바꾸기' : '새 문서 만들기',
      sub: mode === 'switch' ? '제목·일시·장소처럼 같은 항목은 그대로 남고, 그 양식에 없는 항목은 화면에서만 숨겨집니다.' : '양식을 고르면 왼쪽에 작성 화면이 열립니다.',
      body: '<div class="tpl-cards" style="grid-template-columns:1fr 1fr">' + cards + '</div>',
      actions: [{ label: '닫기', cls: '', onClick: closeModal }],
      onReady: function (root) {
        $$('[data-pick]', root).forEach(function (btn) {
          btn.addEventListener('click', function () {
            var k = btn.getAttribute('data-pick');
            closeModal();
            if (mode === 'switch') switchTemplate(k);
            else createDoc(k);
          });
        });
      }
    });
  }

  function switchTemplate(key) {
    if (!state.doc || !T[key]) return;
    var old = state.doc.template;
    if (old === key) return;
    state.doc.template = key;
    var d = state.doc.data;
    var def = T[key].defaults();
    Object.keys(def).forEach(function (k) {
      if (d[k] == null) d[k] = def[k];
    });
    if (!has(d.title)) { /* 제목은 그대로 둡니다 */ }
    renderEditor(); renderPreview(); markDirty();
    toast(T[key].name + ' 양식으로 바꿨어요');
  }

  /* =========================================================
     7. 문서 목록 드로어
     ========================================================= */
  function renderList() {
    var docs = visibleDocs();
    var count = $('#docCount');
    if (count) count.textContent = String(docs.length);
    var list = $('#docList');
    if (!list) return;
    if (!docs.length) {
      list.innerHTML = '<div class="di-empty">아직 문서가 없어요.<br>아래 버튼으로 첫 문서를 만들어 보세요.</div>';
      return;
    }
    list.innerHTML = docs.map(function (doc) {
      var t = T[doc.template] || T.minutes;
      var title = has(doc.data && doc.data.title) ? doc.data.title : t.name + ' (제목 없음)';
      var active = state.doc && state.doc.id === doc.id ? ' active' : '';
      return '<button type="button" class="doc-item' + active + '" data-open="' + doc.id + '">' +
        '<span class="di-badge">' + esc(t.short) + '</span>' +
        '<span class="di-title">' + esc(title) + '</span>' +
        '<span class="di-date">' + esc(shortDate(doc.updated_at)) + '</span>' +
        '</button>';
    }).join('');
  }

  function openDrawer() {
    $('#drawer').classList.add('open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    $('#drawerBg').hidden = false;
    renderList();
  }
  function closeDrawer() {
    $('#drawer').classList.remove('open');
    $('#drawer').setAttribute('aria-hidden', 'true');
    $('#drawerBg').hidden = true;
  }

  /* =========================================================
     8. 모달 · 토스트 · 배너
     ========================================================= */
  var modalActions = [];
  function openModal(opts) {
    var m = $('#modal'), bg = $('#modalBg');
    modalActions = opts.actions || [];
    m.innerHTML = '<h2>' + esc(opts.title || '') + '</h2>' +
      (opts.sub ? '<p class="m-sub">' + esc(opts.sub) + '</p>' : '') +
      '<div class="m-body">' + (opts.body || '') + '</div>' +
      '<div class="m-actions">' + modalActions.map(function (a, i) {
        return '<button type="button" class="btn ' + (a.cls || '') + '" data-mi="' + i + '">' + esc(a.label) + '</button>';
      }).join('') + '</div>';
    bg.hidden = false;
    m.hidden = false;
    m.setAttribute('tabindex', '-1');
    if (opts.onReady) opts.onReady(m);
    var firstInput = m.querySelector('input, textarea');
    if (firstInput) setTimeout(function () { firstInput.focus(); if (firstInput.select) firstInput.select(); }, 50);
  }
  function closeModal() {
    $('#modalBg').hidden = true;
    $('#modal').hidden = true;
    $('#modal').innerHTML = '';
    modalActions = [];
  }

  var toastTimer = null;
  function toast(msg, action) {
    var el = $('#toast');
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button type="button">' + esc(action.label) + '</button>' : '');
    if (action) {
      el.querySelector('button').addEventListener('click', function () { hideToast(); action.onClick(); });
    }
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, action ? 8000 : 2600);
  }
  function hideToast() { $('#toast').classList.remove('show'); }

  function showBanner(text) {
    var b = $('#banner');
    b.textContent = text;
    b.hidden = false;
  }
  function hideBanner() { $('#banner').hidden = true; }

  /* =========================================================
     9. 실시간 동기화
     ========================================================= */
  function sameMoment(a, b) {
    if (!a || !b) return false;
    return Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 2000;
  }

  function applyRemoteRow(row) {
    if (row.deleted_at) { removeLocal(row.id); return; }
    var existing = null;
    for (var i = 0; i < state.docs.length; i++) if (state.docs[i].id === row.id) existing = state.docs[i];
    var isOwn = sameMoment(row.updated_at, state.lastSaved[row.id]);

    /* 내 저장이 되돌아온 메아리 — 이미 화면에 반영되어 있으니 건드리지 않는다 */
    if (existing && isOwn) return;

    if (!existing) {
      state.docs.push({ id: row.id, title: row.title, template: row.template, data: row.data || {}, created_at: row.created_at, updated_at: row.updated_at });
      renderList();
      if (!isOwn) toast('새 문서가 추가되었어요');
      return;
    }

    /* 내가 방금 저장한 메아리이거나, 이미 반영된 옛 이벤트이면 편집 중인 문서를 덮어쓰지 않는다 */
    var remoteTs = new Date(row.updated_at).getTime();
    var lastSavedTs = state.lastSaved[row.id] ? new Date(state.lastSaved[row.id]).getTime() : 0;
    var localTs = existing.updated_at ? new Date(existing.updated_at).getTime() : 0;
    if (state.doc && state.doc.id === row.id && !isOwn) {
      if (remoteTs <= Math.max(lastSavedTs, localTs)) return;
      if (state.dirty[row.id]) {
        toast('다른 기기에서 이 문서를 고쳤어요', {
          label: '불러오기',
          onClick: function () { loadRemoteIntoDoc(row); }
        });
        return;
      }
      loadRemoteIntoDoc(row);
      toast('다른 기기에서 고친 내용을 불러왔어요');
      return;
    }

    existing.updated_at = row.updated_at;
    existing.template = row.template || existing.template;
    existing.title = row.title;
    if (!state.doc || state.doc.id !== row.id) {
      existing.data = row.data || existing.data;
    }
    renderList();
  }

  function loadRemoteIntoDoc(row) {
    var doc = null;
    for (var i = 0; i < state.docs.length; i++) if (state.docs[i].id === row.id) doc = state.docs[i];
    if (!doc) return;
    doc.data = row.data || {};
    doc.template = row.template || doc.template;
    doc.updated_at = row.updated_at;
    delete state.dirty[doc.id];
    state.lastSaved[doc.id] = row.updated_at;
    if (state.doc && state.doc.id === doc.id) {
      renderEditor(); renderPreview();
      setChip('saved', '저장됨 ' + hhm(row.updated_at));
    }
    saveCache(); renderList();
  }

  function removeLocal(id) {
    state.docs = state.docs.filter(function (d) { return d.id !== id; });
    if (state.doc && state.doc.id === id) {
      state.doc = null;
      var next = visibleDocs()[0];
      openDoc(next ? next.id : null);
    }
    renderList();
  }

  function subscribe() {
    if (!sb) return;
    sb.channel('council_docs_rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, function (payload) {
        if (payload.eventType === 'DELETE') {
          if (payload.old && payload.old.id) removeLocal(payload.old.id);
          return;
        }
        if (payload.new && payload.new.id) applyRemoteRow(payload.new);
      })
      .subscribe(function (status) {
        if (status === 'SUBSCRIBED') console.log('[council-docs] realtime connected');
      });
  }

  /* =========================================================
     10. 그 밖의 UI
     ========================================================= */
  function setMobileMode(mode) {
    var split = $('#split');
    if (!split) return;
    split.dataset.mode = mode;
    state.real = false;
    $$('#segs button').forEach(function (b) {
      var on = b.dataset.mode === mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    try { localStorage.setItem('council-docs::mode', mode); } catch (e) { }
    setTimeout(fitSheet, 30);
  }

  function doPrint() {
    flushDirty();
    renderPreview();
    setTimeout(function () { window.print(); }, 120);
  }

  function renameModal() {
    if (!state.doc) return;
    var t = T[state.doc.template] || T.minutes;
    var cur = state.doc.data.title || '';
    openModal({
      title: '문서 이름 바꾸기',
      sub: '목록과 문서 제목에 함께 반영됩니다.',
      body: '<input id="renameInput" type="text" value="' + esc(cur) + '" placeholder="' + esc(t.name) + ' 제목" style="font-size:15px;font-weight:700;padding:11px 13px">',
      actions: [
        { label: '취소', cls: '', onClick: closeModal },
        { label: '저장', cls: 'btn--primary', onClick: function () { applyRename(); } }
      ],
      onReady: function (root) {
        var input = $('#renameInput', root);
        input.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); applyRename(); }
        });
      }
    });
  }
  function applyRename() {
    var input = $('#renameInput');
    if (!input || !state.doc) return;
    state.doc.data.title = input.value;
    closeModal();
    renderEditor(); renderPreview(); markDirty();
    toast('이름을 바꿨어요');
  }

  function bindUI() {
    var editor = $('#editor');
    editor.addEventListener('input', onEditorInput);
    editor.addEventListener('change', onEditorInput);
    editor.addEventListener('click', onEditorClick);

    $('#btnList').addEventListener('click', openDrawer);
    $('#btnCloseDrawer').addEventListener('click', closeDrawer);
    $('#drawerBg').addEventListener('click', closeDrawer);
    $('#btnNew').addEventListener('click', function () { openTemplatePicker('new'); });
    $('#btnNew2').addEventListener('click', function () { closeDrawer(); openTemplatePicker('new'); });
    $('#btnPrint').addEventListener('click', doPrint);
    $('#btnZoom').addEventListener('click', function () { state.real = !state.real; fitSheet(); });

    $('#docList').addEventListener('click', function (e) {
      var item = e.target.closest('[data-open]');
      if (!item) return;
      openDoc(item.getAttribute('data-open'));
      closeDrawer();
    });

    var more = $('#moreMenu'), moreBtn = $('#btnMore');
    moreBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = more.hidden;
      more.hidden = !open;
      moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (!more.hidden && !e.target.closest('#moreMenu') && !e.target.closest('#btnMore')) {
        more.hidden = true;
        moreBtn.setAttribute('aria-expanded', 'false');
      }
    });
    more.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      more.hidden = true;
      moreBtn.setAttribute('aria-expanded', 'false');
      if (!state.doc) { toast('먼저 문서를 만들거나 열어 주세요'); return; }
      var a = b.getAttribute('data-act');
      if (a === 'rename') renameModal();
      else if (a === 'dup') duplicateDoc();
      else if (a === 'switch') openTemplatePicker('switch');
      else if (a === 'print') doPrint();
      else if (a === 'delete') confirmDelete();
    });

    $('#segs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]');
      if (!b) return;
      setMobileMode(b.dataset.mode);
    });

    $('#modalBg').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mi]');
      if (!b) return;
      var a = modalActions[Number(b.getAttribute('data-mi'))];
      if (a && a.onClick) a.onClick();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('#modal').hidden) closeModal();
        else if ($('#drawer').classList.contains('open')) closeDrawer();
        else if (!$('#moreMenu').hidden) { $('#moreMenu').hidden = true; }
      }
    });

    window.addEventListener('resize', function () { fitSheet(); });
    window.addEventListener('orientationchange', function () { setTimeout(fitSheet, 200); });
    window.addEventListener('online', function () {
      hideBanner();
      flushDirty();
    });
    window.addEventListener('offline', function () {
      if (Object.keys(state.dirty).length) showBanner('오프라인 상태예요. 연결되면 자동으로 저장합니다.');
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushDirty();
    });
    window.addEventListener('beforeunload', function () {
      if (Object.keys(state.dirty).length) { try { flushDirty(); } catch (e) { } }
    });
    window.addEventListener('hashchange', function () {
      var id = location.hash.replace(/^#/, '');
      if (id && (!state.doc || state.doc.id !== id)) openDoc(id);
    });
  }

  /* =========================================================
     11. 부팅
     ========================================================= */
  async function ensureSession() {
    try {
      var s = await sb.auth.getSession();
      if (s && s.data && s.data.session) return;
      var r = await sb.auth.signInAnonymously();
      if (r.error) console.warn('anonymous sign-in:', r.error.message);
    } catch (e) {
      console.warn('session:', e);
    }
  }

  async function boot() {
    bindUI();

    var cached = loadCache();
    if (cached && cached.docs.length) {
      state.docs = cached.docs;
    }

    var savedMode = null;
    try { savedMode = localStorage.getItem('council-docs::mode'); } catch (e) { }
    if (window.innerWidth < 980) setMobileMode(savedMode || 'edit');
    else setMobileMode('split');

    if (!window.supabase || !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY) {
      state.cloudOk = false;
      showBanner('클라우드 설정을 읽지 못해 이 기기에만 저장됩니다.');
      startFromState();
      return;
    }

    try {
      sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
      });
    } catch (e) {
      console.warn(e);
      state.cloudOk = false;
      startFromState();
      return;
    }

    startFromState();
    setChip('idle', '불러오는 중');

    try {
      await ensureSession();
      var rows = await cloudList();
      state.docs = rows;
      state.lastSaved = {};
      rows.forEach(function (r) { state.lastSaved[r.id] = r.updated_at; });
      state.cloudOk = true;
      hideBanner();
      saveCache();
      startFromState(true);
      subscribe();
      state.ready = true;
    } catch (e) {
      console.warn('load failed', e);
      state.cloudOk = false;
      showBanner(cached
        ? '불러오지 못해 이 기기에 저장된 문서를 보여드리고 있어요.'
        : '문서함을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
      setChip('error', '오프라인');
    }
  }

  function startFromState(keepCurrent) {
    var wantId = location.hash.replace(/^#/, '');
    var currentId = keepCurrent && state.doc ? state.doc.id : null;
    var target = null;
    if (currentId) target = currentId;
    else if (wantId) target = wantId;
    else if (state.docs.length) target = visibleDocs()[0].id;

    if (target && state.docs.some(function (d) { return d.id === target; })) {
      state.doc = null;
      openDoc(target);
    } else {
      state.doc = null;
      renderEditor();
      renderPreview();
      renderList();
    }
  }

  /* ---------------- 시작 ---------------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__council = { state: state, T: T, renders: function(){ return renderCount; } };
})();
