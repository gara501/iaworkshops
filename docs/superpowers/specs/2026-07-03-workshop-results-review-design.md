# Diseño — Revisión de resultados post-workshop

**Fecha:** 2026-07-03
**Estado:** Propuesto (pendiente de revisión del usuario)

## Objetivo

Permitir al facilitador revisar, después del workshop, qué tan bien le fue a cada
participante. Tres capacidades:

1. **Resumen por participante** en `/admin`: módulos completados, aciertos en
   quiz/cálculo, y feedback de IA recibido en ejercicios de autoría.
2. **Export a CSV** de los resultados agregados (una fila por participante).
3. **Detalle por participante**: al hacer click, ver todas sus respuestas.

Es la capa de *análisis* pivotada **por participante**. Complementa la
`ProgressTable` existente, que agrega en vivo **por módulo**.

## Decisiones de producto

Tomadas por defecto ante ausencia de respuesta; marcadas para confirmación del usuario.

- **Módulo completado (⚠️ confirmar):** un módulo cuenta como completado para un
  participante si tiene una `response` con `completed_at != null` en **todos** los
  ejercicios de ese módulo. Denominador = ejercicios existentes del módulo.
- **Aciertos:** `is_correct = true` sobre las responses de ejercicios `quiz` y
  `calculo` que el participante respondió. Se reporta como `correctos / respondidos`.
  `is_correct` ya viene persistido en la fila (se setea al validar), no se recomputa.
- **Feedback IA:** promedio de `puntaje` (0–100) sobre las responses de autoría que
  tienen `ai_feedback` parseable, más el conteo de ejercicios con feedback.
- **CSV:** una fila por participante con las columnas del resumen (agregado).
- **Detalle:** panel expandible *in-page* (no nueva ruta), coherente con el layout
  de secciones del Admin actual.

## Restricción de performance: sin N+1

Anti-patrón a evitar: iterar participantes → traer sus responses → por cada response
traer su exercise. Cientos de round-trips a Supabase.

**Enfoque:** para **un** workshop el volumen es acotado (cientos de filas de
`responses` como techo). Traemos **4 conjuntos planos en paralelo** con `Promise.all`
y los cruzamos en memoria con índices `Map` — cero queries por-fila, cero SQL nuevo.

```
Promise.all([
  modules      → id, order_index, title, primary_exercise_type       (~11)
  exercises    → id, module_id, type, title, order_index             (~30)
  participants → id, name, created_at   WHERE workshop_id = ?         (N)
  responses    → participant_id, exercise_id, is_correct,            (≤ N×ex)
                 ai_feedback, completed_at, content
])
```

Filtrado de `responses` al workshop: se hace en cliente cruzando contra el set de
`participant_id` del workshop (mismo patrón que `useWorkshopProgress` ya usa). RLS
del cliente admin ya autoriza la lectura.

### Índices derivados (construidos una sola vez)

```ts
exercisesById:          Map<string, Exercise>
exercisesByModule:      Map<moduleId, Exercise[]>     // ordenados por order_index
responsesByParticipant: Map<participantId, Response[]>
```

Todos los lookups posteriores son O(1); el agregado se calcula en un solo pase.

### Por qué agregar en cliente y no en SQL

A esta escala (un workshop) una vista/RPC agregaría superficie SQL + políticas RLS
sin ganancia real. Si en el futuro hubiera miles de participantes cross-workshop,
ahí conviene mover la agregación a Postgres.

## Modelo de datos (tipos nuevos)

En `src/types/index.ts` o en el propio hook:

```ts
/** Aciertos en ejercicios auto-corregibles (quiz + calculo). */
interface AutoScore { correct: number; answered: number }

/** Agregado de feedback de IA (autoría). */
interface AiSummary { avgPuntaje: number | null; count: number }

/** Detalle de una respuesta, ya resuelta contra su ejercicio/módulo. */
interface ResponseDetail {
  exercise: Exercise            // ya indexado, sin lookup adicional
  moduleOrder: number
  response: Response
}

/** Fila del resumen por participante + payload para el detalle. */
interface ParticipantSummary {
  participant: { id: string; name: string }
  modulesCompleted: number
  totalModules: number
  autoScore: AutoScore
  ai: AiSummary
  detail: ResponseDetail[]      // alimenta la vista de detalle sin refetch
}
```

## Componentes

- **`useWorkshopResults(workshopId, version)`** — nuevo hook. Hace el `Promise.all`,
  construye los índices y devuelve `{ summaries: ParticipantSummary[], loading }`.
  Se refresca con `version` (reusa `responsesVersion` del canal admin, igual que
  `useWorkshopProgress`), así los resultados quedan actualizados.
- **`ResultsTable`** — nuevo componente. Tabla: participante · módulos completados
  (`x/total`) · aciertos (`c/answered`) · promedio IA · botón "Ver detalle".
  Incluye botón "Exportar CSV".
- **`ParticipantDetail`** — nuevo componente. Panel expandible con las respuestas
  del participante seleccionado, agrupadas por módulo. Muestra contenido de la
  respuesta, corrección (✓/✗) para quiz/cálculo, y el feedback de IA
  (`puntaje`, `fortalezas`, `sugerencias`) para autoría.
- **`lib/resultsCsv.ts`** — función pura `toCsv(summaries): string` + helper de
  descarga vía `Blob`. Aislada y testeable sin DOM/red.
- **`Admin.tsx`** — monta `<ResultsTable>` bajo `<ProgressTable>` cuando hay un
  workshop seleccionado.

## Flujo de datos

```
Admin (selected workshop)
  └─ useWorkshopResults(id, responsesVersion)
       └─ Promise.all([modules, exercises, participants, responses])
       └─ build Maps → compute ParticipantSummary[]
  └─ ResultsTable(summaries)         → resumen + Exportar CSV
       └─ onSelect(participantId)    → ParticipantDetail(summary.detail)
```

## CSV — formato

Una fila por participante. Columnas:

```
nombre, modulos_completados, total_modulos, aciertos, respondidos_autocorregibles,
autoria_promedio_ia, autoria_evaluadas
```

- Separador `,`; campos con comas/comillas/saltos se escapan con comillas dobles
  (RFC 4180). Encoding UTF-8 con BOM para que Excel abra acentos correctamente.
- Nombre de archivo: `resultados-<workshop-title-slug>.csv`.

## Errores y bordes

- **Sin participantes / sin responses:** tabla vacía con mensaje, CSV deshabilitado.
- **`ai_feedback` no parseable:** se ignora ese registro para el promedio (no rompe);
  el detalle muestra el texto crudo como fallback.
- **Ejercicio sin responses:** cuenta como no completado; no infla el denominador.
- **Módulo sin ejercicios:** no puede estar "completado"; se excluye del denominador
  de `modulesCompleted` para no dar 100% falso.

## Testing

- `lib/resultsCsv.ts`: tests puros — escape de comas/comillas, BOM, filas vacías.
- Lógica de agregación: extraer la función de cómputo
  (`computeSummaries(modules, exercises, participants, responses)`) como función pura
  y testearla con fixtures — casos: módulo completo/incompleto, aciertos parciales,
  autoría con y sin feedback, participante sin ninguna response.
- El hook queda como envoltura delgada (fetch + estado); la lógica testeable vive
  en la función pura.

## Fuera de alcance (YAGNI)

- Comparación entre workshops o histórico cross-workshop.
- Gráficos/visualizaciones (solo tabla + CSV).
- Edición de respuestas o re-corrección desde el admin.
- Export a Excel/PDF (CSV cubre el requerimiento).
