# Revisión de resultados post-workshop — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar al facilitador una vista post-workshop en `/admin` con resumen por participante (módulos completados, aciertos, feedback IA), detalle por participante y export a CSV, sin N+1 queries a Supabase.

**Architecture:** Un hook (`useWorkshopResults`) hace 4 fetches planos en `Promise.all`, y una función pura (`computeSummaries`) los cruza en memoria con índices `Map` para producir `ParticipantSummary[]`. Ese array alimenta las tres vistas (tabla resumen, detalle in-page, CSV) sin refetch. La lógica testeable (agregación + CSV) vive en funciones puras; el hook y los componentes son envolturas delgadas.

**Tech Stack:** React 19, TypeScript, Supabase JS, Vite. Tests con Vitest (nuevo).

## Global Constraints

- El alias `@/` resuelve a `src/` (ya configurado en `vite.config.ts` y `tsconfig.app.json`).
- Los tipos de dominio viven en `src/types/index.ts`: `Module`, `Exercise`, `Response`, `AiFeedback`, `ExerciseType`.
- `is_correct` ya viene persistido en `responses` (se setea al validar quiz/cálculo); nunca se recomputa contra `expected_answer`.
- Lectura de `responses` como admin usa el cliente estándar `supabase` (mismo patrón que `useWorkshopProgress`), NO el cliente con header `x-participant-id`.
- El refresco de datos se dispara por el prop `version` (se le pasará `responsesVersion` del canal admin), igual que `useWorkshopProgress`.
- `ai_feedback` es un JSON **string** en la fila; su forma parseada es `AiFeedback = { puntaje: number; fortalezas: string[]; sugerencias_de_mejora: string[] }`.
- Módulo completado = participante tiene `response` con `completed_at != null` en **todos** los ejercicios del módulo. Módulos sin ejercicios se excluyen del denominador.
- Aciertos = `is_correct === true` sobre responses de ejercicios `quiz` y `calculo` respondidos por el participante.

---

### Task 0: Setup de Vitest

**Files:**
- Modify: `package.json` (devDependencies + script `test`)
- Create: `vitest.config.ts`
- Create: `src/lib/__tests__/setup-smoke.test.ts` (se borra al final de la tarea)

**Interfaces:**
- Consumes: nada.
- Produces: comando `npm test` y `npx vitest run <archivo>` operativos con alias `@/`.

- [ ] **Step 1: Instalar Vitest**

```bash
cd /Users/gonzalo.ramirez/Documents/CODE/OTHER/IAWORKSHOPS
npm install -D vitest@^2.1.0
```

- [ ] **Step 2: Crear `vitest.config.ts`**

Reutiliza el alias de Vite para que `@/` funcione en tests igual que en la app.

```ts
import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
```

- [ ] **Step 3: Agregar script `test` a `package.json`**

En la sección `"scripts"`, agregar:

```json
"test": "vitest run"
```

- [ ] **Step 4: Crear un smoke test temporal**

Archivo `src/lib/__tests__/setup-smoke.test.ts`:

```ts
import { describe, it, expect } from 'vitest'

describe('vitest setup', () => {
  it('runs', () => {
    expect(1 + 1).toBe(2)
  })
})
```

- [ ] **Step 5: Correr y verificar que pasa**

Run: `npx vitest run src/lib/__tests__/setup-smoke.test.ts`
Expected: PASS (1 test).

- [ ] **Step 6: Borrar el smoke test y commit**

```bash
rm src/lib/__tests__/setup-smoke.test.ts
git add package.json package-lock.json vitest.config.ts
git commit -m "chore: add vitest for unit tests"
```

---

### Task 1: Tipos + función pura `computeSummaries`

**Files:**
- Modify: `src/types/index.ts` (agregar tipos de resultados al final)
- Create: `src/lib/workshopResults.ts`
- Test: `src/lib/workshopResults.test.ts`

**Interfaces:**
- Consumes: `Module`, `Exercise`, `Response`, `AiFeedback` de `@/types`.
- Produces:
  - Tipos: `AutoScore`, `AiSummary`, `ResponseDetail`, `ParticipantSummary` (en `@/types`).
  - `parseAiFeedback(raw: string | null): AiFeedback | null`
  - `computeSummaries(input: { modules: Module[]; exercises: Exercise[]; participants: { id: string; name: string }[]; responses: Response[] }): ParticipantSummary[]`

