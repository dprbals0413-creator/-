# 문서관리 — 클라우드 문서함 PWA

공문·계획서·회의록·증빙을 휴대폰에서 바로 모아 보고 찾는 문서 앱입니다.
로그인 없이 열리고, 문서는 Supabase(`doc-manager-cloud`)에 저장되어 **어느 기기에서 열어도 같은 문서·폴더**가 보입니다.

- 주소: https://dprbals0413-creator.github.io/-/docs/
- 소스: `documents/doc-manager-app/` (이 폴더는 그대로 배포본입니다)
- 구성: `index.html` · `styles.css` · `app.js` · `config.js` · `sw.js` · `manifest.webmanifest` · `vendor/supabase-js.min.js` · 아이콘
- 클라우드: Supabase 프로젝트 `doc-manager-cloud` (서울 리전) · 표 `dm_folders`·`dm_documents` · Storage 버킷 `dm-files`

## 기능

- 여러 파일 한 번에 올리기(끌어다 놓기 지원): PDF, HWP/HWPX, 워드·엑셀·PPT, 사진, TXT/MD/CSV
- 올린 즉시 클라우드 저장 → 다른 기기에서 새로고침하면 바로 보임 (실시간 구독 + 화면 복귀 시 자동 동기화)
- 폴더 만들기·이름 바꾸기·삭제(문서는 ‘기타 문서’로 이동)
- 제목·태그·메모·즐겨찾기, 폴더/종류/휴지통 필터, 최신·이름·용량 정렬, 즉시 검색
- 사진·텍스트·CSV·PDF 미리보기(서명 URL), 다운로드, 공유(Web Share), 휴지통 복원·영구 삭제(Storage 파일도 삭제)
- 설정에서 백업 내보내기/가져오기(JSON, 파일 원본 포함), 사용 용량 표시, 휴지통 비우기

## 배포

`work/gh-pages-repo/docs/` 로 복사한 뒤 `main` 브랜치에 커밋·푸시하면 GitHub Pages에 반영됩니다.
`sw.js`의 `CACHE` 이름을 올리면 기존 사용자도 새 버전으로 바로 바뀝니다.
