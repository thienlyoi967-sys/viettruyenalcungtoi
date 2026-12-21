-- =====================================================================
-- CONAN WRITER – schema riêng, chạy trong Supabase SQL Editor (một lần).
-- Dự án này ĐỘC LẬP: dùng project Supabase riêng, không dùng chung với dự án khác.
-- =====================================================================
create extension if not exists "pgcrypto";

-- ---------- Bảng ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Tác giả',
  email text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark','light','auto')),
  accent text not null default '#7c4dff',
  font_size text not null default 'md' check (font_size in ('sm','md','lg')),
  editor_font text not null default 'Inter',
  autosave boolean not null default true,
  focus_default boolean not null default false,
  word_count boolean not null default true,
  default_view text not null default 'edit' check (default_view in ('edit','read')),
  ai_style text not null default 'friendly',
  ai_lang text not null default 'vi',
  ai_daily_limit int not null default 0,       -- 0 = theo giới hạn máy chủ
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  genre text not null default 'novel',
  status text not null default 'writing' check (status in ('writing','done','archived')),
  goal_words int not null default 0,
  cover_key text not null default 'c1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null default 'Tác phẩm chưa đặt tên',
  type text not null default 'short' check (type in ('novel','short','essay','prose')),
  status text not null default 'draft' check (status in ('draft','writing','done')),
  description text not null default '',
  tags text[] not null default '{}',
  content text not null default '',            -- HTML do Tiptap tạo ra
  word_count int not null default 0,
  goal_words int not null default 0,
  cover_key text not null default 'c1',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists documents_user_updated on public.documents(user_id, updated_at desc);

create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default '',
  content text not null,
  word_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists versions_doc on public.document_versions(document_id, created_at desc);

create table if not exists public.writing_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  day date not null default current_date,
  words_added int not null default 0,
  seconds int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_day on public.writing_sessions(user_id, day);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Cuộc trò chuyện mới',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists msgs_conv on public.ai_messages(conversation_id, created_at);

create table if not exists public.ai_usage (            -- chỉ máy chủ (service role) ghi
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  requests int not null default 0,
  primary key (user_id, day)
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, code)
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  text text not null,
  created_at timestamptz not null default now()
);
create index if not exists activity_user on public.activity_logs(user_id, created_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'bug',
  message text not null check (char_length(message) between 3 and 4000),
  created_at timestamptz not null default now()
);

-- ---------- Trigger: tự tạo hồ sơ + cài đặt khi đăng ký ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  insert into public.user_settings(user_id) values (new.id);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['projects','documents','user_settings','ai_conversations'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s; create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at();', t);
  end loop;
end $$;

-- ---------- Row Level Security: mỗi người chỉ thấy dữ liệu của mình ----------
do $$ declare t text; begin
  foreach t in array array['profiles','user_settings','projects','documents','document_versions','writing_sessions',
    'ai_conversations','ai_messages','ai_usage','goals','user_achievements','activity_logs','notifications','feedback'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles: khóa chính là id người dùng
create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- các bảng có user_id: đọc/ghi/sửa/xóa chỉ trên hàng của chính mình
do $$ declare t text; begin
  foreach t in array array['user_settings','projects','documents','document_versions','writing_sessions',
    'ai_conversations','ai_messages','goals','user_achievements','activity_logs','notifications'] loop
    execute format('create policy "%1$s_select_own" on public.%1$s for select using (user_id = auth.uid())', t);
    execute format('create policy "%1$s_insert_own" on public.%1$s for insert with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_update_own" on public.%1$s for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_delete_own" on public.%1$s for delete using (user_id = auth.uid())', t);
  end loop;
end $$;

-- ai_usage: người dùng chỉ ĐỌC; máy chủ (service role, bỏ qua RLS) mới ghi được
create policy "ai_usage_select_own" on public.ai_usage for select using (user_id = auth.uid());

-- feedback: chỉ gửi và xem góp ý của mình
create policy "feedback_insert_own" on public.feedback for insert with check (user_id = auth.uid());
create policy "feedback_select_own" on public.feedback for select using (user_id = auth.uid());

-- Chặn gắn tác phẩm vào dự án của người khác
create or replace function public.check_doc_project_owner() returns trigger language plpgsql as $$
begin
  if new.project_id is not null and not exists
     (select 1 from public.projects p where p.id = new.project_id and p.user_id = new.user_id) then
    raise exception 'project_id không thuộc về người dùng';
  end if;
  return new;
end $$;
drop trigger if exists documents_project_owner on public.documents;
create trigger documents_project_owner before insert or update on public.documents
  for each row execute function public.check_doc_project_owner();

-- ---------- Storage: ảnh đại diện + ảnh trong bài, mỗi người một thư mục <uid>/... ----------
insert into storage.buckets (id, name, public) values ('avatars','avatars', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('uploads','uploads', false) on conflict do nothing;

create policy "avatars_read" on storage.objects for select using (bucket_id = 'avatars');
create policy "avatars_write_own" on storage.objects for insert with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars_update_own" on storage.objects for update using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars_delete_own" on storage.objects for delete using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "uploads_rw_own_select" on storage.objects for select using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "uploads_rw_own_insert" on storage.objects for insert with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "uploads_rw_own_delete" on storage.objects for delete using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