- [ ] **Step 1: Agregar tipos en `src/types/index.ts`**

Al final del archivo:

```ts
// ─── Resultados agregados (revisión post-workshop) ──────────────────────────

/** Aciertos en ejercicios auto-corregibles (quiz + calculo). */
export interface AutoScore {
  correct: number
  answered: number
}

/** Agregado de feedback de IA (ejercicios de autoría). */
export interface AiSummary {
  avgPuntaje: number | null
  count: number
}

/** Una respuesta ya resuelta contra su ejercicio y módulo (sin lookup extra). */
export interface ResponseDetail {
  exercise: Exercise
  moduleOrder: number
  response: Response
}

/** Fila del resumen por participante + payload para la vista de detalle. */
export interface ParticipantSummary {
  participant: { id: string; name: string }
  modulesCompleted: number
  totalModules: number
  autoScore: AutoScore
  ai: AiSummary
  detail: ResponseDetail[]
}
```

- [ ] **Step 2: Escribir el test que falla**

Archivo `src/lib/workshopResults.test.ts`. Fixtures mínimos y tres casos: agregación feliz, módulo incompleto, y feedback IA no parseable.

```ts
import { describe, it, expect } from 'vitest'

import { computeSummaries, parseAiFeedback } from '@/lib/workshopResults'
import type { Exercise, Module, Response } from '@/types'

// ── Fixtures ─────────────────────────────────────────────────────────────
const modules: Module[] = [
  { id: 'm1', order_index: 1, title: 'Mod 1', description: null, primary_exercise_type: 'quiz' },
  { id: 'm2', order_index: 2, title: 'Mod 2', description: null, primary_exercise_type: 'autoria_archivo' },
]

// Módulo 1: dos ejercicios auto-corregibles. Módulo 2: uno de autoría.
const exercises: Exercise[] = [
  { id: 'e1', module_id: 'm1', order_index: 1, type: 'quiz', title: 'Q1', prompt: '', config: { options: [], multiple: false }, expected_answer: null, created_at: '' },
  { id: 'e2', module_id: 'm1', order_index: 2, type: 'calculo', title: 'C1', prompt: '', config: { input_type: 'number' }, expected_answer: null, created_at: '' },
  { id: 'e3', module_id: 'm2', order_index: 1, type: 'autoria_archivo', title: 'A1', prompt: '', config: {}, expected_answer: null, created_at: '' },
]

const participants = [{ id: 'p1', name: 'Ana' }]

function resp(over: Partial<Response>): Response {
  return {
    id: 'r' + Math.random(),
    participant_id: 'p1',
    exercise_id: 'e1',
    content: null,
    is_correct: null,
    ai_feedback: null,
    completed_at: '2026-07-03T00:00:00Z',
    created_at: '',
    ...over,
  }
}

describe('parseAiFeedback', () => {
  it('parsea un JSON válido', () => {
    const raw = JSON.stringify({ puntaje: 80, fortalezas: ['a'], sugerencias_de_mejora: ['b'] })
    expect(parseAiFeedback(raw)).toEqual({ puntaje: 80, fortalezas: ['a'], sugerencias_de_mejora: ['b'] })
  })
  it('devuelve null ante basura o null', () => {
    expect(parseAiFeedback('no-json')).toBeNull()
    expect(parseAiFeedback(null)).toBeNull()
  })
})

describe('computeSummaries', () => {
  it('cuenta módulos completados, aciertos y promedio IA', () => {
    const responses: Response[] = [
      resp({ exercise_id: 'e1', is_correct: true }),
      resp({ exercise_id: 'e2', is_correct: false }),
      resp({ exercise_id: 'e3', ai_feedback: JSON.stringify({ puntaje: 90, fortalezas: [], sugerencias_de_mejora: [] }) }),
    ]
    const [s] = computeSummaries({ modules, exercises, participants, responses })

    expect(s.participant.name).toBe('Ana')
    expect(s.totalModules).toBe(2)
    expect(s.modulesCompleted).toBe(2) // ambos módulos con todos sus ejercicios completos
    expect(s.autoScore).toEqual({ correct: 1, answered: 2 })
    expect(s.ai).toEqual({ avgPuntaje: 90, count: 1 })
    expect(s.detail).toHaveLength(3)
  })

  it('un módulo con un ejercicio sin entregar no cuenta como completado', () => {
    const responses: Response[] = [
      resp({ exercise_id: 'e1', is_correct: true }), // e2 del módulo 1 falta
      resp({ exercise_id: 'e3', ai_feedback: JSON.stringify({ puntaje: 50, fortalezas: [], sugerencias_de_mejora: [] }) }),
    ]
    const [s] = computeSummaries({ modules, exercises, participants, responses })
    expect(s.modulesCompleted).toBe(1) // solo el módulo 2
    expect(s.autoScore).toEqual({ correct: 1, answered: 1 })
  })

  it('ignora ai_feedback no parseable en el promedio', () => {
    const responses: Response[] = [resp({ exercise_id: 'e3', ai_feedback: 'roto' })]
    const [s] = computeSummaries({ modules, exercises, participants, responses })
    expect(s.ai).toEqual({ avgPuntaje: null, count: 0 })
  })

  it('participante sin responses: todo en cero', () => {
    const [s] = computeSummaries({ modules, exercises, participants, responses: [] })
    expect(s.modulesCompleted).toBe(0)
    expect(s.autoScore).toEqual({ correct: 0, answered: 0 })
    expect(s.ai).toEqual({ avgPuntaje: null, count: 0 })
    expect(s.detail).toEqual([])
  })
})
```

