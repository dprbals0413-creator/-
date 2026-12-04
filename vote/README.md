# 2027년 자치회 임원 선거 투표

자치회 임원 선거(회장·부회장·서기·회계)를 로그인 없이 링크로 진행하는 모바일 우선 웹앱입니다.

- 라이브: https://dprbals0413-creator.github.io/-/vote/
- 소스 원본: `documents/council-vote/` ↔ 이 폴더(배포본)는 같은 내용입니다.

## 구성
- `index.html` · `styles.css` · `app.js` · `config.js`
- `vendor/supabase-js.min.js` (CDN 없이 오프라인에서도 로드)

## 표 (Supabase `doc-manager-cloud`)
`vote_settings`(선거 설정·PIN 해시·상태), `vote_candidates`(후보),
`vote_participants`(참여자 해시 + 시각), `vote_ballots`(직책·후보만).
제출은 `vote_submit()` 함수 한 트랜잭션으로 처리해 중복 투표를 막습니다.
스키마 원본: `documents/council-vote/supabase/schema.sql`

## 관리자
첫 화면 아래 `선거관리위원회 관리` → PIN(기본 `2027`).

## 서비스워커 없음
2026-11-30 문서관리 앱의 캐시 사고를 피하려고 서비스워커를 넣지 않았습니다.
