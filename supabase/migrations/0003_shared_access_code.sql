-- ═══════════════════════════════════════════════════════════════════════════
-- 0003_shared_access_code.sql
-- Modelo de acceso: UN código compartido por workshop (no uno por participante).
-- El participante escribe nombre + código del workshop; su fila se crea al vuelo.
--
-- Incluye la RPC redeem_access_code(): función SECURITY DEFINER que valida el
-- código y crea el participante, resolviendo el huevo-y-gallina de RLS
-- (el anon no puede leer `participants` para validar antes de tener identidad).
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Cambios de schema ───────────────────────────────────────────────────────

-- El código ahora vive en el workshop (compartido por todos sus participantes).
alter table workshops
  add column if not exists access_code text;

-- Único entre workshops (dos workshops no pueden compartir el mismo código).
create unique index if not exists workshops_access_code_key
  on workshops (access_code);

-- participants.access_code deja de ser obligatorio: el código ya no es
-- por-participante. Se conserva la columna por si en el futuro se quiere un
-- código individual, pero se vuelve nullable.
alter table participants
  alter column access_code drop not null;

-- ── RPC: canje de código de acceso ──────────────────────────────────────────
-- Devuelve JSON con forma discriminada por `ok`:
--   éxito:  { "ok": true,  "participant_id": uuid, "workshop_id": uuid, "name": text }
--   error:  { "ok": false, "error": "invalid_code" | "not_started" | "finished" }
--
-- SECURITY DEFINER: corre con los privilegios del owner (bypassa RLS) SOLO
-- dentro de este cuerpo controlado. El anon nunca ve la tabla `participants`
-- completa; solo obtiene su propio id recién creado.
create or replace function redeem_access_code(p_code text, p_name text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_workshop      workshops%rowtype;
  v_participant_id uuid;
  v_name          text := nullif(btrim(p_name), '');
begin
  if v_name is null then
    return json_build_object('ok', false, 'error', 'invalid_name');
  end if;

  -- Búsqueda case-insensitive y tolerante a espacios del código.
  select * into v_workshop
  from workshops
  where upper(btrim(access_code)) = upper(btrim(p_code));

  if not found then
    return json_build_object('ok', false, 'error', 'invalid_code');
  end if;

  if v_workshop.status = 'draft' then
    return json_build_object('ok', false, 'error', 'not_started');
  end if;

  if v_workshop.status = 'finished' then
    return json_build_object('ok', false, 'error', 'finished');
  end if;

  -- status = 'active' → alta del participante.
  insert into participants (workshop_id, name)
  values (v_workshop.id, v_name)
  returning id into v_participant_id;

  return json_build_object(
    'ok', true,
    'participant_id', v_participant_id,
    'workshop_id', v_workshop.id,
    'name', v_name
  );
end;
$$;

-- El rol anon (participantes, publishable key) puede EJECUTAR la función,
-- aunque no pueda leer directamente la tabla participants.
grant execute on function redeem_access_code(text, text) to anon;