- [ ] **Step 3: Correr el test y verificar que falla**

Run: `npx vitest run src/lib/workshopResults.test.ts`
Expected: FAIL — `computeSummaries`/`parseAiFeedback` no existen (error de import).

- [ ] **Step 4: Implementar `src/lib/workshopResults.ts`**

```ts
import type {
  AiFeedback,
  AiSummary,
  AutoScore,
  Exercise,
  Module,
  ParticipantSummary,
  Response,
  ResponseDetail,
} from '@/types'

/** Parsea el JSON string de ai_feedback; null si falta o es inválido. */
export function parseAiFeedback(raw: string | null): AiFeedback | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (typeof parsed?.puntaje !== 'number') return null
    return parsed as AiFeedback
  } catch {
    return null
  }
}

interface ComputeInput {
  modules: Module[]
  exercises: Exercise[]
  participants: { id: string; name: string }[]
  responses: Response[]
}

/**
 * Cruza modules/exercises/participants/responses en memoria (índices Map, O(1))
 * y produce el resumen por participante. Cero N+1: se llama una vez sobre datos
 * ya traídos en paralelo.
 */
export function computeSummaries({
  modules,
  exercises,
  participants,
  responses,
}: ComputeInput): ParticipantSummary[] {
  // Índices derivados (una sola vez).
  const exercisesById = new Map<string, Exercise>()
  const exercisesByModule = new Map<string, Exercise[]>()
  for (const ex of exercises) {
    exercisesById.set(ex.id, ex)
    const list = exercisesByModule.get(ex.module_id) ?? []
    list.push(ex)
    exercisesByModule.set(ex.module_id, list)
  }

  const moduleOrderByExercise = new Map<string, number>()
  const orderByModuleId = new Map(modules.map((m) => [m.id, m.order_index]))
  for (const ex of exercises) {
    moduleOrderByExercise.set(ex.id, orderByModuleId.get(ex.module_id) ?? 0)
  }

  const responsesByParticipant = new Map<string, Response[]>()
  for (const r of responses) {
    const list = responsesByParticipant.get(r.participant_id) ?? []
    list.push(r)
    responsesByParticipant.set(r.participant_id, list)
  }

  // Módulos que cuentan para el denominador: los que tienen ≥1 ejercicio.
  const modulesWithExercises = modules.filter(
    (m) => (exercisesByModule.get(m.id) ?? []).length > 0,
  )

  return participants.map((participant) => {
    const own = responsesByParticipant.get(participant.id) ?? []
    const completedExerciseIds = new Set(
      own.filter((r) => r.completed_at != null).map((r) => r.exercise_id),
    )

    // Módulos completados: todos los ejercicios del módulo están completados.
    let modulesCompleted = 0
    for (const m of modulesWithExercises) {
      const exs = exercisesByModule.get(m.id) ?? []
      if (exs.every((ex) => completedExerciseIds.has(ex.id))) modulesCompleted++
    }

    // Aciertos: solo quiz/calculo respondidos.
    let correct = 0
    let answered = 0
    for (const r of own) {
      const ex = exercisesById.get(r.exercise_id)
      if (!ex || (ex.type !== 'quiz' && ex.type !== 'calculo')) continue
      if (r.is_correct === null || r.is_correct === undefined) continue
      answered++
      if (r.is_correct === true) correct++
    }
    const autoScore: AutoScore = { correct, answered }

    // Feedback IA: promedio de puntaje sobre responses parseables.
    const puntajes: number[] = []
    for (const r of own) {
      const fb = parseAiFeedback(r.ai_feedback)
      if (fb) puntajes.push(fb.puntaje)
    }
    const ai: AiSummary = {
      count: puntajes.length,
      avgPuntaje:
        puntajes.length > 0
          ? Math.round(puntajes.reduce((a, b) => a + b, 0) / puntajes.length)
          : null,
    }

    // Detalle: cada response resuelta contra su ejercicio + orden de módulo.
    const detail: ResponseDetail[] = own
      .map((response) => {
        const exercise = exercisesById.get(response.exercise_id)
        if (!exercise) return null
        return {
          exercise,
          response,
          moduleOrder: moduleOrderByExercise.get(exercise.id) ?? 0,
        }
      })
      .filter((d): d is ResponseDetail => d !== null)
      .sort(
        (a, b) =>
          a.moduleOrder - b.moduleOrder ||
          a.exercise.order_index - b.exercise.order_index,
      )

    return {
      participant,
      modulesCompleted,
      totalModules: modulesWithExercises.length,
      autoScore,
      ai,
      detail,
    }
  })
}
```

