-- El backend usa la service_role key, que bypassa RLS pero no los GRANT.
--
-- `trimestres_config` se creó en 0011, después del `grant all on all tables`
-- de 0006. En el proyecto hospedado quedó sin SELECT/INSERT/UPDATE para
-- service_role, de ahí el error "permission denied for table trimestres_config"
-- al abrir Configuración / Trimestres.
--
-- Se repara esta tabla y se dejan los privilegios por defecto para que las
-- tablas y secuencias nuevas tampoco repitan el problema.

grant select, insert, update, delete on public.trimestres_config to service_role;

-- Cinturón y tirantes: cualquier tabla o secuencia de public que se haya
-- creado después de 0006 sin su grant explícito.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

alter default privileges for role postgres in schema public
  grant all on tables to service_role;

alter default privileges for role postgres in schema public
  grant all on sequences to service_role;
