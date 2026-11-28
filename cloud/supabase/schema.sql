-- =============================================================
--  자치회 클라우드 · 성애원 아동자치회 문서 클라우드
--  Supabase 스키마 (schema.sql)
--  -------------------------------------------------------------
--  Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여 실행하세요.
--  여러 번 실행해도 안전하도록 작성했습니다.
--    · 표 / 인덱스 / 함수 / 트리거 / 정책 / 기본 폴더 / 스토리지 버킷
--    · 6개 역할별 RLS 권한 (admin, president, vice_president,
--      secretary, treasurer, member)
--    · 알림 자동 생성 트리거
--    · 공유 링크 열람용 RPC
-- =============================================================

-- -------------------------------------------------------------
-- 0. 역할 타입
-- -------------------------------------------------------------
do $$
begin
  create type public.council_role as enum
    ('admin', 'president', 'vice_president', 'secretary', 'treasurer', 'member');
exception
  when duplicate_object then null;
end $$;

-- -------------------------------------------------------------
-- 1. profiles · 구성원
-- -------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  name       text not null default '이름 없음',
  role       public.council_role not null default 'member',
  created_at timestamptz not null default now()
);

comment on table public.profiles is '자치회 구성원 프로필 (auth.users 1:1)';

-- -------------------------------------------------------------
-- 2. folders · 폴더 (트리 구조)
-- -------------------------------------------------------------
create table if not exists public.folders (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  parent_id   uuid references public.folders (id) on delete restrict,
  sort_order  integer not null default 0,
  is_default  boolean not null default false,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists folders_parent_idx on public.folders (parent_id, sort_order);

-- -------------------------------------------------------------
-- 3. files · 문서
-- -------------------------------------------------------------
create table if not exists public.files (
  id           uuid primary key default gen_random_uuid(),
  folder_id    uuid,
  name         text not null,
  storage_path text not null unique,
  mime_type    text,
  size_bytes   bigint not null default 0,
  is_deleted   boolean not null default false,
  deleted_at   timestamptz,
  is_important boolean not null default false,
  uploaded_by  uuid,
  updated_by   uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 이름이 지정된 외래키 (앱의 PostgREST 조인 힌트와 일치)
do $$
begin
  alter table public.files
    add constraint files_folder_id_fkey foreign key (folder_id)
    references public.folders (id) on delete restrict;
exception when duplicate_object then null; end $$;
do $$
begin
  alter table public.files
    add constraint files_uploaded_by_fkey foreign key (uploaded_by)
    references public.profiles (id) on delete set null;
exception when duplicate_object then null; end $$;
do $$
begin
  alter table public.files
    add constraint files_updated_by_fkey foreign key (updated_by)
    references public.profiles (id) on delete set null;
exception when duplicate_object then null; end $$;

create index if not exists files_folder_idx on public.files (folder_id, created_at desc);
create index if not exists files_created_idx on public.files (created_at desc);
create index if not exists files_deleted_idx on public.files (is_deleted);
create index if not exists files_name_idx on public.files (lower(name));

-- -------------------------------------------------------------
-- 4. favorites · 즐겨찾기 (사용자별)
-- -------------------------------------------------------------
create table if not exists public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  file_id    uuid not null references public.files (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, file_id)
);

-- -------------------------------------------------------------
-- 5. share_links · 공유 링크
--    share_path : council-share 버킷에 복사해 둔 공개 열람용 객체 경로
--    token      : 링크에 들어가는 추측 불가능한 값
-- -------------------------------------------------------------
create table if not exists public.share_links (
  id          uuid primary key default gen_random_uuid(),
  file_id     uuid not null,
  token       text not null unique
              default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  access_mode text not null default 'view' check (access_mode in ('view', 'download')),
  share_path  text,
  created_by  uuid references public.profiles (id) on delete set null,
  expires_at  timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);

do $$
begin
  alter table public.share_links
    add constraint share_links_file_id_fkey foreign key (file_id)
    references public.files (id) on delete cascade;
exception when duplicate_object then null; end $$;

create index if not exists share_links_file_idx on public.share_links (file_id);

-- -------------------------------------------------------------
-- 6. announcements · 공지사항
-- -------------------------------------------------------------
create table if not exists public.announcements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  content      text not null default '',
  is_important boolean not null default false,
  created_by   uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

do $$
begin
  alter table public.announcements
    add constraint announcements_created_by_fkey foreign key (created_by)
    references public.profiles (id) on delete set null;
exception when duplicate_object then null; end $$;

create index if not exists announcements_created_idx on public.announcements (created_at desc);

-- -------------------------------------------------------------
-- 7. agendas · agenda_votes · 안건 투표
-- -------------------------------------------------------------
create table if not exists public.agendas (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  status      text not null default 'open' check (status in ('open', 'closed')),
  deadline    timestamptz,
  created_by  uuid,
  created_at  timestamptz not null default now()
);

do $$
begin
  alter table public.agendas
    add constraint agendas_created_by_fkey foreign key (created_by)
    references public.profiles (id) on delete set null;
exception when duplicate_object then null; end $$;

create table if not exists public.agenda_votes (
  id         uuid primary key default gen_random_uuid(),
  agenda_id  uuid not null references public.agendas (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  choice     text not null check (choice in ('agree', 'disagree', 'abstain')),
  created_at timestamptz not null default now(),
  unique (agenda_id, user_id)
);

create index if not exists agenda_votes_agenda_idx on public.agenda_votes (agenda_id);

-- -------------------------------------------------------------
-- 8. notifications · 알림
-- -------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null default 'info',
  title      text not null,
  body       text,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- =============================================================
-- 9. 권한 도우미 함수 (RLS 재귀 방지용 security definer)
-- =============================================================
create or replace function public.my_role()
returns public.council_role
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select role from public.profiles where id = auth.uid()),
    'member'::public.council_role
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select public.my_role() = 'admin'::public.council_role; $$;

-- 임원: 공지·안건·문서·폴더 관리
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public
as $$ select public.my_role() in
      ('admin'::public.council_role, 'president'::public.council_role,
       'vice_president'::public.council_role, 'secretary'::public.council_role); $$;

-- 업로드 가능: 임원 + 회계
create or replace function public.can_upload()
returns boolean language sql stable security definer set search_path = public
as $$ select public.is_staff() or public.my_role() = 'treasurer'::public.council_role; $$;

-- 영구 삭제 가능: 관리자 · 회장
create or replace function public.can_purge()
returns boolean language sql stable security definer set search_path = public
as $$ select public.my_role() in
      ('admin'::public.council_role, 'president'::public.council_role); $$;

grant execute on function public.my_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.can_upload() to authenticated;
grant execute on function public.can_purge() to authenticated;

-- =============================================================
-- 10. 가입 시 프로필 자동 생성 (첫 가입자는 관리자 / 익명 방문자는 '방문자')
--     ※ 익명(게스트) 처리와 GRANT는 18장에 함께 들어 있습니다.
-- =============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  first_user boolean;
begin
  select not exists (select 1 from public.profiles) into first_user;
  insert into public.profiles (id, email, name, role)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      '이름 없음'
    ),
    case when first_user then 'admin'::public.council_role
         else 'member'::public.council_role end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================