- [ ] **Step 5: Correr los tests y verificar que pasan**

Run: `npx vitest run src/lib/workshopResults.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 6: Commit**

```bash
git add src/types/index.ts src/lib/workshopResults.ts src/lib/workshopResults.test.ts
git commit -m "feat: computeSummaries aggregation for workshop results"
```

---

### Task 2: Función pura de CSV

**Files:**
- Create: `src/lib/resultsCsv.ts`
- Test: `src/lib/resultsCsv.test.ts`

**Interfaces:**
- Consumes: `ParticipantSummary` de `@/types`.
- Produces:
  - `toCsv(summaries: ParticipantSummary[]): string`
  - `downloadCsv(csv: string, filename: string): void` (solo efecto DOM, sin test)

- [ ] **Step 1: Escribir el test que falla**

Archivo `src/lib/resultsCsv.test.ts`:

```ts
import { describe, it, expect } from 'vitest'

import { toCsv } from '@/lib/resultsCsv'
import type { ParticipantSummary } from '@/types'

function summary(over: Partial<ParticipantSummary>): ParticipantSummary {
  return {
    participant: { id: 'p1', name: 'Ana' },
    modulesCompleted: 2,
    totalModules: 3,
    autoScore: { correct: 4, answered: 5 },
    ai: { avgPuntaje: 88, count: 2 },
    detail: [],
    ...over,
  }
}

describe('toCsv', () => {
  it('incluye header con BOM y una fila por participante', () => {
    const csv = toCsv([summary({})])
    expect(csv.startsWith('﻿')).toBe(true)
    const lines = csv.replace('﻿', '').trim().split('\n')
    expect(lines[0]).toBe(
      'nombre,modulos_completados,total_modulos,aciertos,respondidos_autocorregibles,autoria_promedio_ia,autoria_evaluadas',
    )
    expect(lines[1]).toBe('Ana,2,3,4,5,88,2')
  })

  it('escapa nombres con coma según RFC 4180', () => {
    const csv = toCsv([summary({ participant: { id: 'p2', name: 'Doe, John' } })])
    const row = csv.replace('﻿', '').trim().split('\n')[1]
    expect(row.startsWith('"Doe, John",')).toBe(true)
  })

  it('promedio IA null se exporta vacío', () => {
    const csv = toCsv([summary({ ai: { avgPuntaje: null, count: 0 } })])
    const row = csv.replace('﻿', '').trim().split('\n')[1]
    expect(row).toBe('Ana,2,3,4,5,,0')
  })
})
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run: `npx vitest run src/lib/resultsCsv.test.ts`
Expected: FAIL — `toCsv` no existe.

