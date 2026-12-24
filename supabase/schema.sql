-- FPL Paddock League veritabanı. Supabase > SQL Editor'de bir kez, tamamı birlikte çalıştırılır.
begin;

-- 1) Üyeler. Discord ile ilk girişte kendiliğinden oluşur.
create table public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 discord_id text unique,
 name text not null default 'Yarışçı' check(char_length(name) between 1 and 60),
 avatar text,
 pilot_id text unique check(pilot_id ~ '^[a-z0-9-]{2,40}$'),
 team_name text check(char_length(team_name) between 1 and 28),
 created_at timestamptz not null default now()
);

create function public.sync_profile() returns trigger
language plpgsql security definer set search_path='' as $$
declare meta jsonb:=coalesce(new.raw_user_meta_data,'{}'::jsonb);
begin
 -- Discord dışında açılan hesaba profil verilmez, profilsiz hesap kadro veya skor yazamaz.
 if new.raw_app_meta_data->>'provider' in ('email','phone') then return new; end if;
 insert into public.profiles(id,discord_id,name,avatar)
 values(new.id,meta->>'provider_id',
  left(coalesce(nullif(meta->'custom_claims'->>'global_name',''),nullif(meta->>'full_name',''),nullif(meta->>'name',''),'Yarışçı'),60),
  meta->>'avatar_url')
 on conflict(id) do update set name=excluded.name,avatar=excluded.avatar;
 return new;
end $$;
revoke execute on function public.sync_profile() from public,anon,authenticated;
create trigger on_auth_user_saved after insert or update of raw_user_meta_data on auth.users
 for each row execute function public.sync_profile();

-- 2) Kadro kilitleri: her etabın ilk oturumu. Takvim değişirse buradaki saat de değiştirilir.
create table public.locks(event_id text primary key,lock_at timestamptz not null);
insert into public.locks(event_id,lock_at) values
('miami','2026-12-25 21:00+03'),
('imola','2026-12-29 21:00+03'),
('monako','2027-01-01 21:00+03'),
('barcelona','2027-01-05 21:00+03'),
('kanada','2027-01-08 21:00+03'),
('avusturya','2027-01-12 21:00+03'),
('buyuk-britanya','2027-01-15 21:00+03'),
('belcika','2027-01-19 21:00+03'),
('macaristan','2027-01-22 21:00+03'),
('hollanda','2027-01-26 21:00+03'),
('italya','2027-01-29 21:00+03'),
('azerbaycan','2027-02-02 21:00+03'),
('singapur','2027-02-05 21:00+03'),
('abd','2027-02-09 21:00+03'),
('meksika','2027-02-12 21:00+03'),
('brezilya','2027-02-16 21:00+03'),
('las-vegas','2027-02-19 21:00+03'),
('katar','2027-02-23 21:00+03'),
('abu-dabi','2027-02-26 21:00+03');

-- 3) Fantasy kadroları. Puan saklanmaz, site yarış sonucundan hesaplar.
create table public.fantasy_entries(
 user_id uuid not null references public.profiles(id) on delete cascade,
 season int not null check(season=2),
 event_id text not null references public.locks(event_id),
 picks jsonb not null,
 updated_at timestamptz not null default now(),
 primary key(user_id,season,event_id),
 constraint picks_shape check(coalesce(
  jsonb_typeof(picks)='object' and pg_column_size(picks)<1200
  and jsonb_path_match(picks,'$.d.type()=="array" && $.d.size()==5 && $.t.type()=="array" && $.t.size()==2 && $.r.type()=="string" && $.c.type()=="string"')
  and not jsonb_path_exists(picks,'$.d[*] ? (@.type()!="string")')
  and not jsonb_path_exists(picks,'$.t[*] ? (@.type()!="string")')
  and coalesce(picks->>'chip','joker') in ('joker','kaptan3','oto','sigorta','sinirsiz'),false))
);