-- 11. updated_at 자동 갱신
-- =============================================================
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists files_touch on public.files;
create trigger files_touch before update on public.files
  for each row execute function public.touch_updated_at();

drop trigger if exists announcements_touch on public.announcements;
create trigger announcements_touch before update on public.announcements
  for each row execute function public.touch_updated_at();

-- =============================================================
-- 12. 알림 생성
-- =============================================================
create or replace function public.notify_users(
  p_type text, p_title text, p_body text, p_link text, p_actor uuid
) returns void
language sql security definer set search_path = public
as $$
  insert into public.notifications (user_id, type, title, body, link)
  select p.id, p_type, p_title, p_body, p_link
  from public.profiles p
  where p.id <> coalesce(p_actor, '00000000-0000-0000-0000-000000000000'::uuid);
$$;

-- 공지 등록
create or replace function public.on_announcement_created()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  perform public.notify_users(
    'announcement',
    case when new.is_important then '중요 공지사항이 등록되었습니다' else '새 공지사항이 등록되었습니다' end,
    new.title,
    '#/announcements',
    new.created_by
  );
  return new;
end $$;

drop trigger if exists announcements_notify on public.announcements;
create trigger announcements_notify after insert on public.announcements
  for each row execute function public.on_announcement_created();

-- 문서 업로드 / 회의록 등록 / 중요 문서
create or replace function public.on_file_created()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  folder_name text;
begin
  select f.name into folder_name from public.folders f where f.id = new.folder_id;

  if folder_name like '%회의록%' then
    perform public.notify_users(
      'file', '회의록이 등록되었습니다',
      new.name || coalesce(' · ' || folder_name, ''),
      '#/files/' || new.id, new.uploaded_by
    );
  else
    perform public.notify_users(
      'file', '새 문서가 업로드되었습니다',
      new.name || coalesce(' · ' || folder_name, ''),
      '#/files/' || new.id, new.uploaded_by
    );
  end if;

  if new.is_important then
    perform public.notify_users(
      'important', '중요 문서로 등록되었습니다', new.name,
      '#/files/' || new.id, new.uploaded_by
    );
  end if;
  return new;