- [ ] **Step 3: Implementar `src/lib/resultsCsv.ts`**

```ts
import type { ParticipantSummary } from '@/types'

const HEADER = [
  'nombre',
  'modulos_completados',
  'total_modulos',
  'aciertos',
  'respondidos_autocorregibles',
  'autoria_promedio_ia',
  'autoria_evaluadas',
]

/** Escapa un campo según RFC 4180: comillas si contiene , " o salto de línea. */
function escapeField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return '"' + value.replace(/"/g, '""') + '"'
  }
  return value
}

/** Serializa el resumen agregado a CSV (una fila por participante), con BOM UTF-8. */
export function toCsv(summaries: ParticipantSummary[]): string {
  const rows = summaries.map((s) =>
    [
      s.participant.name,
      String(s.modulesCompleted),
      String(s.totalModules),
      String(s.autoScore.correct),
      String(s.autoScore.answered),
      s.ai.avgPuntaje === null ? '' : String(s.ai.avgPuntaje),
      String(s.ai.count),
    ]
      .map(escapeField)
      .join(','),
  )
  return '﻿' + [HEADER.join(','), ...rows].join('\n') + '\n'
}

/** Dispara la descarga del CSV en el browser vía Blob. */
export function downloadCsv(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
```

- [ ] **Step 4: Correr los tests y verificar que pasan**

Run: `npx vitest run src/lib/resultsCsv.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/resultsCsv.ts src/lib/resultsCsv.test.ts
git commit -m "feat: CSV export for aggregated workshop results"
```

---

### Task 3: Hook `useWorkshopResults`

**Files:**
- Create: `src/hooks/useWorkshopResults.ts`

**Interfaces:**
- Consumes: `computeSummaries` de `@/lib/workshopResults`; `supabase` de `@/lib/supabaseClient`; tipos de `@/types`.
- Produces: `useWorkshopResults(workshopId: string | null, version: number): { summaries: ParticipantSummary[]; loading: boolean }`

Este hook no tiene test unitario (es I/O + estado); la lógica pura ya está cubierta en Task 1. Se valida manualmente en Task 5.

- [ ] **Step 1: Implementar el hook**

```ts
import { useCallback, useEffect, useState } from 'react'

import { supabase } from '@/lib/supabaseClient'
import { computeSummaries } from '@/lib/workshopResults'
import type { Exercise, Module, ParticipantSummary, Response } from '@/types'

/**
 * Resumen agregado por participante para un workshop. Trae 4 conjuntos planos
 * en paralelo (modules/exercises/participants/responses) y los cruza en memoria
 * vía computeSummaries — sin N+1. Se refresca cuando cambia `version`
 * (empujado por Postgres Changes desde el canal admin, igual que useWorkshopProgress).
 */
export function useWorkshopResults(
  workshopId: string | null,
  version: number,
): { summaries: ParticipantSummary[]; loading: boolean } {
  const [summaries, setSummaries] = useState<ParticipantSummary[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!workshopId) {
      setSummaries([])
      setLoading(false)
      return
    }
    setLoading(true)

    const [modulesRes, exercisesRes, participantsRes] = await Promise.all([
      supabase.from('modules').select('*').order('order_index', { ascending: true }),
      supabase.from('exercises').select('*'),
      supabase
        .from('participants')
        .select('id, name')
        .eq('workshop_id', workshopId),
    ])

    const modules = (modulesRes.data as Module[]) ?? []
    const exercises = (exercisesRes.data as Exercise[]) ?? []
    const participants = (participantsRes.data as { id: string; name: string }[]) ?? []

    // Responses de los participantes de este workshop. Igual que useWorkshopProgress,
    // traemos y filtramos por el set de participant_id (RLS admin ya autoriza).
    const participantIds = new Set(participants.map((p) => p.id))
    let responses: Response[] = []
    if (participantIds.size > 0) {
      const { data } = await supabase
        .from('responses')
        .select('*')
        .in('participant_id', [...participantIds])
      responses = (data as Response[]) ?? []
    }

    setSummaries(computeSummaries({ modules, exercises, participants, responses }))
    setLoading(false)
  }, [workshopId])

  useEffect(() => {
    load()
  }, [load, version])

  return { summaries, loading }
}
```

- [ ] **Step 2: Verificar que compila (typecheck)**

