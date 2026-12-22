-- Run in Supabase SQL Editor. Enable Email provider in Authentication settings.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, group_name text,
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz default now()
);
create table if not exists public.submissions (
  id bigint generated always as identity primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  student_name text, group_name text, ticket jsonb not null, answers jsonb not null,
  score integer, grading jsonb, auto_submitted boolean default false,
  started_at timestamptz, submitted_at timestamptz default now()
);
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name, group_name, role)
  values(new.id, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'group_name', 'student')
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
alter table public.profiles enable row level security;
alter table public.submissions enable row level security;
drop policy if exists "profiles readable by owner or admin" on public.profiles;
drop policy if exists "owner updates own profile" on public.profiles;
drop policy if exists "student inserts own submission" on public.submissions;
drop policy if exists "student reads own or admin reads all" on public.submissions;
create policy "profiles readable by owner or admin" on public.profiles for select using (auth.uid()=id or public.is_admin());
create policy "owner updates own profile" on public.profiles for update using(auth.uid()=id);
create policy "student inserts own submission" on public.submissions for insert with check(auth.uid()=student_id);
create policy "student reads own or admin reads all" on public.submissions for select using(auth.uid()=student_id or public.is_admin());
-- After registering your own account, promote it to admin in SQL Editor:
-- update public.profiles set role='admin' where id=(select id from auth.users where email='YOUR_EMAIL');
