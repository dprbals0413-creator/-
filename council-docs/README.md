# 자치회 문서관리 (좌측 작성 · 우측 양식)

왼쪽에서 쓰면 오른쪽에 **실제 A4 양식 그대로** 바로 나타나는 자치회 문서 작성 웹앱입니다.
로그인 없이 열리고, 저장은 Supabase로 자동 동기화되어 다른 기기에서도 같은 문서가 보입니다.

- 라이브: https://dprbals0413-creator.github.io/-/council-docs/
- 배포 위치: GitHub `dprbals0413-creator/-` 저장소 `main` 브랜치의 `council-docs/`
- 원본: 이 폴더 (`documents/council-doc-editor/`)

## 양식 5종

| 양식 | 내용 |
| --- | --- |
| 자치회 회의록 | 회차·일시·장소·참석 명단, 안건별 논의/결정 표, 다음 일정, 비고 |
| 프로그램 계획서 | 기관·목적·일시·대상·인원, 세부 일정표, 소요 예산표(합계 자동), 기대 효과, 결재란 |
| 안건 제안서 | 제안자·제안일, 배경/이유, 실행 방안, 필요 물품·예산표(합계 자동), 결재란 |
| 자치회 출석부 | 회차·일시·장소, 위원별 출결(O/△/X) 표, 출석 인원·출석률 자동 계산 |
| 안내문·가정통신문 | 수신·발신·일시·장소·준비물, 본문, 문의처, 직인 자리 |

## 화면

- **PC/태블릿**: 왼쪽 44% 작성 · 오른쪽 56% 미리보기 (동시에 보임)
- **휴대폰**: 위쪽 `작성 / 양식 보기 / 나란히` 전환. `양식 보기`에서는 `확대`로 실제 크기 확인
- **인쇄·PDF**: 오른쪽 A4 문서만 출력 (`@media print`), 결재란·표 테두리 그대로

## 파일

```
index.html            화면 틀
styles.css            스타일 + A4 양식 + 인쇄용 CSS
app.js                양식 정의, 편집기, 미리보기 렌더러, 클라우드 동기화
config.js             Supabase 주소/공개 키 (공개되어도 되는 publishable 키)
vendor/supabase-js.min.js
supabase/schema.sql   council_documents 표 (재실행 안전)
```

## 수정 방법

1. 이 폴더에서 파일을 고칩니다.
2. `work/gh-pages-repo/council-docs/`로 복사합니다.
3. `git add council-docs && git commit && git push origin main` → 1분 뒤 라이브 반영.
4. `index.html`의 `?v=` 값을 올리면 브라우저 캐시를 피할 수 있습니다.
