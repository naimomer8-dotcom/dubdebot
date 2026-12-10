-- gift links (?gift=<code>): courses unlocked without a paid plan
alter table public.users add column if not exists gift_courses integer[] not null default '{}';
