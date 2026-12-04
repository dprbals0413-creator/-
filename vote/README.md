# 2027년 자치회 임원 선거 투표

자치회 임원 선거(회장·부회장·서기·회계)를 로그인 없이 링크로 진행하는 모바일 우선 웹앱입니다.

- 라이브: https://dprbals0413-creator.github.io/-/vote/
- 소스 원본: `documents/council-vote/` ↔ 이 폴더(배포본)는 같은 내용입니다.

## 구성
- `index.html` · `styles.css` · `app.js` · `config.js`
- `vendor/supabase-js.min.js` (CDN 없이 오프라인에서도 로드)

## 투표 방식 (직책별 설정)
- **찬성 · 반대 · 기권** — 직책의 단독 후보(첫 번째 후보)에 대해 찬성/반대/기권
- **후보 중 1명** — 여러 후보 중 1명 선택 또는 기권
- 관리자 → `후보·방식` 탭에서 직책마다 전환합니다.

## 선거인 명단
- 관리자 → `유권자 명단` 탭에서 이름 + 번호로 등록한 사람만 투표할 수 있습니다.
- 명단에 없으면 1단계에서 "등록된 선거인 명단에 없습니다…"로 막히고, `vote_submit()` 도 같은 조건으로 서버에서 한 번 더 확인합니다.
- 명단에는 이름과 해시만 저장하고 번호 원문은 저장하지 않습니다.

## 표 (Supabase `doc-manager-cloud`)
`vote_settings`(선거 설정·직책별 방식·PIN 해시·상태), `vote_candidates`(후보),
`vote_allowed_voters`(선거인 명단), `vote_participants`(참여자 해시 + 시각),
`vote_ballots`(직책·후보·선택 — 투표자 정보와 시각 없음).
제출은 `vote_submit()` 함수 한 트랜잭션으로 처리해 명단 확인과 중복 투표를 막습니다.
스키마 원본: `documents/council-vote/supabase/schema.sql`

## 관리자
첫 화면 아래 `선거관리위원회 관리` → PIN(기본 `2027`).

## 서비스워커 없음
2026-11-30 문서관리 앱의 캐시 사고를 피하려고 서비스워커를 넣지 않았습니다.
