alter table public.board_posts add column room text not null default 'general';
update public.board_posts set room=case when category='공지' then 'notices' when category in ('작업 자료','교육') then 'documents' else 'general' end;
alter table public.board_posts add constraint board_posts_room_check check(room in ('notices','general','questions','handover','documents','photos','videos','forms'));
create index board_posts_room_created_idx on public.board_posts(room,pinned desc,created_at desc) where deleted_at is null;
