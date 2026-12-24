alter table public.nx_letters add column if not exists slide_id uuid;
create index if not exists nx_letters_slide_created on public.nx_letters(slide_id,created desc) where status='approved';

-- IDs travel with the cue through edits and reordering.
update public.nx_stage s set cues=(
  select jsonb_agg(c || jsonb_build_object('id',gen_random_uuid()) order by i)
  from jsonb_array_elements(s.cues) with ordinality t(c,i)
),film=case when mode='opening' and (film->>'anchor')::float=0 then
  jsonb_build_object('playing',true,'loop',true,'position',0,'duration',120,'anchor',extract(epoch from clock_timestamp()))
  else film end
where cues->0->>'id' is null;

create or replace function public.nx_event(op text, p jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  s public.nx_stage;
  result jsonb;
  cue jsonb;
  target uuid;
  dest int;
  ordered jsonb;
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
    result:=result||jsonb_build_object('pos',s.pos,'total',jsonb_array_length(s.cues),'slideId',cue->>'id');
    if op='guest' then return result; end if;
    if op='admin' then
      return to_jsonb(s)||jsonb_build_object('letters',coalesce((
        select jsonb_agg(m order by m.created desc) from public.nx_letters m),'[]'));
    end if;
    return result||jsonb_build_object('revision',s.revision,'featured',case when s.showing and s.mode='messages' then s.featured end,
      'pulse',(select to_jsonb(r) from public.nx_pulse r where topic='reaction'),
      'letters',case when s.showing then coalesce((
        select jsonb_agg(m order by approved_at desc) from (
          select id,author,body,category,approved_at from public.nx_letters
          where status='approved' and (s.mode='messages' or slide_id=(cue->>'id')::uuid) and (s.featured is null or id=s.featured)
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
      insert into public.nx_letters(author,category,body,status,approved_at,slide_id)
        values(p->>'author',p->>'category',p->>'body','approved',clock_timestamp(),(s.cues->s.pos->>'id')::uuid);
      update public.nx_pulse set stamp=clock_timestamp() where topic='wall';
    else
      update public.nx_pulse set stamp=clock_timestamp(),symbol=p->>'symbol' where topic='reaction';
    end if;
    return '{"ok":true}';
  end if;
  select * into strict s from public.nx_stage for update;
  if op='step' then
    if (p->>'revision')::int is distinct from s.revision then return '{"error":"stale"}'; end if;
    dest:=s.pos+(p->>'delta')::int;
    if dest<0 or dest>=jsonb_array_length(s.cues) then return '{"error":"stale"}'; end if;
    cue:=s.cues->dest;
    update public.nx_stage set pos=dest,mode=cue->>'mode',revision=revision+1,reveal='',featured=null,showing=true,
      film=film||jsonb_build_object('playing',cue->>'mode'='opening','loop',cue->>'mode'='opening','position',0,
        'anchor',case when cue->>'mode'='opening' then extract(epoch from clock_timestamp()) else 0 end) where singleton=true;
    update public.nx_pulse set stamp=clock_timestamp() where topic='stage';
    return '{"ok":true}';
  end if;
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
      update public.nx_stage set featured=null,revision=revision+1 where singleton=true;
    end if;
    update public.nx_pulse set stamp=clock_timestamp() where topic='wall';
    return '{"ok":true}';
  end if;
  if op<>'control' or (p->>'revision')::int is distinct from s.revision then return '{"error":"stale"}'; end if;
  target := (p->>'featured')::uuid;
  if target is not null and not exists(select 1 from public.nx_letters where id=target and status='approved') then
    return '{"error":"stale"}';
  end if;
  select jsonb_agg(case when c->>'id' is null then c||jsonb_build_object('id',gen_random_uuid()) else c end order by i)
    into ordered from jsonb_array_elements(p->'cues') with ordinality t(c,i);
  if (select count(distinct c->>'id') from jsonb_array_elements(ordered) c)<>jsonb_array_length(ordered)
    then return '{"error":"stale"}'; end if;
  update public.nx_stage set revision=revision+1, cues=ordered, pos=(p->>'pos')::int,mode=p->>'mode',
    accepting=(p->>'accepting')::boolean,showing=(p->>'showing')::boolean,reactions=(p->>'reactions')::boolean,
    reveal=p->>'reveal',featured=target where singleton=true;
  update public.nx_pulse set stamp=clock_timestamp() where topic='stage';
  return '{"ok":true}';
end;
$$;
