-- VS arenası. schema.sql'den sonra çalıştırılır.
-- Kapalı kartı rakip göremesin diye bütün hamleler buradaki işlevlerden geçer, tablolara siteden yazılamaz.
begin;
create schema if not exists ozel;
revoke all on schema ozel from public,anon,authenticated;

-- Kartların arenadaki yedi özelliği: hız, yarış, istikrar, lastik, sıralama, disiplin, start.
-- Reytingler değiştiğinde (her yarıştan sonra) site ile aynı değerler buraya da yazılır.
create table public.arena_cards(key text primary key,v smallint[] not null check(array_length(v,1)=7));

create table public.arena_matches(
 id bigint generated always as identity primary key,
 a uuid not null references public.profiles(id) on delete cascade,
 b uuid references public.profiles(id) on delete cascade,
 rival uuid references public.profiles(id) on delete cascade,
 state text not null default 'open' check(state in ('open','play','done','cancelled')),
 first_a boolean not null default (random()<.5),
 asked smallint check(asked between 0 and 6),
 rounds jsonb not null default '[]',
 power_a int,
 power_b int,
 winner uuid references public.profiles(id) on delete set null,
 ended text check(ended in ('bitti','pes','sure')),
 prize text,
 created_at timestamptz not null default now(),
 moved_at timestamptz not null default now()
);
create index arena_matches_state on public.arena_matches(state);
create index arena_matches_a on public.arena_matches(a);
create index arena_matches_b on public.arena_matches(b);
create index arena_matches_rival on public.arena_matches(rival);
create index arena_matches_winner on public.arena_matches(winner);

