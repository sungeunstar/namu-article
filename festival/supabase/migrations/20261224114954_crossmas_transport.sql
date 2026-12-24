-- The stage and playback share a revision so two operators cannot race a cut.
alter table public.nx_stage add column if not exists film jsonb not null default '{"position":0,"duration":90,"playing":false,"anchor":0}';
do $upgrade$
begin
  if to_regprocedure('public.nx_event(text,jsonb)') is null then
    alter function public.nx_live(text,jsonb) rename to nx_event;
  end if;
end;
$upgrade$;
create or replace function public.nx_live(op text,p jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  stage public.nx_stage;
  result jsonb;
  t double precision;
  f jsonb;
  dur double precision;
  playhead double precision;
  running boolean;
  action text := p->>'action';
begin
  if op='film' then
    select * into strict stage from public.nx_stage for update;
    if stage.mode<>'opening' or (p->>'revision')::int is distinct from stage.revision then return '{"error":"stale"}'; end if;
    t := extract(epoch from clock_timestamp());
    f := stage.film;
    dur := (f->>'duration')::double precision;
    running := (f->>'playing')::boolean;
    playhead := (f->>'position')::double precision;
    if running then playhead := least(dur,playhead+greatest(0,t-(f->>'anchor')::double precision)); end if;
    case action
      when 'play' then
        if playhead>=dur then playhead:=0; end if;
        if playhead=0 then dur:=coalesce((p->>'duration')::double precision,dur); end if;
        running:=true;
      when 'restart' then playhead:=0; running:=true; dur:=(p->>'duration')::double precision;
      when 'pause' then running:=false;
      when 'stop' then playhead:=0; running:=false; t:=0;
      when 'next' then playhead:=least(dur,(floor(playhead*9/dur+0.00001)+1)*dur/9);
      when 'previous' then playhead:=greatest(0,(floor(playhead*9/dur+0.00001)-1)*dur/9);
      else return '{"error":"stale"}';
    end case;
    if dur is null or dur not between 18 and 1800 then return '{"error":"stale"}'; end if;
    update public.nx_stage set revision=revision+1,
      film=jsonb_build_object('duration',dur,'position',playhead,'playing',running and playhead<dur,'anchor',t);
    update public.nx_pulse set stamp=clock_timestamp() where topic='stage';
    return '{"ok":true}';
  end if;
  result := public.nx_event(op,p);
  if op='control' and result->>'ok'='true' then
    update public.nx_stage set film=film||'{"position":0,"playing":false,"anchor":0}'::jsonb
      where mode<>'opening' and film->>'anchor'<>'0';
  elsif op in ('admin','screen') then
    select film into strict f from public.nx_stage;
    result := result || jsonb_build_object('film',f,'serverTime',extract(epoch from clock_timestamp()));
  end if;
  return result;
end;
$$;
revoke execute on function public.nx_live(text,jsonb) from public, anon, authenticated;
grant execute on function public.nx_live(text,jsonb) to service_role;
