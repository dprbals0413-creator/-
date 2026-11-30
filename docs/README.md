# 문서관리 — 개인 문서함 PWA

공문·계획서·회의록·증빙을 휴대폰에서 바로 모아 보고 찾는 문서 앱입니다.
로그인 없이 열리고, 파일 원본은 이 기기의 브라우저 저장소(IndexedDB)에만 보관됩니다.

- 주소: https://dprbals0413-creator.github.io/-/docs/
- 소스: `documents/doc-manager-app/` (이 폴더는 그대로 배포본입니다)
- 구성: `index.html` · `styles.css` · `app.js` · `sw.js` · `manifest.webmanifest` · 아이콘

## 기능

- 여러 파일 한 번에 올리기(끌어다 놓기 지원): PDF, HWP/HWPX, 워드·엑셀·PPT, 사진, TXT/MD/CSV
- 폴더 만들기·이름 바꾸기·삭제(문서는 ‘기타 문서’로 이동)
- 제목·태그·메모·즐겨찾기, 폴더/종류/휴지통 필터, 최신·이름·용량 정렬, 즉시 검색
- 사진·텍스트·CSV·PDF 미리보기, 다운로드, 공유(Web Share), 휴지통 복원·영구 삭제
- 설정에서 백업 내보내기/가져오기(JSON, 파일 원본 포함), 저장 공간 표시, 휴지통 비우기

## 배포

`work/gh-pages-repo/docs/` 로 복사한 뒤 `main` 브랜치에 커밋·푸시하면 GitHub Pages에 반영됩니다.
