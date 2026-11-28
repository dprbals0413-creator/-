# 자치회 클라우드 · Supabase 연결 안내

이 문서는 `자치회 클라우드`를 실제 클라우드로 쓰기 위해 필요한 준비를 순서대로 정리한 것입니다.
앱은 Supabase 주소와 anon key만 넣으면 바로 동작합니다.

---

## 1. Supabase 프로젝트 만들기

1. <https://supabase.com> 에서 로그인 → **New project**
2. 이름: `sungae-council-cloud` (자유)
3. Region: **Northeast Asia (Seoul)** 권장
4. Database Password는 안전한 곳에 보관 (앱에서는 사용하지 않음)
5. 프로젝트가 만들어질 때까지 1~2분 기다립니다.

## 2. 스키마 실행 (가장 중요)

1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 이 폴더의 `supabase/schema.sql` 파일 내용 **전체**를 붙여 넣기
3. **Run** (또는 Ctrl/Cmd + Enter)

이 한 번으로 아래가 모두 만들어집니다.

| 구분 | 만들어지는 것 |
|---|---|
| 표 | `profiles`, `folders`, `files`, `favorites`, `share_links`, `announcements`, `agendas`, `agenda_votes`, `notifications` |
| 역할 | `admin` 관리자 · `president` 회장 · `vice_president` 부회장 · `secretary` 서기 · `treasurer` 회계 · `member` 일반 회원 |
| 기본 폴더 | 회의록 / 공지사항 / 안건 및 건의사항 / 결재 완료 회의록 / 임원 자료 / 행사 자료 / 자치회 규칙 및 운영자료 / 각종 서식 / 컴패션 후원사업 / 기타 자료 + 예시 하위 폴더 2개 |
| 저장소 | `council-files` (비공개), `council-share` (공유 링크 전용) |
| 보안 | 표·저장소 전부 RLS 적용, 역할별 권한 구분 |
| 자동 알림 | 새 공지 / 새 문서 / 회의록 등록 / 중요 문서 / 공유 문서 수정 / 공유 링크 생성 / 새 폴더 / 새 안건 |
| 실시간 | `notifications`, `files`, `announcements`, `agendas`, `agenda_votes` 구독 |
| 함수 | `get_shared_file(token)` (비로그인 공유 열람), `purge_expired_share_links()` |

> 이미 한 번 실행했어도 다시 실행해도 됩니다. 정책과 폴더는 중복 생성되지 않습니다.

## 3. 로그인 없이 바로 접속 켜기 (게스트)

이 앱은 **로그인 화면 없이 바로 홈으로 들어갑니다**. 그러려면 서버에서 익명 로그인을 켜야 합니다.

1. **Authentication → Sign In / Providers → Allow anonymous sign-ins** 켜고 **Save changes**
2. `supabase/guest-access.sql` 을 SQL Editor에서 한 번 실행
   (`schema.sql` 18장에 이미 포함되어 있어, 최신 `schema.sql`을 실행했다면 생략 가능)
3. 첫 배포 전이라면 아래 명령으로 GRANT까지 들어갔는지 확인

```sql
select grantee, table_name, string_agg(privilege_type, ',') as privs
from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'authenticated'
group by grantee, table_name;
```

> `permission denied for table ...` (42501) 가 나오면 GRANT가 빠진 것입니다.
> `guest-access.sql` 1장을 실행하세요. (Management API로 스키마를 넣으면 기본 GRANT가 빠질 수 있습니다.)

게스트는 익명 사용자로 `profiles`에 **방문자 / is_guest=true** 로 등록되고,
RLS에서 임원과 같은 쓰기 권한(업로드·폴더·공지·안건·공유)을 받습니다.
**영구 삭제·역할 변경·사용자 관리**는 로그인한 관리자·회장만 가능합니다.
게스트에게는 알림을 만들지 않아 알림함이 늘어나지 않습니다.

## 4. 로그인 설정 (관리자 계정)

1. **Authentication → Sign In / Providers → Email** 이 켜져 있는지 확인
2. 내부에서만 쓰는 앱이라면 **Confirm email** 을 끄면 가입 즉시 로그인됩니다.
   (켜 두면 가입 확인 메일의 링크를 눌러야 로그인됩니다.)
3. **Authentication → URL Configuration**
   - Site URL: 배포 주소 (예: `https://아이디.github.io/sungae-council-cloud/`)
   - Redirect URLs: 같은 주소 (`/**` 붙여도 됨)

## 5. 앱에 주소와 키 넣기

**Project Settings → API** 에서 두 값을 복사합니다.

- `Project URL` — 예: `https://abcdefghijklm.supabase.co`
- `anon public` key — `eyJhbGciOi...` 로 시작하는 긴 문자열

넣는 방법은 두 가지입니다.

### 방법 A. 앱 안에서 (간단)

1. 앱 로그인 화면 → **미리보기로 둘러보기**
2. **내 정보 → 연결 설정**
3. Project URL과 anon key 입력 → **저장하고 새로고침**

### 방법 B. config.js 직접 수정

