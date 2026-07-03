-- ═══════════════════════════════════════════════════════════════════════════
-- 0004_realtime_responses.sql
-- Habilita Postgres Changes (CDC) sobre `responses`, para que el panel admin
-- reciba en tiempo real las entregas de los participantes (progreso agregado).
--
-- Presence y Broadcast NO requieren esto: no son Postgres Changes.
-- El lado del participante usa Broadcast para enterarse del desbloqueo, así
-- que `workshops` no necesita estar en la publicación.
-- ═══════════════════════════════════════════════════════════════════════════

-- Agregar responses a la publicación de Realtime (idempotente vía catálogo).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'responses'
  ) then
    alter publication supabase_realtime add table responses;
  end if;
end $$;