Run: `npx tsc -b`
Expected: sin errores.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useWorkshopResults.ts
git commit -m "feat: useWorkshopResults hook (parallel fetch, no N+1)"
```

---

### Task 4: Componentes `ParticipantDetail` y `ResultsTable`

**Files:**
- Create: `src/components/admin/ParticipantDetail.tsx`
- Create: `src/components/admin/ResultsTable.tsx`

**Interfaces:**
- Consumes: `ParticipantSummary`, `ResponseDetail`, `AiFeedback` de `@/types`; `parseAiFeedback` de `@/lib/workshopResults`; `toCsv`, `downloadCsv` de `@/lib/resultsCsv`.
- Produces:
  - `<ParticipantDetail summary={ParticipantSummary} onClose={() => void} />`
  - `<ResultsTable summaries={ParticipantSummary[]} workshopTitle={string} />`

Reutiliza clases CSS existentes de `Admin.css` (`admin-section`, `progress-table`, `admin-btn`). No hay CSS nuevo requerido.

- [ ] **Step 1: Implementar `ParticipantDetail.tsx`**

```tsx
import { parseAiFeedback } from '@/lib/workshopResults'
import type { ParticipantSummary, ResponseDetail } from '@/types'

interface Props {
  summary: ParticipantSummary
  onClose: () => void
}

/** Renderiza el contenido crudo de una respuesta según su tipo de ejercicio. */
function renderContent(detail: ResponseDetail) {
  const { content } = detail.response
  if (!content) return <em style={{ color: '#888' }}>Sin respuesta</em>
  return (
    <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.85rem' }}>
      {JSON.stringify(content, null, 2)}
    </pre>
  )
}

/** Panel de detalle: todas las respuestas de un participante, ordenadas por módulo. */
export function ParticipantDetail({ summary, onClose }: Props) {
  return (
    <section className="admin-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Detalle — {summary.participant.name}</h2>
        <button className="admin-btn secondary" onClick={onClose}>
          Cerrar
        </button>
      </div>

      {summary.detail.length === 0 ? (
        <p style={{ color: '#888' }}>Este participante no entregó respuestas.</p>
      ) : (
        summary.detail.map((d) => {
          const fb = parseAiFeedback(d.response.ai_feedback)
          return (
            <div
              key={d.response.id}
              style={{ borderTop: '1px solid #eee', padding: '0.75rem 0' }}
            >
              <strong>
                Módulo {d.moduleOrder} · {d.exercise.title ?? d.exercise.type}
              </strong>{' '}
              {d.response.is_correct === true && <span style={{ color: 'green' }}>✓</span>}
              {d.response.is_correct === false && <span style={{ color: 'crimson' }}>✗</span>}

              <div style={{ marginTop: '0.4rem' }}>{renderContent(d)}</div>

              {fb && (
                <div style={{ marginTop: '0.4rem', fontSize: '0.85rem' }}>
                  <div>IA — puntaje: {fb.puntaje}</div>
                  {fb.fortalezas.length > 0 && (
                    <div>Fortalezas: {fb.fortalezas.join('; ')}</div>
                  )}
                  {fb.sugerencias_de_mejora.length > 0 && (
                    <div>Sugerencias: {fb.sugerencias_de_mejora.join('; ')}</div>
                  )}
                </div>
              )}
              {!fb && d.response.ai_feedback && (
                <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', color: '#888' }}>
                  IA (crudo): {d.response.ai_feedback}
                </div>
              )}
            </div>
          )
        })
      )}
    </section>
  )
}
```

- [ ] **Step 2: Implementar `ResultsTable.tsx`**

```tsx
import { useState } from 'react'

import { downloadCsv, toCsv } from '@/lib/resultsCsv'
import type { ParticipantSummary } from '@/types'
import { ParticipantDetail } from '@/components/admin/ParticipantDetail'

interface Props {
  summaries: ParticipantSummary[]
  workshopTitle: string
}

/** Convierte un título a slug apto para nombre de archivo. */
function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita marcas diacríticas combinantes
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'workshop'
}

