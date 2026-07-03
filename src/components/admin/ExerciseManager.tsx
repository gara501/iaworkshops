import { useState } from 'react'

import { ExerciseForm } from '@/components/admin/ExerciseForm'
import { useExercisesAdmin } from '@/hooks/useExercisesAdmin'
import type { Exercise, Module } from '@/types'

const TYPE_LABELS: Record<Exercise['type'], string> = {
  quiz: 'Quiz',
  calculo: 'Cálculo',
  autoria_archivo: 'Autoría',
  guiado_local: 'Guiado',
}

interface Props {
  modules: Module[]
}

/** Gestión de ejercicios: elegir módulo, listar, crear/editar/borrar. */
export function ExerciseManager({ modules }: Props) {
  const [moduleId, setModuleId] = useState<string>(modules[0]?.id ?? '')
  const { exercises, loading, error, saveExercise, deleteExercise } =
    useExercisesAdmin(moduleId || null)

  // null = form cerrado; {} = creando; Exercise = editando.
  const [editing, setEditing] = useState<Exercise | null>(null)
  const [creating, setCreating] = useState(false)

  const nextOrder = exercises.length
    ? Math.max(...exercises.map((e) => e.order_index)) + 1
    : 1

  const formOpen = creating || editing !== null

  return (
    <section className="admin-section">
      <h2>Ejercicios</h2>

      <div className="admin-field" style={{ maxWidth: 320, marginBottom: '1rem' }}>
        <label htmlFor="ex-module">Módulo</label>
        <select
          id="ex-module"
          value={moduleId}
          onChange={(e) => {
            setModuleId(e.target.value)
            setEditing(null)
            setCreating(false)
          }}
        >
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.order_index}. {m.title}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="auth-error">{error}</p>}

      {/* Lista de ejercicios del módulo */}
      {loading ? (
        <p>Cargando…</p>
      ) : exercises.length === 0 ? (
        <p style={{ color: '#888' }}>Este módulo no tiene ejercicios todavía.</p>
      ) : (
        exercises.map((ex) => (
          <div key={ex.id} className="ex-list-item">
            <span>
              <strong>{ex.order_index}.</strong> {ex.title || ex.prompt.slice(0, 50)}{' '}
              <span className="badge draft">{TYPE_LABELS[ex.type]}</span>
            </span>
            <span style={{ display: 'flex', gap: 8 }}>
              <button
                className="admin-btn secondary"
                onClick={() => {
                  setEditing(ex)
                  setCreating(false)
                }}
              >
                Editar
              </button>
              <button
                className="admin-btn danger"
                onClick={() => {
                  if (confirm(`¿Borrar el ejercicio ${ex.order_index}?`)) deleteExercise(ex.id)
                }}
              >
                Borrar
              </button>
            </span>
          </div>
        ))
      )}

      {/* Form o botón para abrirlo */}
      {formOpen ? (
        <div style={{ marginTop: '1rem' }}>
          <ExerciseForm
            moduleId={moduleId}
            editing={editing}
            nextOrder={nextOrder}
            onSave={saveExercise}
            onCancel={() => {
              setEditing(null)
              setCreating(false)
            }}
          />
        </div>
      ) : (
        moduleId && (
          <button
            className="admin-btn"
            style={{ marginTop: '1rem' }}
            onClick={() => setCreating(true)}
          >
            + Nuevo ejercicio
          </button>
        )
      )}
    </section>
  )
}