-- 4) Mini oyun rekorları.
create table public.game_scores(
 user_id uuid not null references public.profiles(id) on delete cascade,
 game text not null,
 score int not null,
 detail text not null default '' check(char_length(detail)<=80),
 updated_at timestamptz not null default now(),
 primary key(user_id,game),
 constraint score_range check(case game
  when 'draft' then score between 0 and 4099
  when 'gunun' then score between 1 and 1000
  when 'isik' then score between 100 and 1000
  when 'pit' then score between 1420 and 20000
  when 'pist' then score between 1 and 1500
  when 'kim' then score between 1 and 1000
  when 'trafik' then score between 1 and 5000
  when 'fren' then score between 1 and 500
  when 'direksiyon' then score between 1 and 200
  when 'kur' then score between 1 and 1032
  when 'wordle' then score between 1 and 1000
  when 'kasa' then score between 1 and 500
  when 'duello' then score between 1 and 1000
  when 'arena' then score between 1 and 100000
  else false end)
);
-- Başka cihazdan gelen daha kötü skor rekorun üstüne yazılmaz.
create function public.keep_best() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.game in ('isik','pit') and new.score>=old.score) or (new.game not in ('isik','pit') and new.score<=old.score) then return null; end if;
 new.updated_at:=now();
 return new;
end $$;
create trigger keep_best before update on public.game_scores for each row execute function public.keep_best();

-- 5) Güvenlik. Satır kuralları açık, izinler tek tek veriliyor.
alter table public.profiles enable row level security;
alter table public.locks enable row level security;
alter table public.fantasy_entries enable row level security;
alter table public.game_scores enable row level security;

revoke all on public.profiles,public.locks,public.fantasy_entries,public.game_scores from anon,authenticated;
grant usage on schema public to anon,authenticated;
-- discord_id bilerek listede yok, siteden okunamaz.
grant select(id,name,avatar,pilot_id,team_name) on public.profiles to anon,authenticated;
grant update(pilot_id,team_name) on public.profiles to authenticated;
grant select on public.locks,public.fantasy_entries,public.game_scores to anon,authenticated;
grant insert(user_id,season,event_id,picks),update(user_id,season,event_id,picks) on public.fantasy_entries to authenticated;
grant insert(user_id,game,score,detail),update(user_id,game,score,detail) on public.game_scores to authenticated;

create policy "herkes gorur" on public.profiles for select using(true);
create policy "kendi profili" on public.profiles for update to authenticated
 using(id=(select auth.uid())) with check(id=(select auth.uid()));

create policy "herkes gorur" on public.locks for select using(true);

-- Rakip kadrolar ancak kilitten sonra görünür, kadro ancak kilide kadar değişir.
create policy "kilitten sonra acik" on public.fantasy_entries for select
 using(user_id=(select auth.uid()) or exists(select 1 from public.locks l where l.event_id=fantasy_entries.event_id and l.lock_at<=now()));
create policy "kilide kadar ekle" on public.fantasy_entries for insert to authenticated
 with check(user_id=(select auth.uid()) and exists(select 1 from public.locks l where l.event_id=fantasy_entries.event_id and l.lock_at>now()));
create policy "kilide kadar degistir" on public.fantasy_entries for update to authenticated
 using(user_id=(select auth.uid()) and exists(select 1 from public.locks l where l.event_id=fantasy_entries.event_id and l.lock_at>now()))
 with check(user_id=(select auth.uid()) and exists(select 1 from public.locks l where l.event_id=fantasy_entries.event_id and l.lock_at>now()));

create policy "herkes gorur" on public.game_scores for select using(true);
create policy "kendi skoru ekle" on public.game_scores for insert to authenticated with check(user_id=(select auth.uid()));
create policy "kendi skoru degistir" on public.game_scores for update to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- 6) Tahmin Ligi. Kurallar kadrolarla aynı: kilide kadar gizli ve değişebilir, sonra açık ve sabit.
create table public.predictions(
 user_id uuid not null references public.profiles(id) on delete cascade,
 season int not null check(season=2),
 event_id text not null references public.locks(event_id),
 picks jsonb not null,
 updated_at timestamptz not null default now(),
 primary key(user_id,season,event_id),
 constraint prediction_shape check(coalesce(
  jsonb_typeof(picks)='object' and pg_column_size(picks)<900
  and jsonb_path_match(picks,'$.o.type()=="array" && $.o.size()==10 && $.p.type()=="string" && $.f.type()=="string" && $.c.type()=="string" && $.n.type()=="string"')
  and not jsonb_path_exists(picks,'$.o[*] ? (@.type()!="string")')
  and picks->>'n' in ('0-2','3-4','5-6','7+'),false))
);
create index predictions_event on public.predictions(event_id);
alter table public.predictions enable row level security;
revoke all on public.predictions from anon,authenticated;
grant select on public.predictions to anon,authenticated;
grant insert(user_id,season,event_id,picks),update(user_id,season,event_id,picks) on public.predictions to authenticated;
create policy "kilitten sonra acik" on public.predictions for select
 using(user_id=(select auth.uid()) or exists(select 1 from public.locks l where l.event_id=predictions.event_id and l.lock_at<=now()));
