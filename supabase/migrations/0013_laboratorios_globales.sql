-- Catálogo global de laboratorios para los módulos distintos de cómputo.
--
-- El módulo de auditorías de cómputo conserva su propia tabla `labs_computo`
-- porque solo trabaja con los cinco laboratorios de cómputo. Compras, 5S,
-- seguridad, mantenimiento y descarte usan esta tabla compartida.

create table if not exists public.laboratorios (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  ubicacion text,
  activo boolean not null default true,
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_laboratorios_nombre
  on public.laboratorios (nombre);

-- ---------------------------------------------------------------------------
-- Autorización
-- ---------------------------------------------------------------------------

create or replace function public.puede_leer_laboratorios()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.tiene_rol('admin', 'usuario', 'consultor', 'checklist');
$$;

revoke all on function public.puede_leer_laboratorios() from public, anon;
grant execute on function public.puede_leer_laboratorios()
  to authenticated, service_role;

alter table public.laboratorios enable row level security;

drop policy if exists "laboratorios_select" on public.laboratorios;
drop policy if exists "laboratorios_insert" on public.laboratorios;
drop policy if exists "laboratorios_update" on public.laboratorios;
drop policy if exists "laboratorios_delete" on public.laboratorios;

create policy "laboratorios_select"
  on public.laboratorios for select
  to authenticated
  using (public.puede_leer_laboratorios());

create policy "laboratorios_insert"
  on public.laboratorios for insert
  to authenticated
  with check (public.es_admin());

create policy "laboratorios_update"
  on public.laboratorios for update
  to authenticated
  using (public.es_admin())
  with check (public.es_admin());

create policy "laboratorios_delete"
  on public.laboratorios for delete
  to authenticated
  using (public.es_admin());

grant select, insert, update, delete on public.laboratorios
  to authenticated;
grant all on public.laboratorios to service_role;

-- ---------------------------------------------------------------------------
-- Timestamp de actualización
-- ---------------------------------------------------------------------------

create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

drop trigger if exists laboratorios_actualizado_en on public.laboratorios;
create trigger laboratorios_actualizado_en
  before update on public.laboratorios
  for each row execute function public.tocar_actualizado_en();

-- ---------------------------------------------------------------------------
-- Semilla de laboratorios oficiales
-- ---------------------------------------------------------------------------

insert into public.laboratorios (codigo, nombre, ubicacion)
select v.codigo, v.nombre, v.ubicacion
from (
  values
    ('AUT',  'Laboratorio de Automatización', null::text),
    ('BIO',  'Laboratorio de Biomedicina', null::text),
    ('CIV',  'Laboratorio de Civil', null::text),
    ('LC1',  'Laboratorio de Cómputo 1', null::text),
    ('LC2',  'Laboratorio de Cómputo 2', null::text),
    ('LC3',  'Laboratorio de Cómputo 3', null::text),
    ('LC4',  'Laboratorio de Cómputo 4', null::text),
    ('LC5',  'Laboratorio de Cómputo 5', null::text),
    ('ENE',  'Laboratorio de Energía', null::text),
    ('FIS',  'Laboratorio de Física', null::text),
    ('IND',  'Laboratorio de Industrial', null::text),
    ('IA',   'Laboratorio de Inteligencia Artificial', null::text),
    ('MYH',  'Laboratorio de Máquinas y Herramientas', null::text),
    ('MEC',  'Laboratorio de Mecatrónica', null::text),
    ('QUI',  'Laboratorio de Química', null::text),
    ('RED',  'Laboratorio de Redes', null::text),
    ('SOFT', 'Laboratorio de Software', null::text),
    ('TEL',  'Laboratorio de Telecomunicaciones', null::text),
    ('ELE',  'Laboratorio de Electrónica', null::text)
) as v(codigo, nombre, ubicacion)
where not exists (
  select 1
  from public.laboratorios l
  where l.codigo = v.codigo
     or lower(l.nombre) = lower(v.nombre)
);