-- Eller: yalnızca sahibi görür. deck içindeki * işareti, parlak kopyanın verildiğini söyler.
create table public.arena_hands(
 match_id bigint not null references public.arena_matches(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 deck text[] not null,
 cards text[] not null,
 hidden text,
 primary key(match_id,user_id)
);
create index arena_hands_user on public.arena_hands(user_id);

alter table public.arena_cards enable row level security;
alter table public.arena_matches enable row level security;
alter table public.arena_hands enable row level security;
revoke all on public.arena_cards,public.arena_matches,public.arena_hands from anon,authenticated;
grant select on public.arena_matches to anon,authenticated;
grant select on public.arena_hands to authenticated;
create policy "herkes izler" on public.arena_matches for select using(true);
create policy "kendi eli" on public.arena_hands for select to authenticated using(user_id=(select auth.uid()));

-- Arena galibiyetini yalnızca sunucu yazar.
drop policy "kendi skoru ekle" on public.game_scores;
drop policy "kendi skoru degistir" on public.game_scores;
create policy "kendi skoru ekle" on public.game_scores for insert to authenticated with check(user_id=(select auth.uid()) and game<>'arena');
create policy "kendi skoru degistir" on public.game_scores for update to authenticated
 using(user_id=(select auth.uid()) and game<>'arena') with check(user_id=(select auth.uid()) and game<>'arena');

-- Albümde out: arenaya giden kartlar, back: geri dönen maçlar, won: rakipten kazanılan kart. Eski bir sekme bu defteri silemez.
create function ozel.album_kontrol() returns trigger language plpgsql set search_path='' as $$
declare l text;
begin
 foreach l in array array['out','back','won'] loop
  if exists(select 1 from jsonb_object_keys(coalesce(old.data->l,'{}'::jsonb)) k where not coalesce(new.data->l,'{}'::jsonb) ? k) then raise exception 'album_eski'; end if;
 end loop;
 return new;
end $$;
create trigger album_kontrol before update on public.albums for each row execute function ozel.album_kontrol();

create function ozel.simdi() returns jsonb language sql volatile set search_path='' as
 $$select jsonb_build_object('at',floor(extract(epoch from clock_timestamp())*1000)::bigint)$$;

create function ozel.album_al(p_user uuid,p_match bigint,p_keys text[]) returns text[]
language plpgsql set search_path='' as $$
declare d jsonb;k text;n int;sh int;given text[]:='{}';
begin
 select data into d from public.albums where user_id=p_user for update;
 if d is null then raise exception 'album_yok'; end if;
 foreach k in array p_keys loop
  n:=coalesce((d->'cards'->>k)::int,0);sh:=coalesce((d->'shine'->>k)::int,0);
  if n<1 then raise exception 'kart_yok'; end if;
  d:=case when n=1 then d #- array['cards',k] else jsonb_set(d,array['cards',k],to_jsonb(n-1)) end;
  if sh>n-1 then
   d:=case when sh=1 then d #- array['shine',k] else jsonb_set(d,array['shine',k],to_jsonb(sh-1)) end;
   given:=array_append(given,k||'*');
  else given:=array_append(given,k); end if;
 end loop;
 d:=d||jsonb_build_object('out',coalesce(d->'out','{}'::jsonb)||jsonb_build_object(p_match::text,to_jsonb(given)))||ozel.simdi();
 update public.albums set data=d,updated_at=now() where user_id=p_user;
 return given;
end $$;

create function ozel.album_ver(p_user uuid,p_match bigint) returns void
language plpgsql set search_path='' as $$
declare d jsonb;e text;k text;m text:=p_match::text;
begin
 select data into d from public.albums where user_id=p_user for update;
 if d is null or not coalesce(d->'out','{}'::jsonb) ? m or coalesce(d->'back','{}'::jsonb) ? m then return; end if;
 d:=jsonb_build_object('cards','{}'::jsonb,'shine','{}'::jsonb)||d;
 for e in select jsonb_array_elements_text(d->'out'->m) loop
  k:=rtrim(e,'*');
  d:=jsonb_set(d,array['cards',k],to_jsonb(coalesce((d->'cards'->>k)::int,0)+1));
  if e<>k then d:=jsonb_set(d,array['shine',k],to_jsonb(coalesce((d->'shine'->>k)::int,0)+1)); end if;
 end loop;
 d:=d||jsonb_build_object('back',coalesce(d->'back','{}'::jsonb)||jsonb_build_object(m,1))||ozel.simdi();
 update public.albums set data=d,updated_at=now() where user_id=p_user;
end $$;

-- Kaybedenin beş kartından biri kurayla kazananın albümüne geçer.
create function ozel.album_odul(p_user uuid,p_match bigint,p_from uuid) returns text
language plpgsql set search_path='' as $$
declare d jsonb;e text;k text;m text:=p_match::text;
begin
 select data into d from public.albums where user_id=p_user for update;
 if d is null or coalesce(d->'won','{}'::jsonb) ? m then return null; end if;
 select c into e from public.arena_hands h,unnest(h.deck) c where h.match_id=p_match and h.user_id=p_from order by random() limit 1;
 if e is null then return null; end if;
 k:=rtrim(e,'*');
 d:=jsonb_build_object('cards','{}'::jsonb,'shine','{}'::jsonb)||d;
 d:=jsonb_set(d,array['cards',k],to_jsonb(coalesce((d->'cards'->>k)::int,0)+1));
 if e<>k then d:=jsonb_set(d,array['shine',k],to_jsonb(coalesce((d->'shine'->>k)::int,0)+1)); end if;
 d:=d||jsonb_build_object('won',coalesce(d->'won','{}'::jsonb)||jsonb_build_object(m,e))||ozel.simdi();
 update public.albums set data=d,updated_at=now() where user_id=p_user;
 return e;
end $$;

-- Desteyi denetler, oyuncunun albümünü kilitler, deste gücünü döner. Kişi başı aynı anda tek maç.
create function ozel.arena_giris(p_user uuid,p_deck text[]) returns int
language plpgsql set search_path='' as $$
declare power int;n int;
begin
 if p_user is null or not exists(select 1 from public.profiles where id=p_user) then raise exception 'giris_yok'; end if;
 if coalesce(array_length(p_deck,1),0)<>5 or (select count(distinct x) from unnest(p_deck) x)<>5 then raise exception 'deste_bes'; end if;
 select count(*),round(avg((select avg(x) from unnest(c.v) x))) into n,power from public.arena_cards c where c.key=any(p_deck);
 if n<>5 then raise exception 'kart_arenada_yok'; end if;
 perform 1 from public.albums where user_id=p_user for update;
 if not found then raise exception 'album_yok'; end if;
 if exists(select 1 from public.arena_matches where state in ('open','play') and p_user in (a,b)) then raise exception 'macin_var'; end if;
 return power;
end $$;

-- Kaybedenin beş kartı geri dönmez. Kazananınki döner ve ödül kartını alır, berabere kalınırsa ikisi de alır.
create function ozel.arena_bitir(p_match bigint,p_winner uuid,p_how text) returns void
language plpgsql set search_path='' as $$
declare m public.arena_matches;
begin
 update public.arena_matches set state='done',winner=p_winner,ended=p_how,asked=null,moved_at=now() where id=p_match returning * into m;
 if p_winner is null then
  perform ozel.album_ver(m.a,p_match);perform ozel.album_ver(m.b,p_match);
 else
  perform ozel.album_ver(p_winner,p_match);
  update public.arena_matches set prize=ozel.album_odul(p_winner,p_match,case when p_winner=m.a then m.b else m.a end) where id=p_match;
  insert into public.game_scores(user_id,game,score)
   select p_winner,'arena',count(*) from public.arena_matches where winner=p_winner and state='done'
   on conflict(user_id,game) do update set score=excluded.score;
 end if;
end $$;

create function public.arena_open(p_deck text[],p_rival uuid default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();mid bigint;power int;given text[];
begin
 power:=ozel.arena_giris(me,p_deck);
 if p_rival=me then raise exception 'rakip_sensin'; end if;
 insert into public.arena_matches(a,rival,power_a) values(me,p_rival,power) returning id into mid;
 given:=ozel.album_al(me,mid,p_deck);
 insert into public.arena_hands(match_id,user_id,deck,cards) values(mid,me,given,p_deck);
 return mid;
end $$;

create function public.arena_join(p_match bigint,p_deck text[]) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();m public.arena_matches;power int;given text[];
begin
 if me is null then raise exception 'giris_yok'; end if;
 select * into m from public.arena_matches where id=p_match for update;
 if m.id is null or m.state<>'open' or m.created_at<now()-interval '24 hours' then raise exception 'mac_kapandi'; end if;
 if m.a=me then raise exception 'rakip_sensin'; end if;
 if m.rival is not null and m.rival<>me then raise exception 'davet_baskasina'; end if;
 power:=ozel.arena_giris(me,p_deck);
 given:=ozel.album_al(me,p_match,p_deck);
 insert into public.arena_hands(match_id,user_id,deck,cards) values(p_match,me,given,p_deck);
 update public.arena_matches set b=me,power_b=power,state='play',moved_at=now() where id=p_match;
end $$;

-- Sırası gelen kartını kapalı koyar, özelliği açıkça söyler. Bir özellik maçta bir kez seçilir.
create function public.arena_attack(p_match bigint,p_card text,p_attr int) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();m public.arena_matches;
begin
 select * into m from public.arena_matches where id=p_match for update;
 if m.id is null or m.state<>'play' then raise exception 'mac_kapandi'; end if;
 if me is null or m.asked is not null or me<>(case when (jsonb_array_length(m.rounds)%2=0)=m.first_a then m.a else m.b end) then raise exception 'sira_degil'; end if;
 if p_attr is null or p_attr not between 0 and 6 or exists(select 1 from jsonb_array_elements(m.rounds) r where (r->>'t')::int=p_attr) then raise exception 'ozellik_kapali'; end if;
 update public.arena_hands set hidden=p_card,cards=array_remove(cards,p_card) where match_id=p_match and user_id=me and p_card=any(cards);
 if not found then raise exception 'kart_yok'; end if;
 update public.arena_matches set asked=p_attr,moved_at=now() where id=p_match;
end $$;

create function public.arena_answer(p_match bigint,p_card text) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();m public.arena_matches;foe uuid;theirs text;x int;y int;gap int;lead int;total int;remain int;list jsonb;
begin
 select * into m from public.arena_matches where id=p_match for update;
 if m.id is null or m.state<>'play' then raise exception 'mac_kapandi'; end if;
 foe:=case when (jsonb_array_length(m.rounds)%2=0)=m.first_a then m.a else m.b end;
 if me is null or m.asked is null or me=foe or me not in (m.a,m.b) then raise exception 'sira_degil'; end if;
 update public.arena_hands set cards=array_remove(cards,p_card) where match_id=p_match and user_id=me and p_card=any(cards);
 if not found then raise exception 'kart_yok'; end if;
 select hidden into theirs from public.arena_hands where match_id=p_match and user_id=foe;
 update public.arena_hands set hidden=null where match_id=p_match and user_id=foe;
 select v[m.asked+1] into x from public.arena_cards where key=theirs;
 select v[m.asked+1] into y from public.arena_cards where key=p_card;
 -- Turda a ve x hep maçı açan oyuncuya aittir.
 list:=m.rounds||jsonb_build_array(case when foe=m.a then jsonb_build_object('t',m.asked,'a',theirs,'b',p_card,'x',x,'y',y) else jsonb_build_object('t',m.asked,'a',p_card,'b',theirs,'x',y,'y',x) end);
 update public.arena_matches set rounds=list,asked=null,moved_at=now() where id=p_match;
 select sum(sign((r->>'x')::int-(r->>'y')::int))::int,sum((r->>'x')::int-(r->>'y')::int)::int into lead,total from jsonb_array_elements(list) r;
 remain:=5-jsonb_array_length(list);
 if remain=0 or abs(lead)>remain then
  gap:=case when lead<>0 then lead else total end;
  perform ozel.arena_bitir(p_match,case when gap>0 then m.a when gap<0 then m.b end,'bitti');
 end if;
end $$;

-- Rakip gelmeden vazgeçen kartlarını geri alır, maç sırasında çıkan yenilir.
create function public.arena_leave(p_match bigint) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();m public.arena_matches;
begin
 select * into m from public.arena_matches where id=p_match for update;
 if me is null or m.id is null or not (me=m.a or me is not distinct from m.b) then raise exception 'mac_kapandi'; end if;
 if m.state='open' then
  update public.arena_matches set state='cancelled',moved_at=now() where id=p_match;
  perform ozel.album_ver(me,p_match);
 elsif m.state='play' then perform ozel.arena_bitir(p_match,case when me=m.a then m.b else m.a end,'pes');
 else raise exception 'mac_kapandi'; end if;
end $$;

-- Sırası gelen 24 saat oynamazsa bekleyen maçı alır.
create function public.arena_claim(p_match bigint) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();m public.arena_matches;attacker uuid;turn uuid;
begin
 select * into m from public.arena_matches where id=p_match for update;
 if m.id is null or m.state<>'play' or me is null or me not in (m.a,m.b) then raise exception 'mac_kapandi'; end if;
 attacker:=case when (jsonb_array_length(m.rounds)%2=0)=m.first_a then m.a else m.b end;
 turn:=case when m.asked is null then attacker when attacker=m.a then m.b else m.a end;
 if turn=me or m.moved_at>now()-interval '24 hours' then raise exception 'sure_dolmadi'; end if;
 perform ozel.arena_bitir(p_match,me,'sure');
end $$;

-- Kadrodan ayrılan pilotların kartlarından ligde kaçar adet kaldığını döner. Liste roster.js içindeki collectible ile aynıdır.
create function public.koleksiyon() returns table(kart text,adet int)
language sql stable security definer set search_path='' as $$
 select k,sum((a.data->'cards'->>k)::int)::int from public.albums a cross join unnest(array['p6','p6@avustralya','p6@bahreyn','p6@cin','p6@japonya','p6@suudi-arabistan','p31','p32','efe-candan','talha-aydinlik','asim-cakir','efe-yilmaz']) k
 where a.data->'cards'->>k ~ '^[0-9]{1,4}$' and a.data->>'v'='5' group by k
$$;
revoke execute on function public.koleksiyon() from public,anon;
grant execute on function public.koleksiyon() to authenticated;

revoke execute on all functions in schema ozel from public,anon,authenticated;
revoke execute on function public.arena_open(text[],uuid),public.arena_join(bigint,text[]),public.arena_attack(bigint,text,int),public.arena_answer(bigint,text),public.arena_leave(bigint),public.arena_claim(bigint) from public,anon;
grant execute on function public.arena_open(text[],uuid),public.arena_join(bigint,text[]),public.arena_attack(bigint,text,int),public.arena_answer(bigint,text),public.arena_leave(bigint),public.arena_claim(bigint) to authenticated;
commit;
