/* demo.js — Supabase 연결 전 화면 확인용 샘플 데이터 (메모리에만 존재, 저장되지 않음) */
(function (global) {
  'use strict';
  const App = global.App = global.App || {};

  const DAY = 86400000;
  const ago = function (d, h) { return new Date(Date.now() - d * DAY - (h || 0) * 3600000).toISOString(); };
  const at = function (y, m, d, hh, mm) { return new Date(y, m - 1, d, hh || 0, mm || 0).toISOString(); };

  const PROFILES = [
    { id: 'u-1', email: 'gyumin@example.com', name: '이규민', role: 'admin', created_at: at(2026, 9, 1, 9, 0) },
    { id: 'u-2', email: 'seojun@example.com', name: '박서준', role: 'president', created_at: at(2026, 9, 2, 9, 0) },
    { id: 'u-3', email: 'jiwoo@example.com', name: '최지우', role: 'vice_president', created_at: at(2026, 9, 2, 9, 10) },
    { id: 'u-4', email: 'minseo@example.com', name: '정민서', role: 'secretary', created_at: at(2026, 9, 2, 9, 20) },
    { id: 'u-5', email: 'yerin@example.com', name: '강예린', role: 'treasurer', created_at: at(2026, 9, 3, 9, 0) },
    { id: 'u-6', email: 'doyun@example.com', name: '한도윤', role: 'member', created_at: at(2026, 9, 5, 9, 0) }
  ];

  const FOLDERS = [
    { id: 'f-1', name: '회의록', description: '회의 자료를 확인할 수 있어요!', parent_id: null, sort_order: 1, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-2', name: '공지사항', description: '중요한 공지사항을 확인하세요!', parent_id: null, sort_order: 2, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-3', name: '안건 및 건의사항', description: '회의 안건과 건의사항을 모읍니다.', parent_id: null, sort_order: 3, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-4', name: '결재 완료 회의록', description: '결재가 끝난 회의록 보관함입니다.', parent_id: null, sort_order: 4, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-5', name: '임원 자료', description: '임원 회의 자료를 보관합니다.', parent_id: null, sort_order: 5, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-6', name: '행사 자료', description: '행사 사진과 자료를 모읍니다.', parent_id: null, sort_order: 6, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-7', name: '자치회 규칙 및 운영자료', description: '규칙과 운영 자료를 정리합니다.', parent_id: null, sort_order: 7, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-8', name: '각종 서식', description: '각종 서식을 모아놓았어요!', parent_id: null, sort_order: 8, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-9', name: '컴패션 후원사업', description: '컴패션 후원사업 관련 문서입니다.', parent_id: null, sort_order: 9, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-10', name: '기타 자료', description: '그 밖의 자료를 보관합니다.', parent_id: null, sort_order: 10, is_default: true, created_by: null, created_at: at(2026, 9, 1) },
    { id: 'f-4-1', name: '제55회 1월 자치회의', description: '제55회 1월 자치회의 결재 문서', parent_id: 'f-4', sort_order: 1, is_default: true, created_by: null, created_at: at(2026, 9, 10) },
    { id: 'f-4-2', name: '제54회 12월 자치회의', description: '제54회 12월 자치회의 결재 문서', parent_id: 'f-4', sort_order: 2, is_default: true, created_by: null, created_at: at(2026, 9, 10) }
  ];

  const FILES = [
    { id: 'd-1', folder_id: 'f-3', name: '11월 자치회의 안건지.pdf', mime_type: 'application/pdf', size_bytes: 250880, is_deleted: false, is_important: true, uploaded_by: 'u-4', updated_by: 'u-4', created_at: at(2026, 11, 20, 10, 12), updated_at: at(2026, 11, 20, 10, 12) },
    { id: 'd-2', folder_id: 'f-2', name: '임원 후보 등록 안내.hwp', mime_type: 'application/x-hwp', size_bytes: 131072, is_deleted: false, is_important: true, uploaded_by: 'u-2', updated_by: 'u-2', created_at: at(2026, 11, 18, 15, 40), updated_at: at(2026, 11, 18, 15, 40) },
    { id: 'd-3', folder_id: 'f-1', name: '회의록_53회.xlsx', mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size_bytes: 83968, is_deleted: false, is_important: false, uploaded_by: 'u-4', updated_by: 'u-4', created_at: at(2026, 10, 10, 11, 5), updated_at: at(2026, 10, 10, 11, 5) },
    { id: 'd-4', folder_id: 'f-4', name: '제55회 자치회의 회의록.pdf', mime_type: 'application/pdf', size_bytes: 317440, is_deleted: false, is_important: false, uploaded_by: 'u-4', updated_by: 'u-3', created_at: ago(6, 3), updated_at: ago(5, 2) },
    { id: 'd-5', folder_id: 'f-7', name: '자치회 운영규칙.hwp', mime_type: 'application/x-hwp', size_bytes: 98304, is_deleted: false, is_important: false, uploaded_by: 'u-2', updated_by: 'u-2', created_at: at(2026, 9, 30, 14, 0), updated_at: at(2026, 9, 30, 14, 0) },
    { id: 'd-6', folder_id: 'f-6', name: '2026 행사 계획(안).pptx', mime_type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', size_bytes: 1468006, is_deleted: false, is_important: false, uploaded_by: 'u-3', updated_by: 'u-3', created_at: at(2026, 11, 5, 9, 30), updated_at: at(2026, 11, 5, 9, 30) },
    { id: 'd-7', folder_id: 'f-9', name: '컴패션 후원 안내문.pdf', mime_type: 'application/pdf', size_bytes: 430080, is_deleted: false, is_important: false, uploaded_by: 'u-1', updated_by: 'u-1', created_at: at(2026, 11, 12, 16, 10), updated_at: at(2026, 11, 12, 16, 10) },
    { id: 'd-8', folder_id: 'f-8', name: '출석부 양식.xlsx', mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size_bytes: 65536, is_deleted: false, is_important: false, uploaded_by: 'u-4', updated_by: 'u-4', created_at: at(2026, 10, 2, 10, 0), updated_at: at(2026, 10, 2, 10, 0) },
    { id: 'd-9', folder_id: 'f-6', name: '단체사진_11월.jpg', mime_type: 'image/jpeg', size_bytes: 1887436, is_deleted: false, is_important: false, uploaded_by: 'u-6', updated_by: 'u-6', created_at: at(2026, 11, 22, 17, 20), updated_at: at(2026, 11, 22, 17, 20) },
    { id: 'd-10', folder_id: 'f-1', name: '회의록_54회.docx', mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size_bytes: 159744, is_deleted: false, is_important: false, uploaded_by: 'u-4', updated_by: 'u-4', created_at: at(2026, 11, 8, 13, 25), updated_at: at(2026, 11, 8, 13, 25) },
    { id: 'd-11', folder_id: 'f-8', name: '결재 요청서_양식.hwpx', mime_type: 'application/hwp+zip', size_bytes: 73728, is_deleted: false, is_important: false, uploaded_by: 'u-5', updated_by: 'u-5', created_at: at(2026, 10, 15, 9, 5), updated_at: at(2026, 10, 15, 9, 5) },
    { id: 'd-12', folder_id: 'f-8', name: '동의서_양식.hwp', mime_type: 'application/x-hwp', size_bytes: 59392, is_deleted: false, is_important: false, uploaded_by: 'u-5', updated_by: 'u-5', created_at: at(2026, 9, 18, 11, 45), updated_at: at(2026, 9, 18, 11, 45) },
    { id: 'd-13', folder_id: 'f-10', name: '기타 안내문.pdf', mime_type: 'application/pdf', size_bytes: 90112, is_deleted: false, is_important: false, uploaded_by: 'u-2', updated_by: 'u-2', created_at: at(2026, 8, 20, 10, 30), updated_at: at(2026, 8, 20, 10, 30) },
    { id: 'd-14', folder_id: 'f-5', name: '임원 회의 자료_11월.pdf', mime_type: 'application/pdf', size_bytes: 204800, is_deleted: false, is_important: false, uploaded_by: 'u-3', updated_by: 'u-3', created_at: ago(9, 1), updated_at: ago(9, 1) },
    { id: 'd-15', folder_id: 'f-4-1', name: '제55회 1월 자치회의 회의록(결재).pdf', mime_type: 'application/pdf', size_bytes: 356352, is_deleted: false, is_important: false, uploaded_by: 'u-4', updated_by: 'u-2', created_at: at(2026, 10, 28, 15, 0), updated_at: at(2026, 10, 30, 9, 0) },
    { id: 'd-16', folder_id: 'f-3', name: '건의사항_정리(9월).hwp', mime_type: 'application/x-hwp', size_bytes: 47104, is_deleted: true, deleted_at: ago(4, 2), is_important: false, uploaded_by: 'u-6', updated_by: 'u-6', created_at: at(2026, 9, 28, 16, 0), updated_at: ago(4, 2) }
  ];

  const ANNOUNCEMENTS = [
    { id: 'a-1', title: '11월 자치회의 안내', content: '일시: 2026년 11월 20일(금) 16:00\n장소: 성애원 프로그램실\n\n안건\n1. 10월 안건 결과 보고\n2. 11월 안건 수렴\n3. 27년 임원 후보 모집 안내\n\n자치회 임원과 위원은 모두 참석해 주세요. 참석이 어려운 경우 서기에게 미리 알려 주세요.', is_important: true, created_by: 'u-2', created_at: at(2026, 11, 20, 9, 0) },
    { id: 'a-2', title: '27년 임원 후보 모집 안내', content: '2027년 자치회 임원 후보를 모집합니다.\n\n- 모집 기간: 11월 18일 ~ 11월 30일\n- 모집 대상: 자치회 활동 6개월 이상 참여한 아동\n- 모집 인원: 회장 1명, 부회장 1명, 서기 1명, 회계 1명\n- 신청 방법: 서기에게 등록 신청서 제출\n\n많은 관심 부탁드립니다.', is_important: true, created_by: 'u-2', created_at: at(2026, 11, 18, 10, 30) },
    { id: 'a-3', title: '겨울 행사 물품 신청 안내', content: '12월 겨울 행사에 필요한 물품을 11월 30일까지 신청해 주세요.\n신청은 각 위원별로 정리해 서기에게 전달하면 됩니다.', is_important: false, created_by: 'u-3', created_at: at(2026, 11, 26, 14, 0) }
  ];

  const AGENDAS = [
    { id: 'ag-1', title: '11월 자치회의 안건', description: '27년 임원 후보 모집 방식과 겨울 행사 예산을 정합니다. 11월 28일까지 투표해 주세요.', status: 'open', deadline: new Date(Date.now() + 1 * DAY).toISOString(), created_by: 'u-2', created_at: at(2026, 11, 20, 17, 0) },
    { id: 'ag-2', title: '자치회 회의 시간 변경', description: '회의 시간을 오후 4시에서 오후 4시 30분으로 옮길지 정합니다.', status: 'closed', deadline: at(2026, 11, 10, 18, 0), created_by: 'u-3', created_at: at(2026, 11, 1, 10, 0) }
  ];

  const AGENDA_VOTES = [
    { agenda_id: 'ag-1', user_id: 'u-2', choice: 'agree' },
    { agenda_id: 'ag-1', user_id: 'u-3', choice: 'agree' },
    { agenda_id: 'ag-1', user_id: 'u-5', choice: 'agree' },
    { agenda_id: 'ag-1', user_id: 'u-6', choice: 'disagree' },
    { agenda_id: 'ag-1', user_id: 'u-4', choice: 'abstain' },
    { agenda_id: 'ag-2', user_id: 'u-2', choice: 'agree' },
    { agenda_id: 'ag-2', user_id: 'u-4', choice: 'agree' },
    { agenda_id: 'ag-2', user_id: 'u-6', choice: 'disagree' }
  ];

  const NOTIFICATIONS = [
    { id: 'n-1', user_id: 'u-1', type: 'vote', title: '안건 투표가 시작되었습니다', body: '11월 자치회의 안건 · 11월 28일까지', link: '#/agendas', read_at: null, created_at: at(2026, 11, 23, 9, 5) },
    { id: 'n-2', user_id: 'u-1', type: 'file', title: '새 문서가 업로드되었습니다', body: '단체사진_11월.jpg · 행사 자료', link: '#/files/d-9', read_at: null, created_at: at(2026, 11, 22, 17, 20) },
    { id: 'n-3', user_id: 'u-1', type: 'share', title: '공유 링크가 생성되었습니다', body: '11월 자치회의 안건지.pdf', link: '#/files/d-1', read_at: null, created_at: at(2026, 11, 21, 15, 40) },
    { id: 'n-4', user_id: 'u-1', type: 'file', title: '회의록이 등록되었습니다', body: '제55회 자치회의 회의록.pdf · 결재 완료 회의록', link: '#/files/d-4', read_at: null, created_at: ago(6, 3) },
    { id: 'n-5', user_id: 'u-1', type: 'important', title: '중요 문서로 등록되었습니다', body: '11월 자치회의 안건지.pdf', link: '#/files/d-1', read_at: ago(5, 1), created_at: at(2026, 11, 20, 10, 15) },
    { id: 'n-6', user_id: 'u-1', type: 'announcement', title: '새 공지사항이 등록되었습니다', body: '11월 자치회의 안내', link: '#/announcements', read_at: at(2026, 11, 20, 9, 30), created_at: at(2026, 11, 20, 9, 0) }
  ];

  const FAVORITES = [{ user_id: 'u-1', file_id: 'd-1' }, { user_id: 'u-1', file_id: 'd-4' }];

  const SHARE_LINKS = [
    { id: 's-1', file_id: 'd-1', token: 'demo7f3c9a2b41d84e6a', access_mode: 'view', created_by: 'u-1', expires_at: new Date(Date.now() + 6 * DAY).toISOString(), created_at: at(2026, 11, 21, 15, 40) }
  ];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  App.Demo = {
    currentUserId: null,
    data: null,
    reset: function () {
      App.Demo.data = {
        profiles: clone(PROFILES),
        folders: clone(FOLDERS),
        files: clone(FILES),
        announcements: clone(ANNOUNCEMENTS),
        agendas: clone(AGENDAS),
        agenda_votes: clone(AGENDA_VOTES),
        notifications: clone(NOTIFICATIONS),
        favorites: clone(FAVORITES),
        share_links: clone(SHARE_LINKS)
      };
      return App.Demo.data;
    },
    me: function () {
      const d = App.Demo.data || App.Demo.reset();
      return d.profiles.find(function (p) { return p.id === App.Demo.currentUserId; });
    }
  };
})(window);