end $$;

drop trigger if exists files_notify_insert on public.files;
create trigger files_notify_insert after insert on public.files
  for each row execute function public.on_file_created();

-- 문서 수정: 중요 문서 등록 / 공유한 문서 변경
create or replace function public.on_file_updated()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.is_important and not old.is_important then
    perform public.notify_users(
      'important', '중요 문서로 등록되었습니다', new.name,
      '#/files/' || new.id, new.updated_by
    );
  end if;

  if new.name is distinct from old.name or new.is_deleted is distinct from old.is_deleted then
    insert into public.notifications (user_id, type, title, body, link)
    select distinct s.created_by, 'share',
           case when new.is_deleted then '공유한 문서가 삭제되었습니다' else '공유한 문서가 수정되었습니다' end,
           new.name, '#/files/' || new.id
    from public.share_links s
    where s.file_id = new.id
      and s.created_by is not null
      and s.created_by <> coalesce(new.updated_by, '00000000-0000-0000-0000-000000000000'::uuid);
  end if;
  return new;
end $$;

drop trigger if exists files_notify_update on public.files;
create trigger files_notify_update after update on public.files
  for each row execute function public.on_file_updated();

-- 공유 링크 생성 → 문서 올린 사람에게
create or replace function public.on_share_created()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  f record;
begin
  select * into f from public.files where id = new.file_id;
  if f.id is not null and f.uploaded_by is not null and f.uploaded_by <> coalesce(new.created_by, f.uploaded_by) then
    insert into public.notifications (user_id, type, title, body, link)
    values (f.uploaded_by, 'share', '공유 링크가 생성되었습니다', f.name, '#/files/' || f.id);
  end if;
  return new;
end $$;

drop trigger if exists share_links_notify on public.share_links;
create trigger share_links_notify after insert on public.share_links
  for each row execute function public.on_share_created();

-- 새 폴더 → 임원에게
create or replace function public.on_folder_created()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.notifications (user_id, type, title, body, link)
  select p.id, 'folder', '새 폴더가 추가되었습니다', new.name, '#/docs?folder=' || new.id
  from public.profiles p
  where p.role in ('admin'::public.council_role, 'president'::public.council_role,
                   'vice_president'::public.council_role, 'secretary'::public.council_role)
    and p.id <> coalesce(new.created_by, '00000000-0000-0000-0000-000000000000'::uuid);
  return new;
end $$;

drop trigger if exists folders_notify on public.folders;
create trigger folders_notify after insert on public.folders
  for each row execute function public.on_folder_created();

-- 안건 등록 → 전원
create or replace function public.on_agenda_created()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  perform public.notify_users('vote', '안건 투표가 시작되었습니다',
    new.title, '#/agendas', new.created_by);
  return new;
end $$;

