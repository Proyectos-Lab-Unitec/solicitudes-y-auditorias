-- Ajustes de auditorías 5S y de seguridad:
--   * El rol usuario puede leer y ejecutar auditorías.
--   * Solo el admin puede modificar los catálogos.
--   * Cada riesgo de seguridad puede tener varios hallazgos.

-- ============================================================================
-- Permisos
-- ============================================================================

create or replace function public.puede_leer_auditorias()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$ select public.tiene_rol('admin', 'usuario', 'consultor'); $$;

create or replace function public.puede_escribir_auditorias()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$ select public.tiene_rol('admin', 'usuario'); $$;

create or replace function public.puede_configurar_auditorias()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$ select public.tiene_rol('admin'); $$;

revoke all on function public.puede_leer_auditorias() from public, anon;
revoke all on function public.puede_escribir_auditorias() from public, anon;
revoke all on function public.puede_configurar_auditorias() from public, anon;

grant execute on function public.puede_leer_auditorias()
  to authenticated, service_role;
grant execute on function public.puede_escribir_auditorias()
  to authenticated, service_role;
grant execute on function public.puede_configurar_auditorias()
  to authenticated, service_role;

-- Los catálogos quedan reservados al administrador. Las auditorías ya creadas
-- conservan su copia, así que un usuario puede ejecutarlas sin tocar el catálogo.
do $$
declare
  tabla text;
begin
  foreach tabla in array array[
    'catalogo_pasos_5s',
    'catalogo_criterios_5s',
    'catalogo_riesgos_seguridad'
  ]
  loop
    execute format('drop policy if exists %I_insert on public.%I', tabla, tabla);
    execute format('drop policy if exists %I_update on public.%I', tabla, tabla);
    execute format('drop policy if exists %I_delete on public.%I', tabla, tabla);

    execute format(
      'create policy %I_insert on public.%I for insert to authenticated with check (public.puede_configurar_auditorias())',
      tabla, tabla
    );
    execute format(
      'create policy %I_update on public.%I for update to authenticated using (public.puede_configurar_auditorias()) with check (public.puede_configurar_auditorias())',
      tabla, tabla
    );
    execute format(
      'create policy %I_delete on public.%I for delete to authenticated using (public.puede_configurar_auditorias())',
      tabla, tabla
    );
  end loop;
end;
$$;

-- ============================================================================
-- Varios hallazgos por riesgo
-- ============================================================================

alter table public.auditorias_seguridad_respuestas
  add column if not exists hallazgos jsonb not null default '[]'::jsonb;

alter table public.auditorias_seguridad_respuestas
  drop constraint if exists auditorias_seguridad_respuestas_hallazgos_check;
alter table public.auditorias_seguridad_respuestas
  add constraint auditorias_seguridad_respuestas_hallazgos_check
  check (jsonb_typeof(hallazgos) = 'array');

-- Conserva los hallazgos capturados con el formato anterior.
update public.auditorias_seguridad_respuestas
set hallazgos = jsonb_build_array(
  jsonb_build_object(
    'hallazgo', coalesce(hallazgo, ''),
    'accion', coalesce(accion, ''),
    'responsable', coalesce(responsable, ''),
    'fechaCompromiso', coalesce(fecha_compromiso::text, '')
  )
)
where hallazgos = '[]'::jsonb
  and (
    hallazgo is not null
    or accion is not null
    or responsable is not null
    or fecha_compromiso is not null
  );
