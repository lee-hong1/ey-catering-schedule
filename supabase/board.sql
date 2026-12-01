create table public.board_posts (
 id uuid primary key, title text not null check(char_length(title) between 1 and 120),
 body text not null default '' check(char_length(body)<=20000),
 author text not null default '익명' check(char_length(author) between 1 and 40),
 category text not null check(category in ('일반','공지','작업 자료','교육')),
 attachments jsonb not null default '[]' check(jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=3),
 pinned boolean not null default false, created_at timestamptz not null default now(), deleted_at timestamptz
);
alter table public.board_posts enable row level security;
revoke all on public.board_posts from anon, authenticated;
grant all on public.board_posts to service_role;
create index board_posts_created_idx on public.board_posts(created_at desc) where deleted_at is null;
create table public.board_requests(id uuid primary key default gen_random_uuid(), client_key text not null, bytes bigint not null default 0, created_at timestamptz not null default now());
alter table public.board_requests enable row level security;
revoke all on public.board_requests from anon, authenticated;
grant all on public.board_requests to service_role;
create index board_requests_time_idx on public.board_requests(created_at);
create function public.board_admit(p_key text,p_bytes bigint) returns uuid language plpgsql security invoker set search_path='' as $$
declare request_id uuid; used_bytes bigint;
begin
 perform pg_advisory_xact_lock(8041201);
 delete from public.board_requests where created_at < now()-interval '1 day';
 if p_bytes<0 or p_bytes>20971520 then raise exception 'FILE_LIMIT'; end if;
 if (select count(*) from public.board_requests where client_key=p_key and created_at>now()-interval '10 minutes')>=5 then raise exception 'RATE_LIMIT'; end if;
 if (select count(*) from public.board_requests)>=300 then raise exception 'DAILY_LIMIT'; end if;
 select coalesce(sum((metadata->>'size')::bigint),0) into used_bytes from storage.objects where bucket_id='board-files';
 if used_bytes+(select coalesce(sum(bytes),0) from public.board_requests where created_at>now()-interval '10 minutes')+p_bytes>943718400 then raise exception 'STORAGE_LIMIT'; end if;
 insert into public.board_requests(client_key,bytes) values(p_key,p_bytes) returning id into request_id;
 return request_id;
end $$;
revoke all on function public.board_admit(text,bigint) from public,anon,authenticated;
grant execute on function public.board_admit(text,bigint) to service_role;
insert into storage.buckets(id,name,public,file_size_limit) values('board-files','board-files',true,20971520);