drop trigger if exists agendas_notify on public.agendas;
create trigger agendas_notify after insert on public.agendas
  for each row execute function public.on_agenda_created();

-- =============================================================
-- 13. RLS
-- =============================================================
alter table public.profiles       enable row level security;
alter table public.folders        enable row level security;
alter table public.files          enable row level security;
alter table public.favorites      enable row level security;
alter table public.share_links    enable row level security;
alter table public.announcements  enable row level security;
alter table public.agendas        enable row level security;
alter table public.agenda_votes   enable row level security;
alter table public.notifications  enable row level security;

-- ---- profiles ----
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role());

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- folders ----
drop policy if exists folders_select on public.folders;
create policy folders_select on public.folders
  for select to authenticated using (true);

drop policy if exists folders_insert_staff on public.folders;
create policy folders_insert_staff on public.folders
  for insert to authenticated with check (public.is_staff());

drop policy if exists folders_update_staff on public.folders;
create policy folders_update_staff on public.folders
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists folders_delete_staff on public.folders;
create policy folders_delete_staff on public.folders
  for delete to authenticated using (public.is_staff());

-- ---- files ----
drop policy if exists files_select on public.files;
create policy files_select on public.files
  for select to authenticated
  using (is_deleted = false or public.is_staff());

drop policy if exists files_insert on public.files;
create policy files_insert on public.files
  for insert to authenticated
  with check (public.can_upload() and uploaded_by = auth.uid());

drop policy if exists files_update on public.files;
create policy files_update on public.files
  for update to authenticated
  using (public.is_staff() or uploaded_by = auth.uid())
  with check (public.is_staff() or uploaded_by = auth.uid());

drop policy if exists files_delete on public.files;
create policy files_delete on public.files
  for delete to authenticated using (public.can_purge());

-- ---- favorites ----
drop policy if exists favorites_select on public.favorites;
create policy favorites_select on public.favorites
  for select to authenticated using (user_id = auth.uid());

drop policy if exists favorites_insert on public.favorites;
create policy favorites_insert on public.favorites
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists favorites_delete on public.favorites;
create policy favorites_delete on public.favorites
  for delete to authenticated using (user_id = auth.uid());

-- ---- share_links ----
drop policy if exists share_links_select on public.share_links;
create policy share_links_select on public.share_links
  for select to authenticated
  using (created_by = auth.uid() or public.is_staff());

drop policy if exists share_links_insert on public.share_links;
create policy share_links_insert on public.share_links
  for insert to authenticated
  with check (public.can_upload() and created_by = auth.uid());

drop policy if exists share_links_delete on public.share_links;
create policy share_links_delete on public.share_links
  for delete to authenticated
  using (created_by = auth.uid() or public.can_purge());

-- ---- announcements ----
drop policy if exists announcements_select on public.announcements;
create policy announcements_select on public.announcements
  for select to authenticated using (true);

drop policy if exists announcements_insert on public.announcements;
create policy announcements_insert on public.announcements
  for insert to authenticated with check (public.is_staff());

drop policy if exists announcements_update on public.announcements;
create policy announcements_update on public.announcements
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists announcements_delete on public.announcements;
create policy announcements_delete on public.announcements
  for delete to authenticated using (public.is_staff());

-- ---- agendas ----
drop policy if exists agendas_select on public.agendas;
create policy agendas_select on public.agendas
  for select to authenticated using (true);

drop policy if exists agendas_insert on public.agendas;
create policy agendas_insert on public.agendas
  for insert to authenticated with check (public.is_staff());

drop policy if exists agendas_update on public.agendas;
create policy agendas_update on public.agendas
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists agendas_delete on public.agendas;
create policy agendas_delete on public.agendas
  for delete to authenticated using (public.can_purge());

-- ---- agenda_votes ----
drop policy if exists agenda_votes_select on public.agenda_votes;
create policy agenda_votes_select on public.agenda_votes
  for select to authenticated using (true);

