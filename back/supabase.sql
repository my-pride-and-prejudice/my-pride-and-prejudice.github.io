-- 연성 전시실: 완성한 연성 기록이 걸리는 표
-- Supabase의 SQL Editor에 통째로 붙여 넣고 Run을 한 번 누르면 된다. 다시 눌러도 안전하다.
create table if not exists public.works (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  scene      text        not null check (char_length(scene) <= 20),
  name       text        not null default '' check (char_length(name) <= 20),
  seconds    integer     not null check (seconds between 1 and 360000),
  phrases    smallint[]  not null default '{}'
);

-- 브라우저에서 바로 읽거나 쓰지 못하게 막고, 비밀 키를 가진 Render 서버에만 읽기와 더하기를 연다
alter table public.works enable row level security;
revoke all on public.works from anon, authenticated;
grant select, insert on public.works to service_role;
