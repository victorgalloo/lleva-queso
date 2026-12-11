-- ¿La quesadilla lleva queso? · esquema
create table if not exists public.equipos (
  lado text primary key check (lado in ('con','sin')),
  jalones bigint not null default 0
);
insert into public.equipos (lado, jalones) values ('con',0),('sin',0)
  on conflict (lado) do nothing;

alter table public.equipos enable row level security;
drop policy if exists "lectura publica" on public.equipos;
create policy "lectura publica" on public.equipos for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.equipos from anon, authenticated;

create or replace function public.jalar(p_lado text, p_n int)
returns table (lado text, jalones bigint)
language plpgsql security definer set search_path = public as $$
declare n int := greatest(1, least(coalesce(p_n,1), 30));
begin
  if p_lado not in ('con','sin') then raise exception 'lado invalido'; end if;
  return query update public.equipos e set jalones = e.jalones + n
    where e.lado = p_lado returning e.lado, e.jalones;
end $$;
revoke all on function public.jalar(text,int) from public;
grant execute on function public.jalar(text,int) to anon, authenticated;

do $$ begin
  alter publication supabase_realtime add table public.equipos;
exception when duplicate_object then null; end $$;
