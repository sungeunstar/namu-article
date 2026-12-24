-- All mutations use one transaction. Realtime carries invalidations, never the inbox or cue sheet.
create table public.nx_stage (
  singleton boolean primary key default true check (singleton),
  revision int not null default 1,
  cues jsonb not null check (jsonb_array_length(cues) between 1 and 100),
  pos int not null default 0 check (pos >= 0 and pos < jsonb_array_length(cues)),
  mode text not null default 'opening' check(mode in ('opening','performance','messages','gift','secret','closing')),
  accepting boolean not null default true,
  showing boolean not null default true,
  reactions boolean not null default true,
  featured uuid,
  reveal text not null default ''
);
insert into public.nx_stage(cues) values ('[
  {"name":"오프닝 및 MC 입장","mode":"opening","kind":"","song":""},
  {"name":"진행자 A · 진행자 B","mode":"performance","kind":"MC 인사","song":""},
  {"name":"가수 A · 가수 B","mode":"performance","kind":"듀엣 · LIVE","song":"성육신 (에레즈)"},
  {"name":"가수 C","mode":"performance","kind":"솔로 · LIVE","song":""},
  {"name":"마니또 선물 증정 1차","mode":"gift","kind":"","song":""},
  {"name":"가수 D","mode":"performance","kind":"솔로 · MR","song":"주를 바라보며 / 내 몸은 구주의 성전이니"},
  {"name":"가수 E · 가수 F","mode":"performance","kind":"듀엣 · LIVE","song":"다니엘"},
  {"name":"마니또 선물 증정 2차","mode":"gift","kind":"","song":""},
  {"name":"가수 G","mode":"performance","kind":"솔로 · MR","song":"차표한잔"},
  {"name":"주일학교","mode":"performance","kind":"단체 공연 · MR","song":""},
  {"name":"마니또 선물 증정 3차","mode":"gift","kind":"","song":""},
  {"name":"가수 H · 진행자 A · 가수 B","mode":"performance","kind":"트리오 · LIVE","song":"Because of Who You Are"},
  {"name":"마니또 선물 증정 4차","mode":"gift","kind":"","song":""},
  {"name":"비밀 특별무대","mode":"secret","kind":"","song":""},
  {"name":"클로징 및 단체사진","mode":"closing","kind":"","song":""}
]');
create table public.nx_letters (
  id uuid primary key default gen_random_uuid(),
  created timestamptz not null default clock_timestamp(),
  author text not null check(length(author) between 1 and 20),
  category text not null check(category in ('응원','감사','칭찬','MC에게 한마디')),
  body text not null check(length(body) between 1 and 200),
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  approved_at timestamptz
);
create index nx_letters_by_status on public.nx_letters(status,approved_at desc);
create table public.nx_limits (
  bucket text primary key, hits int not null, expires timestamptz not null
);
create table public.nx_pulse (
  topic text primary key, stamp timestamptz not null default clock_timestamp(), symbol text
);
insert into public.nx_pulse(topic) values ('stage'),('inbox'),('wall'),('reaction');
alter table public.nx_stage enable row level security;
alter table public.nx_letters enable row level security;
alter table public.nx_limits enable row level security;
alter table public.nx_pulse enable row level security;
revoke all on public.nx_stage,public.nx_letters,public.nx_limits,public.nx_pulse from public,anon,authenticated;
grant select,insert,update,delete on public.nx_stage,public.nx_letters,public.nx_limits,public.nx_pulse to service_role;
grant select on public.nx_pulse to anon,authenticated;
create policy nx_read on public.nx_pulse for select to anon,authenticated using (true);
alter publication supabase_realtime add table public.nx_pulse;

create function public.nx_allow(k text, cap int, seconds int) returns boolean
language sql security invoker set search_path='' as $$
  insert into public.nx_limits as t values(k,1,now()+make_interval(secs=>seconds))
  on conflict(bucket) do update set
    hits=case when t.expires<=now() then 1 else t.hits+1 end,
    expires=case when t.expires<=now() then excluded.expires else t.expires end
  returning hits<=cap;
