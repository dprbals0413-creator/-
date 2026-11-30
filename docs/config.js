/* =========================================================
   문서관리 · 클라우드 연결 설정
   ---------------------------------------------------------
   Supabase 프로젝트 doc-manager-cloud (서울 리전)
   - 표: dm_folders, dm_documents
   - 저장소: dm-files (비공개, 서명 URL로 열람)
   이 키는 공개되어도 되는 publishable 키입니다.
   (접근 범위는 Supabase의 RLS 정책으로 제한됩니다.)
   ========================================================= */
window.DOCMGR_CONFIG = {
  SUPABASE_URL: "https://cscpxqyvtdypttyrlfrz.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_u7v0ZJnps83muvhT73sfew_En8o6PDY",
  APP_NAME: "문서관리",
  FILE_BUCKET: "dm-files",
  MAX_FILE_MB: 50
};
