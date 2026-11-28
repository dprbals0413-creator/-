# 자치회 클라우드 · 성애원 아동자치회 문서 클라우드

아동자치회가 회의록·공지·서식·행사 자료를 한곳에 모아 쓰는 **실제 동작하는 웹 앱**입니다.
정적 파일만으로 동작하고, Supabase를 연결하면 업로드·공유·알림이 진짜 서버에 저장됩니다.

- **로그인 없이 바로 들어갑니다.** 접속하면 익명 게스트 세션이 자동으로 열리고 바로 홈 화면이 뜹니다.
  게스트도 문서 열람·다운로드·업로드, 폴더 만들기, 공지·안건·공유 링크를 모두 쓸 수 있고,
  영구 삭제와 사용자 관리는 로그인한 관리자·회장만 할 수 있습니다.
- 관리자 계정으로 들어가려면 **내 정보 → 관리자 계정으로 로그인**을 누르면 로그인 화면이 나옵니다.
- 로그인 전(미리보기)에는 **샘플 데이터**로 화면을 둘러볼 수 있습니다. (저장되지 않음)
- `config.js` 또는 앱의 **연결 설정**에 Supabase URL과 anon key를 넣으면 즉시 실제 클라우드로 전환됩니다.

---

## 구성

```
sungae-council-cloud/
├── index.html                 앱 (모바일 390px 기준, PC·태블릿 반응형)
├── share.html                 공유 링크 열람 페이지 (로그인 불필요)
├── config.js                  Supabase 주소·키 설정
├── .nojekyll                  GitHub Pages에서 assets/vendor 폴더 유지
├── assets/
│   ├── css/app.css            디자인 시스템 (파랑·흰색, 둥근 모서리, 부드러운 그림자)
│   └── js/
│       ├── util.js            아이콘·포맷·토스트·바텀시트·확인창
│       ├── demo.js            미리보기용 샘플 데이터 (메모리에만 존재)
│       ├── api.js             Supabase / 미리보기 데이터 계층
│       ├── actions.js         업로드·이름변경·이동·복사·공유·휴지통 동작
│       ├── screens.js         홈·문서함·문서상세·알림·내정보·안건·관리 화면
│       ├── app.js             라우터·셸·세션
│       └── share.js           공유 링크 페이지
├── vendor/supabase-js.min.js  @supabase/supabase-js 2.x (자체 호스팅, CDN 불필요)
└── supabase/
    ├── schema.sql             표·RLS·저장소·기본 폴더·알림 트리거·공유 RPC (18장: 게스트 접속)
    ├── guest-access.sql       로그인 없이 접속 패치 (익명 로그인·GRANT·is_guest)
    └── SETUP.md               Supabase 연결과 GitHub Pages 배포 안내
```

## 화면

| 탭 | 내용 |
|---|---|
| 홈 | 로고·타이틀 히어로, 바로가기 4개(문서함·회의록·공지사항·안건 투표), 최신 공지, 최근 문서, 안건 투표 |
| 문서 | 폴더 목록(10개 기본 폴더), 폴더별 문서, 검색, 형식 필터, 정렬, 최근 문서·즐겨찾기·휴지통·공유 링크 |
| 알림 | 공지·업로드·회의록·공유·중요 문서·투표 알림, 읽음 처리, 실시간 도착 |
| 내 정보 | 역할 확인, 내 문서·즐겨찾기·새 알림, 이름 변경, 사용자 관리(관리자), 연결 설정 |

문서 상세에서는 **PDF·이미지 미리보기**, 다운로드, 공유 링크 생성, 즐겨찾기, 중요 표시,
이름 변경, 이동, 복사, 휴지통 이동까지 할 수 있습니다.

## 주요 기능

- **다중 파일 업로드** — PDF · HWP · HWPX · DOCX · XLSX · PPTX · JPG · PNG · ZIP · TXT, 파일당 50MB
- **폴더 트리** — 기본 10개 폴더 + 하위 폴더 생성/이름 변경/삭제(문서가 있으면 삭제 차단)
- **휴지통** — 삭제는 휴지통 이동, 복구 가능, 영구 삭제는 관리자·회장만
- **검색·정렬·필터** — 파일명 검색, 최신/오래된/이름/수정일/크기 정렬, 형식 필터
- **공유 링크** — 보기 전용 또는 다운로드 허용, 1·7·30일 만료, 언제든 끄기 (링크는 만든 시점의 사본을 공유)
- **알림** — DB 트리거가 자동 생성, Supabase Realtime으로 즉시 도착, 읽지 않은 수 배지
- **권한** — 관리자/회장/부회장/서기/회계/일반 6개 역할을 RLS로 구분
- **반응형** — 390px 모바일 최적화, 태블릿 2열, PC 사이드바 레이아웃

## 빠르게 시작

1. `supabase/SETUP.md` 를 따라 Supabase 프로젝트를 만들고 `supabase/schema.sql` 을 실행합니다.
2. `config.js` 에 `SUPABASE_URL`, `SUPABASE_ANON_KEY` 를 넣습니다.
3. Supabase **Authentication → Providers → Allow anonymous sign-ins** 를 켭니다.
4. `index.html` 을 열면 로그인 화면 없이 바로 홈으로 들어갑니다.
5. 관리자 계정을 만들려면 로그인 화면에서 회원가입 — 첫 계정이 자동으로 관리자가 됩니다.
6. **내 정보 → 관리자 계정으로 로그인** 으로 언제든 관리자로 전환합니다.

로컬에서 확인할 때는 폴더에서 정적 서버를 하나 띄우면 됩니다.

```bash
cd sungae-council-cloud
python3 -m http.server 8000
# http://localhost:8000
```

## 배포

GitHub Pages에 그대로 올리면 됩니다. (`.nojekyll` 포함)
자세한 순서는 `supabase/SETUP.md` 6장을 참고하세요.

## 데이터 모델

| 표 | 설명 |
|---|---|
| `profiles` | 구성원 (id, email, name, role, is_guest, created_at) |
| `folders` | 폴더 트리 (name, description, parent_id, sort_order, is_default, created_by) |
| `files` | 문서 (folder_id, name, storage_path, mime_type, size_bytes, is_deleted, deleted_at, is_important, uploaded_by, updated_by) |
| `favorites` | 사용자별 즐겨찾기 |
| `share_links` | 공유 링크 (token, access_mode, share_path, expires_at) |
| `announcements` | 공지사항 |
| `agendas`, `agenda_votes` | 안건과 투표(찬성·반대·기권) |
| `notifications` | 알림 (type, title, body, link, read_at) |

## 미리보기 모드에 대해

Supabase가 연결되지 않았을 때는 샘플 데이터로 화면을 보여 줍니다.
이때 일어나는 변경(업로드·이름 변경·투표 등)은 **메모리에만 반영되고 새로고침하면 초기화**됩니다.
실제 저장이 아니므로 화면에도 "미리보기 모드"라고 표시됩니다.
연결 후에는 모든 동작이 Supabase(PostgreSQL + Storage)에 저장됩니다.