create policy "kilide kadar ekle" on public.predictions for insert to authenticated
 with check(user_id=(select auth.uid()) and exists(select 1 from public.locks l where l.event_id=predictions.event_id and l.lock_at>now()));
create policy "kilide kadar degistir" on public.predictions for update to authenticated
 using(user_id=(select auth.uid()) and exists(select 1 from public.locks l where l.event_id=predictions.event_id and l.lock_at>now()))
 with check(user_id=(select auth.uid()) and exists(select 1 from public.locks l where l.event_id=predictions.event_id and l.lock_at>now()));
-- 7) Takım patronları. Bir hesap ya pilottur ya patron, ikisi de değilse izleyicidir.
alter table public.profiles add column boss_team text unique
 check(boss_team in ('McLaren','Red Bull','Aston Martin','Haas','Williams','Ferrari','Mercedes','Alpine','Racing Bulls','Kick Sauber'));
alter table public.profiles add constraint tek_rol check(pilot_id is null or boss_team is null);
grant select(boss_team),update(boss_team) on public.profiles to authenticated;
grant select(boss_team) on public.profiles to anon;

-- Patron hedefi: takımın pazar yarışından alacağı puan. Kilide kadar gizli, yalnızca patronlar yazabilir.
create table public.boss_targets(
 user_id uuid not null references public.profiles(id) on delete cascade,
 season int not null check(season=2),
 event_id text not null references public.locks(event_id),
 target int not null check(target between 0 and 43),
 updated_at timestamptz not null default now(),
 primary key(user_id,season,event_id)
);
create index boss_targets_event on public.boss_targets(event_id);
alter table public.boss_targets enable row level security;
revoke all on public.boss_targets from anon,authenticated;
grant select on public.boss_targets to anon,authenticated;
grant insert(user_id,season,event_id,target),update(user_id,season,event_id,target) on public.boss_targets to authenticated;
create policy "kilitten sonra acik" on public.boss_targets for select
 using(user_id=(select auth.uid()) or exists(select 1 from public.locks l where l.event_id=boss_targets.event_id and l.lock_at<=now()));
create policy "patron kilide kadar ekler" on public.boss_targets for insert to authenticated
 with check(user_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.boss_team is not null)
  and exists(select 1 from public.locks l where l.event_id=boss_targets.event_id and l.lock_at>now()));
create policy "patron kilide kadar degistirir" on public.boss_targets for update to authenticated
 using(user_id=(select auth.uid()) and exists(select 1 from public.locks l where l.event_id=boss_targets.event_id and l.lock_at>now()))
 with check(user_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.boss_team is not null)
  and exists(select 1 from public.locks l where l.event_id=boss_targets.event_id and l.lock_at>now()));
commit;

-- Kart albümü: Paket aç oyununun kaydı. Yalnızca sahibi okur ve yazar.
create table public.albums(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 data jsonb not null check(jsonb_typeof(data)='object' and pg_column_size(data)<60000),
 updated_at timestamptz not null default now(),
 -- paket.js içindeki edition ile aynı olmalı, eski sürümün kayıtları reddedilir.
 constraint album_edition check(coalesce(data->>'v','')='3')
);
alter table public.albums enable row level security;
revoke all on public.albums from anon,authenticated;
grant select on public.albums to authenticated;
grant insert(user_id,data),update(user_id,data) on public.albums to authenticated;
create policy "kendi albumu" on public.albums for select to authenticated using(user_id=(select auth.uid()));
create policy "kendi albumunu ekle" on public.albums for insert to authenticated with check(user_id=(select auth.uid()));
create policy "kendi albumunu degistir" on public.albums for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- VS arenası: arena.sql
