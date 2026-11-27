/* =========================================================
   자치회 클라우드 연결 설정
   ---------------------------------------------------------
   Supabase 프로젝트를 만든 뒤 아래 두 값을 채우면
   앱이 즉시 실제 클라우드로 동작합니다.

   1) supabase.com → New project
   2) SQL Editor 에서 supabase/schema.sql 전체 실행
   3) Project Settings → API 에서 아래 두 값 복사
   4) 이 파일 저장 후 index.html 을 다시 열기
   ========================================================= */
window.CLOUD_CONFIG = {
  // 예: "https://abcdefghijklmnop.supabase.co"
  SUPABASE_URL: "https://fdhttcqmygznbejfutqj.supabase.co",

  // 예: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...." (anon public key)
  SUPABASE_ANON_KEY: "sb_publishable_pxKBgisa1k62GEhgEbqY3w_dckIPxru",

  APP_NAME: "자치회 클라우드",
  COUNCIL_NAME: "성애원 아동자치회",
  FILE_BUCKET: "council-files",
  SHARE_BUCKET: "council-share",
  MAX_FILE_MB: 50
};