/** Resumen por participante + export CSV + apertura del detalle. */
export function ResultsTable({ summaries, workshopTitle }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = summaries.find((s) => s.participant.id === selectedId) ?? null

  function handleExport() {
    downloadCsv(toCsv(summaries), `resultados-${slugify(workshopTitle)}.csv`)
  }

  return (
    <>
      <section className="admin-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Resultados por participante</h2>
          <button
            className="admin-btn"
            onClick={handleExport}
            disabled={summaries.length === 0}
          >
            Exportar CSV
          </button>
        </div>

        {summaries.length === 0 ? (
          <p style={{ color: '#888', margin: 0 }}>
            Todavía no hay participantes con resultados en este workshop.
          </p>
        ) : (
          <table className="progress-table">
            <thead>
              <tr>
                <th>Participante</th>
                <th style={{ width: 130 }}>Módulos</th>
                <th style={{ width: 110 }}>Aciertos</th>
                <th style={{ width: 120 }}>Promedio IA</th>
                <th style={{ width: 110 }} />
              </tr>
            </thead>
            <tbody>
              {summaries.map((s) => (
                <tr key={s.participant.id}>
                  <td>{s.participant.name}</td>
                  <td>
                    {s.modulesCompleted}/{s.totalModules}
                  </td>
                  <td>
                    {s.autoScore.correct}/{s.autoScore.answered}
                  </td>
                  <td>{s.ai.avgPuntaje === null ? '—' : `${s.ai.avgPuntaje} (${s.ai.count})`}</td>
                  <td>
                    <button
                      className="admin-btn secondary"
                      onClick={() => setSelectedId(s.participant.id)}
                    >
                      Ver detalle
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {selected && (
        <ParticipantDetail summary={selected} onClose={() => setSelectedId(null)} />
      )}
    </>
  )
}
```

- [ ] **Step 3: Verificar que compila**

Run: `npx tsc -b`
Expected: sin errores.

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/ParticipantDetail.tsx src/components/admin/ResultsTable.tsx
git commit -m "feat: ResultsTable + ParticipantDetail admin components"
```

---

### Task 5: Integrar en `Admin.tsx`

**Files:**
- Modify: `src/pages/Admin.tsx`

**Interfaces:**
- Consumes: `useWorkshopResults` de `@/hooks/useWorkshopResults`; `ResultsTable` de `@/components/admin/ResultsTable`.
- Produces: la vista de resultados montada bajo `ProgressTable` cuando hay workshop seleccionado.

- [ ] **Step 1: Agregar imports**

En `src/pages/Admin.tsx`, junto a los otros imports de componentes/hooks:

```ts
import { ResultsTable } from '@/components/admin/ResultsTable'
import { useWorkshopResults } from '@/hooks/useWorkshopResults'
```

- [ ] **Step 2: Consumir el hook**

Justo después de la línea `const { rows } = useWorkshopProgress(selectedId, responsesVersion)`:

```ts
const { summaries } = useWorkshopResults(selectedId, responsesVersion)
```

- [ ] **Step 3: Montar el componente**

Dentro del bloque `{selected && (...)}`, después de `<ProgressTable ... />`:

```tsx
<ResultsTable summaries={summaries} workshopTitle={selected.title} />
```

- [ ] **Step 4: Verificar que compila y buildea**

Run: `npm run build`
Expected: build exitoso (tsc + vite), sin errores de tipo.

- [ ] **Step 5: Validación manual**

Run: `npm run dev`
Verificar en `/admin`, con un workshop que tenga participantes y responses:
1. Aparece la sección "Resultados por participante" bajo "Progreso por módulo".
2. La tabla muestra módulos `x/total`, aciertos `c/answered`, promedio IA.
3. "Ver detalle" abre el panel con las respuestas del participante (agrupadas por módulo, con ✓/✗ y feedback IA).
4. "Exportar CSV" descarga un archivo que abre correctamente en Excel/Sheets con acentos.

- [ ] **Step 6: Correr toda la suite de tests**

Run: `npm test`
Expected: PASS (todos los tests de Task 1 y 2).

- [ ] **Step 7: Commit**

```bash
git add src/pages/Admin.tsx
git commit -m "feat: mount workshop results review in admin panel"
```

---

## Notas de verificación final

- Los tests puros (Task 1, 2) cubren la lógica de agregación y CSV, que es donde vive el riesgo.
- El hook y los componentes se validan por typecheck (`npx tsc -b`) + prueba manual (Task 5, Step 5).
- No se agregó SQL ni migraciones: todo se resuelve con queries planas sobre el esquema existente.