drop policy if exists agenda_votes_insert on public.agenda_votes;
create policy agenda_votes_insert on public.agenda_votes
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists agenda_votes_update on public.agenda_votes;
create policy agenda_votes_update on public.agenda_votes
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists agenda_votes_delete on public.agenda_votes;
create policy agenda_votes_delete on public.agenda_votes
  for delete to authenticated using (user_id = auth.uid());

-- ---- notifications ----
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- =============================================================
-- 14. Storage 버킷과 정책
--     council-files : 로그인 사용자만 (비공개)
--     council-share : 공유 링크 전용 (추측 불가능한 경로, 공개 읽기)
-- =============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('council-files', 'council-files', false, 52428800, null)
on conflict (id) do update
  set public = false, file_size_limit = 52428800, allowed_mime_types = null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('council-share', 'council-share', true, 52428800, null)
on conflict (id) do update
  set public = true, file_size_limit = 52428800, allowed_mime_types = null;

drop policy if exists "council files read" on storage.objects;
create policy "council files read" on storage.objects
  for select to authenticated
  using (bucket_id in ('council-files', 'council-share'));

drop policy if exists "council files insert" on storage.objects;
create policy "council files insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'council-files' and public.can_upload());

drop policy if exists "council files update" on storage.objects;
create policy "council files update" on storage.objects
  for update to authenticated
  using (bucket_id = 'council-files' and public.can_upload())
  with check (bucket_id = 'council-files' and public.can_upload());

drop policy if exists "council files delete" on storage.objects;
create policy "council files delete" on storage.objects
  for delete to authenticated
  using (
    (bucket_id = 'council-files' and public.can_upload())
    or (bucket_id = 'council-share' and public.can_upload())
  );

drop policy if exists "council share insert" on storage.objects;
create policy "council share insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'council-share' and public.can_upload());

-- =============================================================
-- 15. 기본 폴더 10개 + 예시 하위 폴더
-- =============================================================
insert into public.folders (name, description, sort_order, is_default)
select v.name, v.description, v.sort_order, true
from (values
  ('회의록',                   '회의 자료를 확인할 수 있어요!',        1),
  ('공지사항',                 '중요한 공지사항을 확인하세요!',        2),
  ('안건 및 건의사항',         '회의 안건과 건의사항을 모읍니다.',     3),
  ('결재 완료 회의록',         '결재가 끝난 회의록 보관함입니다.',     4),
  ('임원 자료',                '임원 회의 자료를 보관합니다.',         5),
  ('행사 자료',                '행사 사진과 자료를 모읍니다.',         6),
  ('자치회 규칙 및 운영자료',  '규칙과 운영 자료를 정리합니다.',       7),
  ('각종 서식',                '각종 서식을 모아놓았어요!',            8),
  ('컴패션 후원사업',          '컴패션 후원사업 관련 문서입니다.',     9),
  ('기타 자료',                '그 밖의 자료를 보관합니다.',          10)
) as v(name, description, sort_order)
where not exists (
  select 1 from public.folders f where f.name = v.name and f.parent_id is null
);

insert into public.folders (name, description, parent_id, sort_order, is_default)
select s.name, s.description, p.id, s.sort_order, true
from (values
  ('제55회 1월 자치회의', '제55회 1월 자치회의 결재 문서', 1),
  ('제54회 12월 자치회의', '제54회 12월 자치회의 결재 문서', 2)
) as s(name, description, sort_order)
cross join (
  select id from public.folders
  where name = '결재 완료 회의록' and parent_id is null
  limit 1
) p
where not exists (
  select 1 from public.folders f where f.name = s.name and f.parent_id = p.id
);

-- =============================================================
-- 16. 공유 링크 열람 (비로그인) RPC
-- =============================================================
create or replace function public.get_shared_file(p_token text)
returns table (
  file_name  text,
  mime_type  text,
  size_bytes bigint,
  access_mode text,
  expires_at timestamptz,
  share_path text,
  is_expired boolean
)
language sql stable security definer set search_path = public
as $$
  select f.name, f.mime_type, f.size_bytes, s.access_mode, s.expires_at, s.share_path,
         (s.expires_at is not null and s.expires_at < now()) as is_expired
  from public.share_links s
  join public.files f on f.id = s.file_id
  where s.token = p_token
    and s.revoked_at is null
    and f.is_deleted = false
  limit 1;
