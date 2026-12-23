begin;
alter table public.tools add column if not exists recent timestamptz[] not null default '{}';
create or replace function public.tools_track_recent() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.kind in ('link','file') and new.hits>old.hits and new.last_hit is not null then
    new.recent := array_prepend(new.last_hit,old.recent[1:99]);
  end if;
  return new;
end;
$$;
revoke all on function public.tools_track_recent() from public, anon, authenticated;
create or replace trigger tools_recent before update of hits on public.tools for each row execute function public.tools_track_recent();
update public.tools set recent=array[last_hit] where kind in ('link','file') and last_hit is not null and cardinality(recent)=0;
commit;
