alter table public.board_posts add column owner_hash text, add column updated_at timestamptz not null default now(), add column locked boolean not null default false, add column resolved boolean not null default false, add column views integer not null default 0;
create table public.board_comments(id uuid primary key default gen_random_uuid(),post_id uuid not null references public.board_posts(id),parent_id uuid references public.board_comments(id),author text not null check(char_length(author) between 1 and 40),body text not null check(char_length(body) between 1 and 3000),owner_hash text not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),deleted_at timestamptz);
create index board_comments_post_idx on public.board_comments(post_id,created_at);
create table public.board_reactions(post_id uuid not null references public.board_posts(id),client_hash text not null,created_at timestamptz not null default now(),primary key(post_id,client_hash));
create table public.board_reads(post_id uuid not null references public.board_posts(id),client_hash text not null,created_at timestamptz not null default now(),primary key(post_id,client_hash));
create table public.board_reports(id uuid primary key default gen_random_uuid(),post_id uuid not null references public.board_posts(id),reason text not null check(char_length(reason) between 1 and 1000),client_hash text not null,created_at timestamptz not null default now(),handled boolean not null default false);
create table public.board_admin_sessions(token_hash text primary key,code text unique not null,approved boolean not null default false,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '12 hours');
create table public.board_audit(id bigint generated always as identity primary key,action text not null,post_id uuid,actor_hash text not null,created_at timestamptz not null default now());
alter table public.board_comments enable row level security;
alter table public.board_reactions enable row level security;
alter table public.board_reads enable row level security;
alter table public.board_reports enable row level security;
alter table public.board_admin_sessions enable row level security;
alter table public.board_audit enable row level security;
revoke all on public.board_comments,public.board_reactions,public.board_reads,public.board_reports,public.board_admin_sessions,public.board_audit from anon,authenticated;
grant all on public.board_comments,public.board_reactions,public.board_reads,public.board_reports,public.board_admin_sessions,public.board_audit to service_role;
grant usage,select on sequence public.board_audit_id_seq to service_role;
create function public.board_action_gate(p_key text,p_limit integer) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(8041202);
 delete from public.board_requests where created_at<now()-interval '1 day';
 if (select count(*) from public.board_requests where client_key=p_key and created_at>now()-interval '10 minutes')>=least(p_limit,60) then return false;end if;
 insert into public.board_requests(client_key,bytes) values(p_key,0);return true;
end $$;
revoke all on function public.board_action_gate(text,integer) from public,anon,authenticated;
grant execute on function public.board_action_gate(text,integer) to service_role;
create function public.board_track(p_id uuid,p_hash text,p_kind text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare n integer; liked boolean;
begin
 perform 1 from public.board_posts where id=p_id and deleted_at is null for update;
 if not found then raise exception 'NOT_FOUND';end if;
 if p_kind='view' then
 insert into public.board_reads(post_id,client_hash) values(p_id,p_hash) on conflict do nothing;
 get diagnostics n=row_count;
 if n>0 then update public.board_posts set views=views+1 where id=p_id;end if;
 elsif p_kind='like' then
 delete from public.board_reactions where post_id=p_id and client_hash=p_hash;
 get diagnostics n=row_count;
 if n=0 then insert into public.board_reactions(post_id,client_hash) values(p_id,p_hash);end if;
 else raise exception 'BAD_KIND';end if;
 select exists(select 1 from public.board_reactions where post_id=p_id and client_hash=p_hash) into liked;
 return jsonb_build_object('views',(select views from public.board_posts where id=p_id),'likes',(select count(*) from public.board_reactions where post_id=p_id),'liked',liked);
end $$;
revoke all on function public.board_track(uuid,text,text) from public,anon,authenticated;
grant execute on function public.board_track(uuid,text,text) to service_role;
