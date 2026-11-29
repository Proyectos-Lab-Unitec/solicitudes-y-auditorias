-- Los ítems de compra son piezas individuales (computadoras, monitores, etc.):
-- se elimina la unidad y la cantidad pasa a ser un entero entre 1 y 9999.

alter table public.solicitudes_compra_detalle
  drop constraint if exists solicitudes_compra_detalle_cantidad_check;

alter table public.solicitudes_compra_detalle
  alter column cantidad type integer using round(cantidad)::integer;

alter table public.solicitudes_compra_detalle
  add constraint solicitudes_compra_detalle_cantidad_check
  check (cantidad between 1 and 9999);

alter table public.solicitudes_compra_detalle
  drop column if exists item_unidad;

alter table public.catalogo_compra
  drop column if exists unidad;

create or replace function public.insertar_lineas_compra(
  p_solicitud_id uuid,
  p_lineas jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_linea jsonb;
  v_item public.catalogo_compra%rowtype;
  v_item_id uuid;
  v_cantidad numeric;
  v_orden int := 0;
begin
  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' then
    raise exception 'Agrega al menos un ítem a la solicitud.'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_lineas) = 0 then
    raise exception 'Agrega al menos un ítem a la solicitud.'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_lineas) > 100 then
    raise exception 'Una solicitud no puede tener más de 100 ítems.'
      using errcode = '22023';
  end if;

  for v_linea in select * from jsonb_array_elements(p_lineas)
  loop
    v_item_id := nullif(btrim(v_linea ->> 'item_id'), '')::uuid;

    if v_item_id is null then
      raise exception 'Hay una línea sin ítem.' using errcode = '22023';
    end if;

    v_cantidad := (v_linea ->> 'cantidad')::numeric;

    if v_cantidad is null
      or v_cantidad <> trunc(v_cantidad)
      or v_cantidad < 1
      or v_cantidad > 9999 then
      raise exception 'La cantidad debe ser un número entero entre 1 y 9999.'
        using errcode = '22023';
    end if;

    select * into v_item
    from public.catalogo_compra
    where id = v_item_id and activo;

    if not found then
      raise exception 'Uno de los ítems no existe o está inactivo.'
        using errcode = '22023';
    end if;

    v_orden := v_orden + 1;

    insert into public.solicitudes_compra_detalle (
      solicitud_id,
      item_id,
      item_nombre,
      cantidad,
      orden
    )
    values (
      p_solicitud_id,
      v_item.id,
      v_item.nombre,
      v_cantidad::integer,
      v_orden
    );
  end loop;
exception
  when unique_violation then
    raise exception 'No se puede repetir el mismo ítem en la solicitud.'
      using errcode = '23505';
end;
$$;

revoke all on function public.insertar_lineas_compra(uuid, jsonb)
  from public, anon, authenticated;
