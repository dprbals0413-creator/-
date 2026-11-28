-- =============================================================
--  자치회 클라우드 · 로그인 없이 바로 접속(게스트) 패치
--  guest-access.sql
--  -------------------------------------------------------------
--  Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여 실행하세요.
--  여러 번 실행해도 안전합니다. (schema.sql 실행 뒤에 한 번 돌리면 됩니다.)
--
--  1) 표 접근 권한(GRANT) — RLS가 판단하기 전에 필요한 기본 권한
--  2) profiles.is_guest 컬럼 — 익명 방문자 표시
--  3) 가입 트리거 — 익명 사용자는 '방문자' + is_guest
--  4) is_guest()/is_staff() — 게스트에게 임원급 쓰기 권한
--     (영구 삭제·사용자 관리·역할 변경은 제외)
--  5) 알림 — 게스트에게는 알림을 만들지 않음
--
--  ※ Supabase 대시보드 Authentication → Providers 에서
--     "Allow anonymous sign-ins" 도 반드시 켜져 있어야 합니다.
-- =============================================================

-- -------------------------------------------------------------
-- 1. 표 접근 권한
--    (schema.sql을 Management API 등으로 실행하면 기본 GRANT가
--     빠져 42501 permission denied 가 납니다.)
-- -------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant execute on functions to anon, authenticated;

-- -------------------------------------------------------------
-- 2. 게스트 표시 컬럼
-- -------------------------------------------------------------
alter table public.profiles add column if not exists is_guest boolean not null default false;

comment on column public.profiles.is_guest is
  '로그인 없이 들어온 익명 방문자면 true (이름: 방문자, 역할: member + 게스트 쓰기 권한)';

-- -------------------------------------------------------------
-- 3. 가입 트리거 — 익명 사용자 처리 추가
-- -------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  first_user boolean;
  guest boolean := coalesce(new.is_anonymous, false);
begin
  -- 로그인 없이 들어온 방문자
  if guest then
    insert into public.profiles (id, email, name, role, is_guest)
    values (new.id, null, '방문자', 'member'::public.council_role, true)
    on conflict (id) do update set is_guest = true;
    return new;
  end if;

  -- 첫 가입자는 관리자, 이후는 일반 회원
  select not exists (select 1 from public.profiles) into first_user;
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -------------------------------------------------------------
-- 4. 권한 도우미 — 게스트는 임원과 같은 쓰기 권한
--    (is_admin / can_purge 는 그대로 두어 영구 삭제·사용자 관리는 막는다)
-- -------------------------------------------------------------
create or replace function public.is_guest()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select p.is_guest from public.profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_guest() or public.my_role() in
    ('admin'::public.council_role, 'president'::public.council_role,
     'vice_president'::public.council_role, 'secretary'::public.council_role);
$$;

grant execute on function public.my_role()     to authenticated;
grant execute on function public.is_admin()    to authenticated;
grant execute on function public.is_staff()    to authenticated;
grant execute on function public.can_upload()  to authenticated;
grant execute on function public.can_purge()   to authenticated;
grant execute on function public.is_guest()    to authenticated;
grant execute on function public.notify_users(text, text, text, text, uuid) to authenticated;
grant execute on function public.get_shared_file(text) to anon, authenticated;

-- -------------------------------------------------------------
-- 5. 알림 — 게스트에게는 쌓지 않는다
-- -------------------------------------------------------------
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
-- 끝. 이제 로그인하지 않고 들어와도 폴더·문서·공지·안건·공유를
--     모두 쓸 수 있습니다. 영구 삭제와 사용자 관리는 로그인한
--     관리자만 가능합니다.
-- =============================================================
