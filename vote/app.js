/* =========================================================
   2027년 자치회 임원 선거 투표
   - 로그인 없이 링크로 참여
   - 1인 1표: vote_participants(해시) / 무기명: vote_ballots(후보만)
   ========================================================= */
(function () {
  "use strict";

  const CFG = window.VOTE_CONFIG || {};
  const POS_DEFAULT = CFG.DEFAULT_POSITIONS || ["회장", "부회장", "서기", "회계"];
  const STATUS = {
    upcoming: { label: "투표 예정", cls: "upcoming" },
    open: { label: "투표 진행중", cls: "open" },
    closed: { label: "투표 종료", cls: "closed" }
  };
  const SALT = "vote2027";

  const sb = window.supabase && CFG.SUPABASE_URL
    ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY)
    : null;

  const app = document.getElementById("app");
  const toastEl = document.getElementById("toast");

  const state = {
    view: "home",
    loading: true,
    dbError: null,
    settings: null,
    candidates: [],
    ballot: { step: 1, name: "", code: "", picks: {} },
    check: { done: false, found: false, at: null, name: "" },
    lastVote: { at: null },
    already: { at: null },
    admin: { authed: false, tab: "settings", results: null, busy: false },
    busy: false,
    channel: null
  };

  /* ---------------------------------------------------------
     유틸
     --------------------------------------------------------- */
  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));

  let toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  async function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.prototype.map.call(new Uint8Array(buf), (b) =>
        b.toString(16).padStart(2, "0")).join("");
    }
    // 아주 오래된 브라우저용(비보안 컨텍스트) 대체 해시
    let h1 = 0x811c9dc5, h2 = 0x1000193;
    for (let i = 0; i < text.length; i++) {
      h1 = (h1 ^ text.charCodeAt(i)) * 16777619 >>> 0;
      h2 = (h2 + text.charCodeAt(i) * (i + 7)) >>> 0;
    }
    return ("fb" + h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).repeat(2);
  }

  function voterHash(name, code) {
    const n = String(name || "").replace(/\s+/g, "").trim();
    const c = String(code || "").replace(/\s+/g, "").trim();
    return sha256Hex(SALT + "|" + n + "|" + c);
  }

  /** KST 기준 표시: 2027년 3월 10일 09:00 */
  function fmtKST(iso, withTime) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    const p = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {});
    const base = `${p.year}년 ${Number(p.month)}월 ${Number(p.day)}일`;
    if (withTime === false) return base;
    return `${base} ${String(p.hour === "24" ? "00" : p.hour).padStart(2, "0")}:${p.minute}`;
  }

  /** datetime-local 값(한국 시간 기준) → ISO */
  function localToISO(v) {
    if (!v) return null;
    return new Date(v + ":00+09:00").toISOString();
  }
  /** ISO → datetime-local 값(한국 시간 기준) */
  function isoToLocal(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const p = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(d).reduce((a, x) => (a[x.type] = x.value, a), {});
    const hh = p.hour === "24" ? "00" : p.hour;
    return `${p.year}-${p.month}-${p.day}T${hh}:${p.minute}`;
  }
  function nowStamp() { return fmtKST(new Date().toISOString()); }

  /* ---------------------------------------------------------
     아이콘
     --------------------------------------------------------- */
  const ICON = {
    seal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9.4" stroke-width="1.5" stroke-dasharray="2.4 2.1"/>
      <rect x="7.6" y="7.6" width="8.8" height="8.8" rx="2.4" stroke-width="1.5"/>
      <path d="M10.1 12.1l1.4 1.4 2.5-2.7" stroke-width="1.8"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.6"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>`,
    unlock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.6"/><path d="M8 10.5V8a4 4 0 0 1 7.6-1.7"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.8"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4.5 12.6l4.6 4.6L19.5 6.8"/></svg>`,
    back: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M14.5 5.5L8 12l6.5 6.5"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 7h14M9.5 7V5.2h5V7M7.5 7l.8 12.2h7.4L16.5 7"/></svg>`,
    user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="8.4" r="3.6"/><path d="M4.8 19.4c1.3-3.4 4-5 7.2-5s5.9 1.6 7.2 5"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 3.4l7 2.6v5.6c0 4.4-2.9 7.6-7 9-4.1-1.4-7-4.6-7-9V6z"/><path d="M9.2 12.1l2 2 3.6-4"/></svg>`
  };

  function statusIcon(key) {
    if (key === "open") return ICON.unlock;
    if (key === "upcoming") return ICON.clock;
    return ICON.lock;
  }

  /* ---------------------------------------------------------
     데이터
     --------------------------------------------------------- */
  function isMissingTable(err) {
    if (!err) return false;
    const code = err.code || "";
    const msg = (err.message || "") + " " + (err.details || "");
    return code === "42P01" || code === "PGRST205" || code === "42883" ||
      /does not exist|schema cache|Could not find the table|Could not find the function/i.test(msg);
  }

  async function loadSettings() {
    const { data, error } = await sb.from("vote_settings").select("*").eq("id", "current").maybeSingle();
    if (error) throw error;
    if (!data) {
      const ins = await sb.from("vote_settings").insert({ id: "current" }).select("*").maybeSingle();
      if (ins.error) throw ins.error;
      state.settings = normalizeSettings(ins.data);
      return;
    }
    state.settings = normalizeSettings(data);
  }

  function normalizeSettings(s) {
    const o = Object.assign({}, s || {});
    o.status = STATUS[o.status] ? o.status : "open";
    o.positions = Array.isArray(o.positions) && o.positions.length ? o.positions : POS_DEFAULT.slice();
    o.election_title = o.election_title || "2027년 자치회\n임원 선거 안내";
    o.committee_label = o.committee_label || "2027년 자치회 선거관리위원회";
    return o;
  }

  async function loadCandidates() {
    const { data, error } = await sb.from("vote_candidates").select("*")
      .order("position").order("sort_order").order("created_at");
    if (error) throw error;
    const posIdx = (p) => {
      const i = state.settings.positions.indexOf(p);
      return i < 0 ? 99 : i;
    };
    state.candidates = (data || []).slice().sort((a, b) => {
      const d = posIdx(a.position) - posIdx(b.position);
      if (d) return d;
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return String(a.created_at).localeCompare(String(b.created_at));
    });
  }

  async function loadResults() {
    const [b, p] = await Promise.all([
      sb.from("vote_ballots").select("position,candidate_id,choice"),
      sb.from("vote_participants").select("voter_hash", { count: "exact", head: true })
    ]);
    if (b.error) throw b.error;
    const counts = {};
    (b.data || []).forEach((row) => {
      counts[row.position] = counts[row.position] || {};
      const key = row.choice === "abstain" ? "__abstain" : (row.candidate_id || "__abstain");
      counts[row.position][key] = (counts[row.position][key] || 0) + 1;
    });
    return { ballotCount: (b.data || []).length, voters: p.count || 0, counts };
  }

  async function bootstrap() {
    if (!sb) {
      state.loading = false;
      state.dbError = { message: "Supabase 라이브러리를 불러오지 못했습니다." };
      render();
      return;
    }
    try {
      await loadSettings();
      await loadCandidates();
      state.dbError = null;
    } catch (err) {
      state.dbError = isMissingTable(err)
        ? { missing: true, message: "선거 데이터베이스가 아직 준비되지 않았습니다." }
        : { message: (err && err.message) || "데이터를 불러오지 못했습니다." };
    }
    state.loading = false;
    if (state.settings && state.settings.results_public) {
      await refreshResults();
    }
    render();
  }

  /* ---------------------------------------------------------
     라우팅
     --------------------------------------------------------- */
  function go(view) {
    if (view === "vote" && !["vote", "review", "done"].includes(state.view)) {
      state.ballot = { step: 1, name: state.ballot.name, code: state.ballot.code, picks: {} };
    }
    state.view = view;
    render();
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  /* ---------------------------------------------------------
     렌더
     --------------------------------------------------------- */
  function render() {
    if (state.loading) {
      app.innerHTML = `<div class="boot"><span class="spinner"></span></div>`;
      return;
    }
    if (state.dbError) { app.innerHTML = renderDbError(); return; }
    switch (state.view) {
      case "check": app.innerHTML = renderCheck(); break;
      case "vote": app.innerHTML = renderVote(); break;
      case "review": app.innerHTML = renderReview(); break;
      case "done": app.innerHTML = renderDone(); break;
      case "already": app.innerHTML = renderAlready(); break;
      case "admin": app.innerHTML = renderAdmin(); break;
      case "adminPin": app.innerHTML = renderAdminPin(); break;
      default: app.innerHTML = renderHome();
    }
  }

  function topbarHome() {
    const s = state.settings;
    const short = String(s.election_title || "").replace(/\n+/g, " ").replace(/\s*안내\s*$/, "").trim()
      || "2027년 자치회 임원 선거";
    return `<header class="topbar">
      <h1>${esc(short)}</h1>
      <button class="btn-top" data-a="go" data-view="check">투표 완료 확인</button>
    </header>`;
  }

  function topbarBack(title) {
    return `<header class="topbar with-back">
      <button class="icon-btn" data-a="back" aria-label="뒤로">${ICON.back}</button>
      <div class="bar-title">${esc(title)}</div>
    </header>`;
  }

  function renderDbError() {
    const missing = state.dbError.missing;
    return `${topbarHome()}
    <main class="main">
      <section class="card" style="margin-top:0">
        <h2 class="card-title">${missing ? "선거 데이터베이스 준비 중" : "연결에 문제가 있습니다"}</h2>
        <p class="card-sub">${missing
          ? "투표 표(vote_settings·vote_candidates·vote_participants·vote_ballots)가 아직 만들어지지 않았습니다. 선거관리위원회에서 표를 만든 뒤 다시 열어 주세요."
          : esc(state.dbError.message)}</p>
        <div style="margin-top:16px">
          <button class="btn btn-ghost" data-a="reload">다시 시도</button>
        </div>
      </section>
    </main>`;
  }

  function renderHome() {
    const s = state.settings;
    const st = STATUS[s.status];
    const titleHtml = esc(s.election_title).replace(/\n/g, "<br>");
    const rows = [
      ["투표 시작 일시", fmtKST(s.start_at)],
      ["투표 종료 일시", fmtKST(s.end_at)],
      ["선출 직책", s.positions.join(" · ")],
      ["투표 보안 원칙", "1인 1표 · 무기명 분리 저장"]
    ];
    const canVote = s.status === "open";

    return `${topbarHome()}
    <main class="main">
      <section class="hero">
        <div class="hero-head">
          <div class="hero-badge">${ICON.seal}</div>
          <p class="hero-org">${esc(s.committee_label)}</p>
          <h2 class="hero-title">${titleHtml}</h2>
          <span class="status-pill is-${st.cls}">${statusIcon(s.status)}${st.label}</span>
        </div>
        <div class="hero-info">
          ${rows.map((r) => `<div class="info-row"><div class="k">${r[0]}</div><div class="v">${esc(r[1])}</div></div>`).join("")}
        </div>
        <div class="hero-actions">
          <button class="btn btn-primary" data-a="vote-start" ${canVote ? "" : "disabled"}>
            ${canVote ? "투표하기" : st.label}
          </button>
          <p class="hero-note">${canVote
            ? "이름과 참여코드로 본인 확인 후 투표합니다.<br>선택한 후보는 참여 기록과 분리해 저장됩니다."
            : s.status === "upcoming"
              ? `${esc(fmtKST(s.start_at))}부터 투표할 수 있습니다.`
              : "투표가 마감되었습니다. 참여 여부는 ‘투표 완료 확인’에서 볼 수 있습니다."}</p>
        </div>
      </section>
      ${renderPublicResults()}
      <div class="foot">
        <button data-a="go" data-view="admin">선거관리위원회 관리</button>
        <div class="copy">2027년 자치회 선거관리위원회</div>
      </div>
    </main>`;
  }

  function renderPublicResults() {
    const s = state.settings;
    if (!s.results_public) return "";
    const r = state.admin.results;
    if (!r) return `<section class="card"><h2 class="card-title">개표 결과</h2>
      <p class="card-sub">결과를 불러오는 중입니다.</p></section>`;
    return `<section class="card">
      <div class="admin-head">
        <div>
          <h2 class="card-title">개표 결과</h2>
          <p class="card-sub">총 투표자 <b>${r.voters}</b>명</p>
        </div>
        <span class="chip">공개 중</span>
      </div>
      ${s.positions.map((pos) => {
        const lines = resultLines(pos, r.counts[pos] || {});
        const total = lines.reduce((a, x) => a + x.count, 0);
        return `<div class="result-set">
          <div class="result-name">${esc(pos)} <span>${total}표</span></div>
          ${lines.map((l, i) => `<div class="bar-row">
            <span class="nm">${esc(l.name)}</span><span class="ct">${l.count}표 · ${total ? Math.round(l.count / total * 100) : 0}%</span>
            <div class="bar"><i class="${i % 2 ? "alt" : ""}" style="width:${total ? Math.round(l.count / total * 100) : 0}%"></i></div>
          </div>`).join("")}
        </div>`;
      }).join("")}
    </section>`;
  }

  function resultLines(position, counts) {
    const lines = state.candidates.filter((c) => c.position === position)
      .map((c) => ({ name: c.name, count: counts[c.id] || 0 }));
    lines.sort((a, b) => b.count - a.count);
    if (counts.__abstain) lines.push({ name: "기권", count: counts.__abstain });
    return lines;
  }

  /* ---------- 투표 ---------- */
  function renderVote() {
    const step = state.ballot.step;
    const steps = `<div class="steps">
      <i class="${step >= 1 ? "on" : ""}"></i><i class="${step >= 2 ? "on" : ""}"></i><i></i>
    </div>`;
    if (step === 1) {
      const b = state.ballot;
      return `${topbarBack("투표하기")}
      <main class="main tight">
        ${steps}
        <h2 class="step-lead">본인 확인</h2>
        <p class="step-desc">한 사람이 한 번만 투표할 수 있도록 이름과 참여코드를 입력해 주세요. 입력값은 참여 여부를 확인하는 해시로만 저장되고, 어느 후보를 골랐는지와는 분리됩니다.</p>
        <div class="card" style="margin-top:0">
          <div class="field">
            <label for="v-name">이름</label>
            <input class="input" id="v-name" name="name" autocomplete="off" autocapitalize="off"
              placeholder="예: 김하늘" value="${esc(b.name)}">
          </div>
          <div class="field">
            <label for="v-code">참여코드</label>
            <input class="input code" id="v-code" name="code" inputmode="numeric" maxlength="12"
              autocomplete="off" placeholder="생년월일 6자리" value="${esc(b.code)}">
            <span class="hint">생년월일 6자리(예: 130315) 또는 선거관리위원회가 알려 준 참여코드</span>
          </div>
        </div>
      </main>
      <div class="bottom-bar">
        <button class="btn btn-primary" data-a="step-next">다음</button>
      </div>`;
    }

    // step 2: 후보 선택
    const picks = state.ballot.picks;
    const blocks = state.settings.positions.map((pos, i) => {
      const cands = state.candidates.filter((c) => c.position === pos);
      const picked = picks[pos];
      const opts = cands.map((c) => `<button class="opt ${picked && picked.candidate_id === c.id ? "chosen" : ""}"
          data-a="pick" data-pos="${esc(pos)}" data-cid="${esc(c.id)}" data-choice="candidate">
          <span class="dot">${ICON.check}</span>
          <span class="txt"><span class="nm">${esc(c.name)}</span>
          ${c.bio ? `<span class="bio">${esc(c.bio)}</span>` : ""}</span>
        </button>`).join("");
      const abstain = `<button class="opt abstain ${picked && picked.choice === "abstain" ? "chosen" : ""}"
          data-a="pick" data-pos="${esc(pos)}" data-cid="" data-choice="abstain">
          <span class="dot">${ICON.check}</span>
          <span class="txt"><span class="nm">기권</span><span class="bio">이 직책은 선택하지 않습니다</span></span>
        </button>`;
      return `<div class="pos-block">
        <div class="pos-head"><span class="idx">${i + 1}</span><h3>${esc(pos)}</h3>
          <span class="cnt">${picked ? (picked.choice === "abstain" ? "기권" : "선택 완료") : "1명 선택"}</span></div>
        ${cands.length ? opts : ""}${abstain}
      </div>`;
    }).join("");

    return `${topbarBack("투표하기")}
    <main class="main tight">
      ${steps}
      <h2 class="step-lead">직책별 후보 선택</h2>
      <p class="step-desc">직책마다 1명을 선택하거나 기권할 수 있습니다. 제출 전에 다시 확인할 수 있습니다.</p>
      ${blocks}
    </main>
    <div class="bottom-bar">
      <button class="btn btn-ghost" style="flex:0 0 96px" data-a="step-prev">이전</button>
      <button class="btn btn-primary" data-a="to-review">최종 확인</button>
    </div>`;
  }

  function renderReview() {
    const b = state.ballot;
    const s = state.settings;
    const rows = s.positions.map((pos) => {
      const p = b.picks[pos] || {};
      let label = "기권";
      if (p.choice === "candidate") {
        const c = state.candidates.find((x) => x.id === p.candidate_id);
        label = c ? c.name : "선택 없음";
      }
      return `<div class="s-row"><span class="s-k">${esc(pos)}</span>
        <span class="s-v ${p.choice === "abstain" ? "muted" : ""}">${esc(label)}</span></div>`;
    }).join("");

    return `${topbarBack("투표 확인")}
    <main class="main tight">
      <div class="steps"><i class="on"></i><i class="on"></i><i></i></div>
      <h2 class="step-lead">이대로 제출할까요?</h2>
      <p class="step-desc">제출하면 되돌릴 수 없고, 한 사람은 한 번만 투표할 수 있습니다.</p>
      <div class="summary">${rows}</div>
      <div class="card" style="margin-top:14px">
        <h3 class="card-title" style="display:flex;align-items:center;gap:7px">
          <span style="width:18px;height:18px;display:inline-flex;color:#0F2747">${ICON.shield}</span>
          무기명 분리 저장</h3>
        <p class="card-sub">‘누가 투표했는지’와 ‘무엇을 선택했는지’를 서로 다른 표에 따로 저장합니다. 그래서 선거관리위원회도 누가 누구를 뽑았는지 알 수 없습니다.</p>
      </div>
    </main>
    <div class="bottom-bar">
      <button class="btn btn-ghost" style="flex:0 0 96px" data-a="step-prev">다시 선택</button>
      <button class="btn btn-primary" data-a="submit" ${state.busy ? "disabled" : ""}>${state.busy ? "제출 중…" : "제출하기"}</button>
    </div>`;
  }

  function renderDone() {
    return `${topbarBack("투표 완료")}
    <main class="main">
      <div class="center-wrap">
        <div class="done-badge">${ICON.check}</div>
        <h2 class="done-title">투표를 마쳤습니다</h2>
        <p class="done-desc">소중한 한 표가 기록되었습니다. 선택한 내용은 무기명으로 따로 저장되어 누구도 확인할 수 없습니다.</p>
        <div class="stamp">${ICON.clock}${esc(state.lastVote.at || nowStamp())}</div>
      </div>
      <div class="card" style="margin-top:26px">
        <p class="card-sub">참여 여부는 첫 화면 오른쪽 위 <b>투표 완료 확인</b>에서 이름과 참여코드로 다시 볼 수 있습니다. 선택한 후보는 표시되지 않습니다.</p>
      </div>
      <div style="margin-top:16px">
        <button class="btn btn-primary" data-a="go" data-view="home">첫 화면으로</button>
      </div>
    </main>`;
  }

  function renderAlready() {
    return `${topbarBack("투표 완료 확인")}
    <main class="main">
      <div class="center-wrap">
        <div class="done-badge warn">${ICON.lock}</div>
        <h2 class="done-title">이미 투표하셨습니다</h2>
        <p class="done-desc">한 사람은 한 번만 투표할 수 있습니다. 참여 기록은 아래와 같습니다.</p>
        ${state.already.at ? `<div class="stamp">${ICON.clock}${esc(state.already.at)}</div>` : ""}
      </div>
      <div style="margin-top:26px">
        <button class="btn btn-primary" data-a="go" data-view="home">첫 화면으로</button>
      </div>
    </main>`;
  }

  /* ---------- 투표 완료 확인 ---------- */
  function renderCheck() {
    const c = state.check;
    const result = c.done ? (c.found
      ? `<div class="card" style="margin-top:16px;text-align:center">
          <div class="done-badge" style="width:56px;height:56px;margin:2px auto 12px">${ICON.check}</div>
          <h3 class="card-title">투표를 마친 기록이 있습니다</h3>
          <p class="card-sub" style="margin-top:6px"><b>${esc(c.name)}</b> 님은 아래 시각에 투표했습니다.</p>
          <div class="stamp" style="margin-top:14px">${ICON.clock}${esc(c.at || "-")}</div>
        </div>`
      : `<div class="card" style="margin-top:16px;text-align:center">
          <div class="done-badge info" style="width:56px;height:56px;margin:2px auto 12px">${ICON.user}</div>
          <h3 class="card-title">참여 기록이 없습니다</h3>
          <p class="card-sub" style="margin-top:6px">이름과 참여코드를 다시 확인해 주세요. 아직 투표하지 않았다면 첫 화면에서 투표할 수 있습니다.</p>
        </div>`) : "";

    return `${topbarBack("투표 완료 확인")}
    <main class="main tight">
      <h2 class="step-lead">내 참여 기록 확인</h2>
      <p class="step-desc">이름과 참여코드로 <b>참여 여부와 투표 완료 시각</b>만 확인합니다. 어느 후보를 선택했는지는 저장 위치가 달라 이 화면에서도, 관리자 화면에서도 볼 수 없습니다.</p>
      <div class="card" style="margin-top:0">
        <div class="field">
          <label for="c-name">이름</label>
          <input class="input" id="c-name" autocomplete="off" placeholder="예: 김하늘" value="${esc(c.name || state.ballot.name)}">
        </div>
        <div class="field">
          <label for="c-code">참여코드</label>
          <input class="input code" id="c-code" inputmode="numeric" maxlength="12" autocomplete="off"
            placeholder="생년월일 6자리" value="${esc(state.ballot.code)}">
        </div>
        <div style="margin-top:18px">
          <button class="btn btn-primary" data-a="check-lookup">${state.busy ? "확인 중…" : "확인하기"}</button>
        </div>
      </div>
      ${result}
    </main>`;
  }

  /* ---------- 관리자 ---------- */
  function renderAdminPin() {
    return `${topbarBack("선거관리위원회")}
    <main class="main">
      <div class="center-wrap" style="padding-top:22px">
        <div class="done-badge info">${ICON.shield}</div>
        <h2 class="done-title" style="font-size:20px">관리자 PIN</h2>
        <p class="done-desc">선거관리위원회만 들어갈 수 있습니다.<br>기본 PIN은 <b>2027</b>이며 관리 화면에서 바꿀 수 있습니다.</p>
      </div>
      <div class="card" style="margin-top:22px">
        <input class="input code" id="pin" type="password" inputmode="numeric" maxlength="8"
          autocomplete="off" placeholder="PIN" style="text-align:center;font-size:22px;height:58px">
        <div style="margin-top:14px">
          <button class="btn btn-primary" data-a="admin-login">들어가기</button>
        </div>
      </div>
    </main>`;
  }

  function renderAdmin() {
    if (!state.admin.authed) return renderAdminPin();
    const s = state.settings;
    const st = STATUS[s.status];
    const tabs = [
      ["settings", "선거 설정"],
      ["candidates", "후보 관리"],
      ["results", "개표 결과"],
      ["data", "데이터"]
    ];
    let body = "";
    if (state.admin.tab === "settings") body = adminSettings();
    else if (state.admin.tab === "candidates") body = adminCandidates();
    else if (state.admin.tab === "results") body = adminResults();
    else body = adminData();

    return `<header class="topbar with-back">
      <button class="icon-btn" data-a="go" data-view="home" aria-label="첫 화면">${ICON.back}</button>
      <div class="bar-title">선거관리위원회</div>
      <div style="margin-left:auto;display:flex;align-items:center;gap:8px">
        <span class="chip ${st.cls}">${st.label}</span>
        <button class="btn btn-sm" style="background:#F1F4F9;color:#46536A" data-a="admin-logout">나가기</button>
      </div>
    </header>
    <main class="main tight">
      <div class="tabs">
        ${tabs.map(([k, label]) => `<button class="${state.admin.tab === k ? "on" : ""}" data-a="admin-tab" data-tab="${k}">${label}</button>`).join("")}
      </div>
      ${body}
    </main>`;
  }

  function adminSettings() {
    const s = state.settings;
    return `<section class="card" style="margin-top:0">
      <div class="field">
        <label for="s-title">선거 제목</label>
        <textarea class="input textarea" id="s-title" rows="2">${esc(s.election_title)}</textarea>
        <span class="hint">줄을 바꾸면 첫 화면 제목도 그대로 두 줄로 표시됩니다.</span>
      </div>
      <div class="field">
        <label for="s-org">선거관리위원회 표기</label>
        <input class="input" id="s-org" value="${esc(s.committee_label)}">
      </div>
      <div class="field">
        <label for="s-status">선거 상태</label>
        <select class="select" id="s-status">
          <option value="upcoming" ${s.status === "upcoming" ? "selected" : ""}>투표 예정</option>
          <option value="open" ${s.status === "open" ? "selected" : ""}>투표 진행중</option>
          <option value="closed" ${s.status === "closed" ? "selected" : ""}>투표 종료</option>
        </select>
        <span class="hint">상태만 바꾸면 바로 반영됩니다. 일시와 관계없이 ‘투표 진행중’일 때 투표할 수 있습니다.</span>
      </div>
      <div class="field">
        <label for="s-start">투표 시작 일시 (한국 시간)</label>
        <input class="input" type="datetime-local" id="s-start" value="${isoToLocal(s.start_at)}">
      </div>
      <div class="field">
        <label for="s-end">투표 종료 일시 (한국 시간)</label>
        <input class="input" type="datetime-local" id="s-end" value="${isoToLocal(s.end_at)}">
      </div>
      <div class="switch-row">
        <div><div class="t">결과 공개</div><div class="d">켜면 첫 화면에 개표 결과가 표시됩니다.</div></div>
        <button class="switch ${s.results_public ? "on" : ""}" data-a="toggle-results" aria-label="결과 공개"></button>
      </div>
      <div style="margin-top:16px">
        <button class="btn btn-primary" data-a="admin-save" ${state.admin.busy ? "disabled" : ""}>${state.admin.busy ? "저장 중…" : "설정 저장"}</button>
      </div>
    </section>
    <section class="card">
      <h3 class="card-title">관리자 PIN 변경</h3>
      <p class="card-sub">지금 쓰는 PIN을 새 PIN으로 바꿉니다.</p>
      <div class="field">
        <label for="s-pin">새 PIN (숫자 4~8자리)</label>
        <input class="input code" id="s-pin" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="예: 2027">
      </div>
      <div style="margin-top:14px">
        <button class="btn btn-ghost" data-a="pin-save">PIN 바꾸기</button>
      </div>
      <p class="admin-tip">알아두실 점: 링크를 아는 사람은 관리자 화면의 PIN 입력까지 시도할 수 있습니다. PIN은 선거관리위원회끼리만 공유해 주세요.</p>
    </section>`;
  }

  function adminCandidates() {
    const s = state.settings;
    return `<section class="card" style="margin-top:0">
      <div class="admin-head">
        <div><h3 class="card-title">후보자 관리</h3>
        <p class="card-sub">직책별 후보를 추가·수정·삭제합니다.</p></div>
      </div>
      ${s.positions.map((pos) => {
        const cands = state.candidates.filter((c) => c.position === pos);
        return `<div class="pos-block" style="margin-top:20px">
          <div class="pos-head"><h3>${esc(pos)}</h3><span class="cnt">${cands.length}명</span></div>
          ${cands.map((c) => `<div class="cand-row">
            <div class="inputs">
              <input class="input" data-cand-name="${esc(c.id)}" value="${esc(c.name)}" aria-label="${esc(pos)} 후보 이름">
              <input class="input bio" data-cand-bio="${esc(c.id)}" value="${esc(c.bio)}" placeholder="소개 (선택)" aria-label="${esc(pos)} 후보 소개">
            </div>
            <button class="mini-del" data-a="cand-del" data-id="${esc(c.id)}" aria-label="삭제">${ICON.trash}</button>
          </div>`).join("")}
          <div class="add-row">
            <input class="input" data-add-name="${esc(pos)}" placeholder="새 후보 이름" aria-label="${esc(pos)} 새 후보 이름">
            <button class="btn btn-sm btn-primary" data-a="cand-add" data-pos="${esc(pos)}">추가</button>
          </div>
        </div>`;
      }).join("")}
      <div style="margin-top:22px">
        <button class="btn btn-ghost" data-a="cand-save">이름·소개 저장</button>
      </div>
      <div style="margin-top:10px">
        <button class="btn btn-ghost" data-a="sample-reset">샘플 후보 2명씩으로 초기화</button>
      </div>
      <p class="admin-tip">샘플 초기화는 지금 후보를 모두 지우고 직책별 예시 후보 2명을 다시 넣습니다. 실제 선거 전에 실제 후보로 바꿔 주세요.</p>
    </section>`;
  }

  function adminResults() {
    const r = state.admin.results;
    if (!r) return `<section class="card" style="margin-top:0"><p class="card-sub">결과를 불러오는 중입니다.</p></section>`;
    return `<section class="card" style="margin-top:0">
      <div class="stat-grid">
        <div class="stat"><div class="num">${r.voters}</div><div class="lab">총 투표자</div></div>
        <div class="stat"><div class="num">${r.ballotCount}</div><div class="lab">저장된 선택 수</div></div>
      </div>
      ${state.settings.positions.map((pos) => {
        const lines = resultLines(pos, r.counts[pos] || {});
        const total = lines.reduce((a, x) => a + x.count, 0);
        return `<div class="result-set">
          <div class="result-name">${esc(pos)} <span>${total}표</span></div>
          ${lines.length ? lines.map((l, i) => `<div class="bar-row">
            <span class="nm">${esc(l.name)}</span>
            <span class="ct">${l.count}표 · ${total ? Math.round(l.count / total * 100) : 0}%</span>
            <div class="bar"><i class="${i % 2 ? "alt" : ""}" style="width:${total ? Math.round(l.count / total * 100) : 0}%"></i></div>
          </div>`).join("") : `<p class="card-sub">후보가 없습니다.</p>`}
        </div>`;
      }).join("")}
      <div style="margin-top:20px">
        <button class="btn btn-ghost" data-a="results-reload">새로고침</button>
      </div>
      <p class="admin-tip">투표가 들어오면 새로고침 없이 자동으로 갱신됩니다.</p>
    </section>`;
  }

  function adminData() {
    const s = state.settings;
    return `<section class="card" style="margin-top:0">
      <h3 class="card-title">테스트 투표 데이터 초기화</h3>
      <p class="card-sub">연습용으로 넣은 참여 기록과 투표지를 모두 지우고 <b>0명</b>부터 다시 시작합니다. 후보자와 선거 설정은 그대로 남습니다.</p>
      <div style="margin-top:16px">
        <button class="btn btn-danger" data-a="votes-clear">테스트 투표 모두 지우기</button>
      </div>
      <p class="admin-tip">되돌릴 수 없습니다. 실제 투표가 시작된 뒤에는 누르지 마세요.</p>
    </section>
    <section class="card">
      <h3 class="card-title">저장 구조</h3>
      <p class="card-sub">· <b>vote_participants</b> — 참여자 해시(이름+코드), 투표 시각만 저장<br>
        · <b>vote_ballots</b> — 직책과 후보 ID만 저장, 투표자 정보 없음<br>
        · 두 표를 잇는 값이 없어 ‘누가 누구를 뽑았는지’는 만들 수 없습니다.</p>
      <p class="admin-tip">현재 상태: ${STATUS[s.status].label} · 결과 ${s.results_public ? "공개" : "비공개"}</p>
    </section>`;
  }

  /* ---------------------------------------------------------
     동작
     --------------------------------------------------------- */
  async function stepNext() {
    const name = ($("#v-name") || {}).value || "";
    const code = ($("#v-code") || {}).value || "";
    if (!String(name).trim()) { toast("이름을 입력해 주세요."); return; }
    if (!String(code).trim()) { toast("참여코드를 입력해 주세요."); return; }
    const h = await voterHash(name, code);
    const { data, error } = await sb.from("vote_participants").select("voted_at").eq("voter_hash", h).maybeSingle();
    if (error) { toast("확인 중 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요."); return; }
    if (data) {
      state.already.at = fmtKST(data.voted_at);
      state.view = "already";
      render();
      window.scrollTo(0, 0);
      return;
    }
    state.ballot.name = String(name).trim();
    state.ballot.code = String(code).trim();
    state.ballot.step = 2;
    render();
    window.scrollTo(0, 0);
  }

  function toReview() {
    const missing = state.settings.positions.filter((p) => !state.ballot.picks[p]);
    if (missing.length) { toast("모든 직책을 선택하거나 기권해 주세요."); return; }
    state.ballot.step = 3;
    state.view = "review";
    render();
    window.scrollTo(0, 0);
  }

  async function submitVote() {
    if (state.busy) return;
    state.busy = true;
    render();
    const ballots = state.settings.positions.map((pos) => {
      const p = state.ballot.picks[pos] || {};
      return p.choice === "abstain"
        ? { position: pos, candidate_id: null, choice: "abstain" }
        : { position: pos, candidate_id: p.candidate_id, choice: "candidate" };
    });
    let hash;
    try {
      hash = await voterHash(state.ballot.name, state.ballot.code);
      let result = null;
      let err = null;

      const rpc = await sb.rpc("vote_submit", { p_voter_hash: hash, p_ballots: ballots });
      if (rpc.error && (rpc.error.code === "42883" || /function .*vote_submit/i.test(rpc.error.message || ""))) {
        // 함수가 아직 없을 때: 참여자 먼저 기록(중복 차단) 후 투표지 저장
        const ins = await sb.from("vote_participants").insert({ voter_hash: hash }).select("voted_at").maybeSingle();
        if (ins.error) {
          if (ins.error.code === "23505") { result = "already"; }
          else err = ins.error;
        } else {
          const b = await sb.from("vote_ballots").insert(ballots);
          if (b.error) {
            err = b.error;
            await sb.from("vote_participants").delete().eq("voter_hash", hash);
          } else {
            result = "ok";
          }
        }
      } else if (rpc.error) {
        err = rpc.error;
      } else {
        result = rpc.data;
      }

      if (err) {
        state.busy = false;
        render();
        toast("제출하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
        return;
      }

      if (result === "already") {
        const p = await sb.from("vote_participants").select("voted_at").eq("voter_hash", hash).maybeSingle();
        state.already.at = p.data ? fmtKST(p.data.voted_at) : null;
        state.busy = false;
        state.view = "already";
        render();
        window.scrollTo(0, 0);
        return;
      }

      const p = await sb.from("vote_participants").select("voted_at").eq("voter_hash", hash).maybeSingle();
      state.lastVote.at = p.data ? fmtKST(p.data.voted_at) : nowStamp();
      state.busy = false;
      state.view = "done";
      state.ballot.picks = {};
      render();
      window.scrollTo(0, 0);
    } catch (e) {
      state.busy = false;
      render();
      toast("제출하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    }
  }

  async function checkLookup() {
    const name = ($("#c-name") || {}).value || "";
    const code = ($("#c-code") || {}).value || "";
    if (!String(name).trim() || !String(code).trim()) { toast("이름과 참여코드를 모두 입력해 주세요."); return; }
    state.busy = true;
    render();
    try {
      const h = await voterHash(name, code);
      const { data, error } = await sb.from("vote_participants").select("voted_at").eq("voter_hash", h).maybeSingle();
      state.busy = false;
      if (error) { render(); toast("확인 중 문제가 생겼습니다."); return; }
      state.check = { done: true, found: !!data, at: data ? fmtKST(data.voted_at) : null, name: String(name).trim() };
      state.ballot.name = String(name).trim();
      state.ballot.code = String(code).trim();
      render();
    } catch (e) {
      state.busy = false;
      render();
      toast("확인 중 문제가 생겼습니다.");
    }
  }

  async function adminLogin() {
    const pin = ($("#pin") || {}).value || "";
    if (!pin) { toast("PIN을 입력해 주세요."); return; }
    const h = await sha256Hex(String(pin).trim());
    if (h !== state.settings.admin_pin_hash) { toast("PIN이 맞지 않습니다."); return; }
    state.admin.authed = true;
    state.admin.tab = "settings";
    state.view = "admin";
    await refreshResults();
    render();
    subscribeRealtime();
  }

  async function refreshResults() {
    try { state.admin.results = await loadResults(); } catch (e) { /* 무시 */ }
  }

  function subscribeRealtime() {
    if (state.channel) return;
    try {
      state.channel = sb.channel("vote-admin")
        .on("postgres_changes", { event: "*", schema: "public", table: "vote_ballots" }, onVoteChange)
        .on("postgres_changes", { event: "*", schema: "public", table: "vote_participants" }, onVoteChange)
        .subscribe();
    } catch (e) { /* 실시간 미지원 시 새로고침 버튼으로 대체 */ }
  }

  let refreshTimer = null;
  async function onVoteChange() {
    if (!state.admin.authed) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      await refreshResults();
      if (state.admin.tab === "results") render();
      if (state.view === "home" && state.settings.results_public) render();
    }, 300);
  }

  async function adminSave() {
    if (state.admin.busy) return;
    const title = ($("#s-title") || {}).value || "";
    const org = ($("#s-org") || {}).value || "";
    const status = ($("#s-status") || {}).value || "open";
    const start = ($("#s-start") || {}).value || "";
    const end = ($("#s-end") || {}).value || "";
    if (!title.trim()) { toast("선거 제목을 입력해 주세요."); return; }
    if (start && end && new Date(localToISO(start)) >= new Date(localToISO(end))) {
      toast("종료 일시가 시작 일시보다 빠릅니다."); return;
    }
    state.admin.busy = true;
    render();
    const patch = {
      election_title: title.replace(/\r/g, "").trim(),
      committee_label: org.trim() || "2027년 자치회 선거관리위원회",
      status: status,
      start_at: start ? localToISO(start) : state.settings.start_at,
      end_at: end ? localToISO(end) : state.settings.end_at,
      updated_at: new Date().toISOString()
    };
    const { data, error } = await sb.from("vote_settings").update(patch).eq("id", "current").select("*").maybeSingle();
    state.admin.busy = false;
    if (error || !data) {
      render();
      toast("저장하지 못했습니다.");
      return;
    }
    state.settings = normalizeSettings(data);
    render();
    toast("저장했습니다.");
  }

  async function toggleResults() {
    const next = !state.settings.results_public;
    const { data, error } = await sb.from("vote_settings")
      .update({ results_public: next, updated_at: new Date().toISOString() })
      .eq("id", "current").select("*").maybeSingle();
    if (error || !data) { toast("바꾸지 못했습니다."); return; }
    state.settings = normalizeSettings(data);
    if (next) await refreshResults();
    render();
    toast(next ? "결과를 공개합니다." : "결과를 비공개로 바꿨습니다.");
  }

  async function savePin() {
    const pin = ($("#s-pin") || {}).value || "";
    const clean = String(pin).replace(/\D/g, "");
    if (clean.length < 4 || clean.length > 8) { toast("숫자 4~8자리로 정해 주세요."); return; }
    const hash = await sha256Hex(clean);
    const { error } = await sb.from("vote_settings").update({ admin_pin_hash: hash, updated_at: new Date().toISOString() }).eq("id", "current");
    if (error) { toast("PIN을 바꾸지 못했습니다."); return; }
    state.settings.admin_pin_hash = hash;
    const el = $("#s-pin"); if (el) el.value = "";
    toast("PIN을 바꿨습니다.");
  }

  async function addCandidate(pos) {
    const input = document.querySelector(`[data-add-name="${cssEsc(pos)}"]`);
    const name = input ? input.value.trim() : "";
    if (!name) { toast("후보 이름을 입력해 주세요."); return; }
    const maxOrder = state.candidates.filter((c) => c.position === pos)
      .reduce((a, c) => Math.max(a, c.sort_order || 0), 0);
    const { error } = await sb.from("vote_candidates").insert({
      position: pos, name: name, bio: "", sort_order: maxOrder + 1, is_sample: false
    });
    if (error) { toast("추가하지 못했습니다."); return; }
    await loadCandidates();
    render();
    toast(`${pos} 후보를 추가했습니다.`);
  }

  async function saveCandidates() {
    const rows = $$("[data-cand-name]");
    if (!rows.length) { toast("저장할 후보가 없습니다."); return; }
    let changed = 0, failed = 0;
    for (const el of rows) {
      const id = el.getAttribute("data-cand-name");
      const name = el.value.trim();
      const bioEl = document.querySelector(`[data-cand-bio="${cssEsc(id)}"]`);
      const bio = bioEl ? bioEl.value.trim() : "";
      const cur = state.candidates.find((c) => c.id === id);
      if (!name) continue;
      if (cur && cur.name === name && (cur.bio || "") === bio) continue;
      const { error } = await sb.from("vote_candidates").update({ name: name, bio: bio }).eq("id", id);
      if (error) failed++; else changed++;
    }
    await loadCandidates();
    render();
    if (failed) toast(`${changed}건 저장, ${failed}건 실패`);
    else toast(changed ? `${changed}건 저장했습니다.` : "바뀐 내용이 없습니다.");
  }

  async function deleteCandidate(id) {
    if (!window.confirm("이 후보를 삭제할까요? 이미 받은 표는 후보 ID가 지워져 집계에서 빠집니다.")) return;
    const { error } = await sb.from("vote_candidates").delete().eq("id", id);
    if (error) { toast("삭제하지 못했습니다."); return; }
    await loadCandidates();
    render();
    toast("삭제했습니다.");
  }

  const SAMPLES = [
    ["회장", "김하늘", "6학년 · 자치회 활동 2년", 1],
    ["회장", "이서준", "6학년 · 생활부 위원", 2],
    ["부회장", "박지우", "5학년 · 봉사부 위원", 1],
    ["부회장", "최민서", "6학년 · 체육부 위원", 2],
    ["서기", "정예린", "5학년 · 편집부 위원", 1],
    ["서기", "한도윤", "6학년 · 방송부 위원", 2],
    ["회계", "오수아", "5학년 · 총무부 위원", 1],
    ["회계", "윤재원", "6학년 · 학습부 위원", 2]
  ];

  async function resetSamples() {
    if (!window.confirm("후보를 모두 지우고 샘플 후보 2명씩으로 다시 채울까요?")) return;
    const del = await sb.from("vote_candidates").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (del.error) { toast("초기화하지 못했습니다."); return; }
    const ins = await sb.from("vote_candidates").insert(
      SAMPLES.map((s) => ({ position: s[0], name: s[1], bio: s[2], sort_order: s[3], is_sample: true }))
    );
    if (ins.error) { toast("샘플을 넣지 못했습니다."); return; }
    await loadCandidates();
    render();
    toast("샘플 후보로 초기화했습니다.");
  }

  async function clearVotes() {
    if (!window.confirm("테스트 투표 기록(참여자·투표지)을 모두 지웁니다. 되돌릴 수 없습니다. 계속할까요?")) return;
    const b = await sb.from("vote_ballots").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (b.error) { toast("투표지를 지우지 못했습니다."); return; }
    const p = await sb.from("vote_participants").delete().neq("voter_hash", "");
    if (p.error) { toast("참여 기록을 지우지 못했습니다."); return; }
    await refreshResults();
    render();
    toast("테스트 투표를 모두 지웠습니다.");
  }

  function cssEsc(v) {
    return String(v).replace(/["\\]/g, "\\$&");
  }

  /* ---------------------------------------------------------
     이벤트
     --------------------------------------------------------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-a]");
    if (!el) return;
    const a = el.getAttribute("data-a");
    switch (a) {
      case "go": go(el.getAttribute("data-view")); break;
      case "back":
        if (["review", "vote"].includes(state.view)) {
          if (state.view === "review") { state.view = "vote"; state.ballot.step = 2; }
          else if (state.ballot.step === 2) state.ballot.step = 1;
          else { state.view = "home"; }
          render(); window.scrollTo(0, 0);
        } else go("home");
        break;
      case "vote-start":
        if (state.settings.status !== "open") { toast("지금은 투표 기간이 아닙니다."); return; }
        go("vote");
        break;
      case "step-next": stepNext(); break;
      case "step-prev":
        if (state.view === "review") { state.view = "vote"; state.ballot.step = 2; }
        else state.ballot.step = 1;
        render(); window.scrollTo(0, 0);
        break;
      case "pick": {
        const pos = el.getAttribute("data-pos");
        const cid = el.getAttribute("data-cid");
        const choice = el.getAttribute("data-choice");
        state.ballot.picks[pos] = { candidate_id: cid || null, choice: choice };
        render();
        break;
      }
      case "to-review": toReview(); break;
      case "submit": submitVote(); break;
      case "check-lookup": checkLookup(); break;
      case "admin-login": adminLogin(); break;
      case "admin-logout":
        state.admin.authed = false;
        state.view = "home";
        render();
        break;
      case "admin-tab":
        state.admin.tab = el.getAttribute("data-tab");
        render();
        if (state.admin.tab === "results") { refreshResults().then(render); }
        break;
      case "admin-save": adminSave(); break;
      case "toggle-results": toggleResults(); break;
      case "pin-save": savePin(); break;
      case "cand-add": addCandidate(el.getAttribute("data-pos")); break;
      case "cand-save": saveCandidates(); break;
      case "cand-del": deleteCandidate(el.getAttribute("data-id")); break;
      case "sample-reset": resetSamples(); break;
      case "votes-clear": clearVotes(); break;
      case "results-reload": el.textContent = "불러오는 중…"; refreshResults().then(render); break;
      case "reload": state.loading = true; render(); bootstrap(); break;
      default: break;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    if (e.target && e.target.id === "pin") { e.preventDefault(); adminLogin(); }
    else if (e.target && (e.target.id === "v-code")) { e.preventDefault(); stepNext(); }
    else if (e.target && (e.target.id === "c-code")) { e.preventDefault(); checkLookup(); }
  });

  bootstrap();
})();
