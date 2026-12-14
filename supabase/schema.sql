-- CramMate Supabase PostgreSQL Schema
-- Run this in Supabase Dashboard -> SQL Editor

-- 1. Extensions
create extension if not exists vector;
create extension if not exists pgcrypto;

-- 2. Courses
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  code text,
  color text default '#034F46',
  created_at timestamptz not null default now()
);

create index if not exists idx_courses_user_id on public.courses(user_id);

-- 3. Lectures
create table if not exists public.lectures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  language text not null default 'auto',
  audio_path text,
  duration_sec float8,
  file_size_bytes bigint,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'transcribing', 'structuring', 'indexing', 'ready', 'failed')),
  error_message text,
  structured_notes jsonb,
  custom_notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_lectures_user_id on public.lectures(user_id);
create index if not exists idx_lectures_course_id on public.lectures(course_id);

-- 4. Transcript Segments (for synced audio playback)
create table if not exists public.transcript_segments (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures(id) on delete cascade,
  seq_index int not null,
  start_sec float8 not null,
  end_sec float8 not null,
  text text not null
);

create index if not exists idx_segments_lecture_seq on public.transcript_segments(lecture_id, seq_index);

-- 5. Lecture Chunks (hybrid semantic + keyword search)
create table if not exists public.lecture_chunks (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  start_sec float8 not null,
  end_sec float8 not null,
  content text not null,
  embedding vector(768),
  fts tsvector generated always as (to_tsvector('simple', content)) stored
);

create index if not exists idx_chunks_lecture_id on public.lecture_chunks(lecture_id);
create index if not exists idx_chunks_user_id on public.lecture_chunks(user_id);
create index if not exists idx_chunks_fts on public.lecture_chunks using gin(fts);
create index if not exists idx_chunks_embedding on public.lecture_chunks
  using hnsw (embedding vector_cosine_ops);

-- 6. Bookmarks
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  timestamp_sec float8 not null check (timestamp_sec >= 0),
  label text,
  created_at timestamptz not null default now()
);

create index if not exists idx_bookmarks_lecture_id on public.bookmarks(lecture_id);

-- 7. Flashcards
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  front text not null,
  back text not null,
  mastered boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_flashcards_lecture_id on public.flashcards(lecture_id);

-- 8. Row Level Security
alter table public.courses enable row level security;
alter table public.lectures enable row level security;
alter table public.transcript_segments enable row level security;
alter table public.lecture_chunks enable row level security;
alter table public.bookmarks enable row level security;
alter table public.flashcards enable row level security;

create policy "Users manage own courses" on public.courses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own lectures" on public.lectures
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users read/manage own transcript segments" on public.transcript_segments
  for all using (
    exists (
      select 1 from public.lectures l
      where l.id = lecture_id and l.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.lectures l
      where l.id = lecture_id and l.user_id = auth.uid()
    )
  );

create policy "Users manage own chunks" on public.lecture_chunks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own bookmarks" on public.bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own flashcards" on public.flashcards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 9. Hybrid Search RPC (Semantic vector similarity + Postgres full-text rank)
create or replace function public.hybrid_search_lectures(
  query_text text,
  query_embedding vector(768),
  match_user_id uuid,
  filter_course_id uuid default null,
  match_count int default 10
)
returns table (
  chunk_id uuid,
  lecture_id uuid,
  lecture_title text,
  course_id uuid,
  start_sec float8,
  end_sec float8,
  content text,
  score float8
)
language sql
stable
as $$
  with ts as (
    select plainto_tsquery('simple', coalesce(query_text, '')) as q
  )
  select
    lc.id as chunk_id,
    lc.lecture_id,
    l.title as lecture_title,
    l.course_id,
    lc.start_sec,
    lc.end_sec,
    lc.content,
    (
      0.75 * coalesce(1 - (lc.embedding <=> query_embedding), 0)
      + 0.25 * coalesce(
          least(ts_rank_cd(lc.fts, ts.q), 1.0),
          0
        )
    )::float8 as score
  from public.lecture_chunks lc
  join public.lectures l on l.id = lc.lecture_id
  cross join ts
  where lc.user_id = match_user_id
    and l.status = 'ready'
    and (filter_course_id is null or l.course_id = filter_course_id)
    and (
      lc.embedding is not null
      or lc.fts @@ ts.q
    )
  order by score desc
  limit match_count;
$$;

-- 10. Private Storage Bucket (25 MB limit)
insert into storage.buckets (id, name, public, file_size_limit)
values ('lecture-audio', 'lecture-audio', false, 26214400)
on conflict (id) do update set file_size_limit = 26214400, public = false;

-- 11. Explicit schema & table grants for Supabase roles
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.hybrid_search_lectures(text, vector, uuid, uuid, int) to authenticated, service_role;

