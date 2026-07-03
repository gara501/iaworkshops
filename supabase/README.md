# Supabase — Schema y migraciones

Estructura de la base de datos del workshop.

```
supabase/
├── migrations/
│   ├── 0001_init_schema.sql        # enums, tablas, FKs, índices
│   ├── 0002_rls_policies.sql       # Row Level Security (Nivel B)
│   ├── 0003_shared_access_code.sql # código compartido por workshop + RPC de login
│   ├── 0004_realtime_responses.sql # habilita Postgres Changes sobre responses
│   └── 0005_exercise_config.sql    # columna config (presentación) en exercises
├── seed.sql                        # los 11 módulos (sin ejercicios)
└── README.md
```

## Acceso del participante (código compartido)

El código de acceso vive en `workshops.access_code` (uno por workshop, compartido
por todos sus participantes). El login se hace vía la RPC **`redeem_access_code(p_code, p_name)`**
(`SECURITY DEFINER`): valida el código, chequea que el workshop esté `active`, crea
la fila del participante y devuelve su `participant_id`. Esto evita el huevo-y-gallina
de RLS (el `anon` no puede leer `participants` antes de tener identidad).

Devuelve JSON discriminado por `ok`:
- éxito: `{ ok: true, participant_id, workshop_id, name }`
- error: `{ ok: false, error: 'invalid_code' | 'not_started' | 'finished' | 'invalid_name' }`

## Modelo de datos

```
workshops 1──N participants 1──N responses N──1 exercises N──1 modules
```

- **workshops** — cada sesión que inicia el admin. `unlocked_order` (int) controla
  el avance lineal: los módulos con `order_index <= unlocked_order` están desbloqueados.
- **participants** — entran con `access_code` (único por workshop).
- **modules** — los 11 temas del currículum (seed fijo).
- **exercises** — pertenecen a un módulo; `type` ∈ {quiz, calculo, autoria_archivo, guiado_local}.
- **responses** — una por (participante, ejercicio); `is_correct` y `ai_feedback` son nullable.

## Seguridad (RLS — Nivel B)

- **Admin** = rol `authenticated` de Supabase Auth (tu cuenta, en `/admin/login`) → acceso total.
- **Participante** = rol `anon` + header `x-participant-id` → ve solo su workshop,
  sus módulos desbloqueados y sus propias respuestas.

El header identifica al participante; la separación fuerte es por workshop. Para
subir a **Nivel A** (JWT firmado por participante, no spoofable) se reescriben solo
las funciones `current_participant_id()` / `is_admin()` — las políticas no cambian.

> El cliente del frontend debe enviar el header en cada request de participante:
> ```ts
> supabase.realtime.setAuth(...) // no aplica
> // Con supabase-js, pasás headers globales al crear el cliente:
> createClient(url, anonKey, {
>   global: { headers: { 'x-participant-id': participantId } },
> })
> ```
> (Esto lo cableamos en la fase de lógica; por ahora el cliente en
> `src/lib/supabaseClient.ts` no envía el header.)

## Cómo aplicar

### Opción A — SQL Editor (dashboard, sin instalar nada)

1. Supabase Dashboard → **SQL Editor** → New query.
2. Pegá y ejecutá **en orden**:
   1. `migrations/0001_init_schema.sql`
   2. `migrations/0002_rls_policies.sql`
   3. `migrations/0003_shared_access_code.sql`
   4. `seed.sql`

### Opción B — Supabase CLI

Requiere `SUPABASE_PROJECT_REF` y `SUPABASE_DB_PASSWORD` en tu `.env` (ver `.env.example`).

```bash
# instalar CLI (una vez)
npm install -g supabase

# linkear el proyecto
supabase link --project-ref "$SUPABASE_PROJECT_REF"

# aplicar migraciones + seed
supabase db push
supabase db execute --file supabase/seed.sql
```

## Verificación rápida

Tras aplicar, en el SQL Editor:

```sql
-- Deben aparecer los 11 módulos ordenados
select order_index, title, primary_exercise_type from modules order by order_index;

-- RLS activo en las 5 tablas (rowsecurity = true)
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('workshops','modules','participants','exercises','responses');
```