$$;

grant execute on function public.get_shared_file(text) to anon, authenticated;

-- 만료·회수된 공유 파일 정리 (pg_cron 이 있으면 주기 실행 권장)
create or replace function public.purge_expired_share_links()
returns integer
language plpgsql security definer set search_path = public, storage
as $$
declare
  removed integer := 0;
begin
  delete from storage.objects o
  using public.share_links s
  where o.bucket_id = 'council-share'
    and o.name = s.share_path
    and s.share_path is not null
    and ((s.expires_at is not null and s.expires_at < now()) or s.revoked_at is not null);

  delete from public.share_links s
  where (s.expires_at is not null and s.expires_at < now()) or s.revoked_at is not null;

  get diagnostics removed = row_count;
  return removed;
end $$;

grant execute on function public.purge_expired_share_links() to authenticated;

-- =============================================================
-- 17. 실시간 구독 (알림 · 문서 · 공지 · 안건)
-- =============================================================
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when others then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.files;
exception when others then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.announcements;
exception when others then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.agendas;
exception when others then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.agenda_votes;
exception when others then null; end $$;

-- =============================================================
-- 18. 로그인 없이 바로 접속(게스트) — supabase/guest-access.sql 과 같은 내용
--     · Authentication → Providers 에서 "Allow anonymous sign-ins" 켜기
--     · 앱이 세션 없이 열리면 signInAnonymously() 로 자동 로그인한다
-- =============================================================

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant execute on functions to anon, authenticated;

alter table public.profiles add column if not exists is_guest boolean not null default false;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  first_user boolean;
  guest boolean := coalesce(new.is_anonymous, false);
begin
  if guest then
    insert into public.profiles (id, email, name, role, is_guest)
    values (new.id, null, '방문자', 'member'::public.council_role, true)
    on conflict (id) do update set is_guest = true;
    return new;
  end if;

  select not exists (select 1 from public.profiles where is_guest = false) into first_user;
  insert into public.profiles (id, email, name, role, is_guest)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      '이름 없음'
    ),
    case when first_user then 'admin'::public.council_role
         else 'member'::public.council_role end,
    false
  )
  on conflict (id) do nothing;
  return new;
end $$;

create or replace function public.is_guest()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select p.is_guest from public.profiles p where p.id = auth.uid()), false);
$$;

-- 게스트는 임원과 같은 쓰기 권한(업로드·폴더·공지·안건·공유).
-- is_admin / can_purge 는 그대로라서 영구 삭제·사용자 관리는 로그인한 관리자만 가능하다.
create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$ select public.is_guest() or public.my_role() in
      ('admin'::public.council_role, 'president'::public.council_role,
       'vice_president'::public.council_role, 'secretary'::public.council_role); $$;

grant execute on function public.my_role()     to authenticated;
grant execute on function public.is_admin()    to authenticated;
grant execute on function public.is_staff()    to authenticated;
grant execute on function public.can_upload()  to authenticated;
grant execute on function public.can_purge()   to authenticated;
grant execute on function public.is_guest()    to authenticated;
grant execute on function public.notify_users(text, text, text, text, uuid) to authenticated;
grant execute on function public.get_shared_file(text) to anon, authenticated;

-- 게스트에게는 알림을 쌓지 않는다
create or replace function public.notify_users(
  p_type text, p_title text, p_body text, p_link text, p_actor uuid
) returns void
language sql security definer set search_path = public
as $$
  insert into public.notifications (user_id, type, title, body, link)
  select p.id, p_type, p_title, p_body, p_link
  from public.profiles p
  where p.id <> coalesce(p_actor, '00000000-0000-0000-0000-000000000000'::uuid)
    and coalesce(p.is_guest, false) = false;
$$;

-- =============================================================
-- 끝. 처음 가입한 계정이 자동으로 관리자(admin)가 됩니다.
-- 이후 [내 정보 → 사용자 관리]에서 구성원 역할을 지정하세요.
-- =============================================================
