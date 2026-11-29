-- Catálogo de ítems de compra y sus categorías.
--
-- Las categorías viven en su propia tabla para que renombrar una categoría
-- actualice todos los ítems. Al crear o editar un ítem se puede escribir una
-- categoría nueva: la Server Action la resuelve o la crea.

create table if not exists public.categorias_compra (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  activo boolean not null default true,
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create unique index if not exists categorias_compra_nombre_unico
  on public.categorias_compra (lower(nombre));

create table if not exists public.catalogo_compra (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  unidad text not null default 'Unidad',
  categoria_id uuid references public.categorias_compra (id) on delete set null,
  imagen_path text,
  activo boolean not null default true,
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create unique index if not exists catalogo_compra_nombre_unico
  on public.catalogo_compra (lower(nombre));

create index if not exists idx_catalogo_compra_categoria
  on public.catalogo_compra (categoria_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.categorias_compra enable row level security;
alter table public.catalogo_compra enable row level security;

drop policy if exists "categorias_compra_select" on public.categorias_compra;
drop policy if exists "categorias_compra_insert" on public.categorias_compra;
drop policy if exists "categorias_compra_update" on public.categorias_compra;
drop policy if exists "categorias_compra_delete" on public.categorias_compra;

create policy "categorias_compra_select"
  on public.categorias_compra for select
  to authenticated
  using (public.puede_leer_solicitudes());

create policy "categorias_compra_insert"
  on public.categorias_compra for insert
  to authenticated
  with check (public.es_admin());

create policy "categorias_compra_update"
  on public.categorias_compra for update
  to authenticated
  using (public.es_admin())
  with check (public.es_admin());

create policy "categorias_compra_delete"
  on public.categorias_compra for delete
  to authenticated
  using (public.es_admin());

drop policy if exists "catalogo_compra_select" on public.catalogo_compra;
drop policy if exists "catalogo_compra_insert" on public.catalogo_compra;
drop policy if exists "catalogo_compra_update" on public.catalogo_compra;
drop policy if exists "catalogo_compra_delete" on public.catalogo_compra;

create policy "catalogo_compra_select"
  on public.catalogo_compra for select
  to authenticated
  using (public.puede_leer_solicitudes());

create policy "catalogo_compra_insert"
  on public.catalogo_compra for insert
  to authenticated
  with check (public.es_admin());

create policy "catalogo_compra_update"
  on public.catalogo_compra for update
  to authenticated
  using (public.es_admin())
  with check (public.es_admin());

create policy "catalogo_compra_delete"
  on public.catalogo_compra for delete
  to authenticated
  using (public.es_admin());

grant select, insert, update, delete on public.categorias_compra
  to authenticated;
grant select, insert, update, delete on public.catalogo_compra
  to authenticated;
grant all on public.categorias_compra to service_role;
grant all on public.catalogo_compra to service_role;

-- ---------------------------------------------------------------------------
-- Actualización de timestamps
-- ---------------------------------------------------------------------------

drop trigger if exists categorias_compra_actualizado_en
  on public.categorias_compra;
create trigger categorias_compra_actualizado_en
  before update on public.categorias_compra
  for each row execute function public.tocar_actualizado_en();

drop trigger if exists catalogo_compra_actualizado_en
  on public.catalogo_compra;
create trigger catalogo_compra_actualizado_en
  before update on public.catalogo_compra
  for each row execute function public.tocar_actualizado_en();

-- ---------------------------------------------------------------------------
-- Resolución de categorías desde el formulario de ítem
-- ---------------------------------------------------------------------------

create or replace function public.resolver_categoria_compra(
  p_nombre text,
  p_creado_por uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_nombre text;
begin
  v_nombre := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));

  if v_nombre = '' then
    return null;
  end if;

  if char_length(v_nombre) > 40 then
    raise exception 'El nombre de la categoría no puede superar 40 caracteres.'
      using errcode = '22023';
  end if;

  select id into v_id
  from public.categorias_compra
  where lower(nombre) = lower(v_nombre);

  if v_id is not null then
    if not exists (
      select 1 from public.categorias_compra
      where id = v_id and activo
    ) then
      raise exception 'La categoría "%" está desactivada.', v_nombre
        using errcode = '22023';
    end if;

    return v_id;
  end if;

  insert into public.categorias_compra (nombre, creado_por)
  values (v_nombre, p_creado_por)
  returning id into v_id;

  return v_id;
exception
  when unique_violation then
    select id into v_id
    from public.categorias_compra
    where lower(nombre) = lower(v_nombre);

    return v_id;
end;
$$;

revoke all on function public.resolver_categoria_compra(text, uuid)
  from public, anon, authenticated;
grant execute on function public.resolver_categoria_compra(text, uuid)
  to service_role;

-- ---------------------------------------------------------------------------
-- Categorías iniciales
-- ---------------------------------------------------------------------------

insert into public.categorias_compra (nombre)
select v.nombre
from (
  values
    ('Cómputo'),
    ('Laboratorio'),
    ('Oficina'),
    ('Redes'),
    ('Otros')
) as v(nombre)
where not exists (
  select 1 from public.categorias_compra c
  where lower(c.nombre) = lower(v.nombre)
);

-- ---------------------------------------------------------------------------
-- Imágenes de ítems
-- ---------------------------------------------------------------------------
-- Bucket público de lectura; la escritura se hace con service_role desde la
-- Server Action, que valida tipo y tamaño.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'catalogo-compra',
  'catalogo-compra',
  true,
  2097152,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "catalogo_compra_lectura_publica" on storage.objects;
create policy "catalogo_compra_lectura_publica"
  on storage.objects for select
  to public
  using (bucket_id = 'catalogo-compra');
