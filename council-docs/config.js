/* =========================================================
   자치회 문서관리 · 클라우드 연결 설정
   ---------------------------------------------------------
   Supabase 프로젝트 doc-manager-cloud (서울 리전)
   - 표: council_documents (이 앱 전용, 다른 앱과 분리)
   이 키는 공개되어도 되는 publishable 키입니다.
   (접근 범위는 Supabase의 RLS 정책으로 제한됩니다.)
   ========================================================= */
window.COUNCIL_CONFIG = {
  SUPABASE_URL: "https://cscpxqyvtdypttyrlfrz.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_u7v0ZJnps83muvhT73sfew_En8o6PDY",
  TABLE: "council_documents",
  DEFAULT_ORG: "성애원 아동자치회"
};