```js
window.CLOUD_CONFIG = {
  SUPABASE_URL: "https://abcdefghijklm.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOi...",
  ...
};
```

> **service_role key는 절대 넣지 마세요.** 그 키는 RLS를 무시하므로 웹 페이지에 두면 안 됩니다.
> anon key는 공개되어도 RLS가 지켜 주므로 웹에 넣어도 됩니다.

## 6. 첫 관리자 만들기

1. 앱에서 **회원가입** (이름·이메일·비밀번호)
2. **처음 가입한 계정은 자동으로 `관리자`** 가 됩니다.
3. 이후 가입자는 `일반 회원`으로 시작합니다.
4. 관리자는 **내 정보 → 사용자 관리** 에서 각 사람의 역할을 지정합니다.
   - 회장·부회장·서기: 공지/안건/문서/폴더 관리
   - 회계: 문서 업로드·편집
   - 일반 회원: 열람·다운로드·투표

## 7. GitHub Pages 배포

1. GitHub에서 새 저장소 만들기 (예: `sungae-council-cloud`)
2. 이 폴더의 파일을 **폴더 구조 그대로** 업로드
   (`index.html`, `share.html`, `config.js`, `assets/`, `vendor/`, `supabase/`, `.nojekyll`)
3. **Settings → Pages**
   - Source: `Deploy from a branch`
   - Branch: `main` / `/ (root)` → Save
4. 1~2분 뒤 `https://아이디.github.io/sungae-council-cloud/` 접속

> `.nojekyll` 파일이 있어야 `assets`, `vendor` 폴더가 그대로 올라갑니다. 지우지 마세요.

## 8. 역할별 권한표

| 기능 | 관리자 | 회장 | 부회장 | 서기 | 회계 | 일반 | 게스트(로그인 없이) |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 문서 열람·다운로드 | O | O | O | O | O | O | O |
| 문서 업로드 | O | O | O | O | O | – | O |
| 문서 이름 변경·이동·복사·휴지통 | O | O | O | O | 본인 문서 | – | O |
| 휴지통 복구 | O | O | O | O | – | – | O |
| 영구 삭제 | O | O | – | – | – | – | – |
| 폴더 만들기·수정·삭제 | O | O | O | O | – | – | O |
| 공지·안건 작성 | O | O | O | O | – | – | O |
| 안건 투표 | O | O | O | O | O | O | O |
| 공유 링크 만들기 | O | O | O | O | O | – | O |
| 사용자 역할 변경 | O | – | – | – | – | – | – |

> 게스트는 `profiles.is_guest = true` 인 익명 사용자입니다. 영구 삭제와 사용자 관리는
> `can_purge()` / `is_admin()` 이 `is_guest` 를 제외하므로 서버에서 막힙니다.

## 9. 공유 링크는 이렇게 동작합니다

1. 문서 상세 → **공유** → 공유 범위(보기만 / 다운로드 허용)와 기간(1·7·30일) 선택
2. `share.html?token=...` 링크가 만들어지고, **링크를 아는 사람은 로그인 없이** 열람
3. 만들 때 `council-share` 버킷에 파일 사본을 복사하고, 토큰은 32자리 난수입니다. (주소를 모르면 찾을 수 없음)
4. 링크를 끄면 사본이 삭제되어 즉시 열리지 않습니다.
5. 기간이 지난 사본은 아래 함수로 정리합니다. (pg_cron을 쓰면 매일 자동)

```sql
-- 매일 새벽 4시에 만료된 공유 파일 정리 (pg_cron 확장 사용 시)
select cron.schedule('purge-council-shares', '0 4 * * *',
  $$ select public.purge_expired_share_links(); $$);
```

## 10. 자주 막히는 곳

| 증상 | 확인 |
|---|---|
| 로그인 화면이 나오고 홈이 안 열림 | Authentication → Providers → **Allow anonymous sign-ins** 가 켜져 있는지, `guest-access.sql` 을 실행했는지 확인 |
| 게스트 접속이 서버에서 꺼져 있습니다 | 위와 같음. 설정을 바꾸면 새로고침 후 바로 들어갑니다 |
| 로그인 화면에서 계속 실패 | Authentication → Email provider 켜짐, Confirm email 설정, 비밀번호 6자 이상 |
| "permission denied for table ..." | `guest-access.sql` 1장(GRANT)을 실행했는지 확인 |
| 업로드가 안 됨 | Storage에 `council-files` 버킷이 있는지, `files` 표 GRANT가 있는지 확인 |
| 문서가 안 보임 | `files.is_deleted = true`(휴지통)인지, RLS 역할 확인 |
| 공유 링크가 안 열림 | 링크 기간 만료, 링크 끔, `council-share` 버킷 공개 여부 확인 |
| 목록이 비어 보임 | Supabase 프로젝트가 일시정지 상태인지 확인 (무료 플랜은 미사용 시 정지) |

## 11. 백업

Supabase **Database → Backups** 에서 자동 백업을 확인하고, 중요한 시기에는
**Storage**의 두 버킷을 내려받아 따로 보관하세요.