$$;

create function public.nx_live(op text, p jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  s public.nx_stage;
  result jsonb;
  cue jsonb;
  target uuid;
  is_msg boolean := op='send';
begin
  if op='login' then
    return jsonb_build_object('allowed',public.nx_allow('login:'||(p->>'net'),10,120));
  end if;
  if op in ('guest','screen','admin') then
    select * into strict s from public.nx_stage;
    cue := s.cues->s.pos;
    result := jsonb_build_object('mode',s.mode,'accepting',s.accepting,'showing',s.showing,'reactions',s.reactions,
      'cue',case when s.mode=cue->>'mode' and s.mode in ('performance','gift') then cue end,
      'reveal',case when s.mode in ('gift','secret') then s.reveal else '' end);
    if op='guest' then return result; end if;
    if op='admin' then
      return to_jsonb(s)||jsonb_build_object('letters',coalesce((
        select jsonb_agg(m order by m.created desc) from public.nx_letters m),'[]'));
    end if;
    return result||jsonb_build_object('featured',case when s.showing and s.mode='messages' then s.featured end,
      'pulse',(select to_jsonb(r) from public.nx_pulse r where topic='reaction'),
      'letters',case when s.showing and s.mode='messages' then coalesce((
        select jsonb_agg(m order by approved_at desc) from (
          select id,author,body,category,approved_at from public.nx_letters
          where status='approved' and (s.featured is null or id=s.featured)
          order by approved_at desc limit 60) m),'[]') else '[]'::jsonb end);
  end if;
  if op in ('send','react') then
    select * into strict s from public.nx_stage for share;
    if (is_msg and not s.accepting) or (not is_msg and not s.reactions) then
      return '{"error":"paused"}';
    end if;
    if not public.nx_allow(op||':net:'||(p->>'net'),case when is_msg then 300 else 1200 end,10)
      or not public.nx_allow(op||':device:'||(p->>'device'),case when is_msg then 1 else 6 end,case when is_msg then 8 else 3 end)
    then return '{"error":"limit"}'; end if;
    if is_msg then
      insert into public.nx_letters(author,category,body) values(p->>'author',p->>'category',p->>'body');
      update public.nx_pulse set stamp=clock_timestamp() where topic='inbox';
    else
      update public.nx_pulse set stamp=clock_timestamp(),symbol=p->>'symbol' where topic='reaction';
    end if;
    return '{"ok":true}';
  end if;
  select * into strict s from public.nx_stage for update;
  if op='moderate' then
    target := (p->>'id')::uuid;
    if p->>'status'='delete' then
      delete from public.nx_letters where id=target and status=p->>'from';
    else
      update public.nx_letters set status=p->>'status',
        approved_at=case when p->>'status'='approved' then clock_timestamp() end
        where id=target and status=p->>'from';
    end if;
    if not found then return '{"error":"stale"}'; end if;
    if s.featured=target then
      update public.nx_stage set featured=null,revision=revision+1;
    end if;
    update public.nx_pulse set stamp=clock_timestamp() where topic='wall';
    return '{"ok":true}';
  end if;
  if op<>'control' or (p->>'revision')::int is distinct from s.revision then return '{"error":"stale"}'; end if;
  target := (p->>'featured')::uuid;
  if target is not null and not exists(select 1 from public.nx_letters where id=target and status='approved') then
    return '{"error":"stale"}';
  end if;
  update public.nx_stage set revision=revision+1, cues=p->'cues', pos=(p->>'pos')::int,mode=p->>'mode',
    accepting=(p->>'accepting')::boolean,showing=(p->>'showing')::boolean,reactions=(p->>'reactions')::boolean,
    reveal=p->>'reveal',featured=target;
  update public.nx_pulse set stamp=clock_timestamp() where topic='stage';
  return '{"ok":true}';
end;
$$;
revoke execute on function public.nx_live(text,jsonb),public.nx_allow(text,int,int) from public,anon,authenticated;
grant execute on function public.nx_live(text,jsonb),public.nx_allow(text,int,int) to service_role;
