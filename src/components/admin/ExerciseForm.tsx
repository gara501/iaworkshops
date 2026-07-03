import { useState, type FormEvent } from 'react'

import type { ExerciseDraft } from '@/hooks/useExercisesAdmin'
import type {
  AutoriaConfig,
  CalculoAnswer,
  CalculoConfig,
  Exercise,
  ExerciseType,
  GuiadoConfig,
  QuizAnswer,
  QuizConfig,
  QuizOption,
} from '@/types'

const TYPES: { value: ExerciseType; label: string }[] = [
  { value: 'quiz', label: 'Quiz' },
  { value: 'calculo', label: 'Cálculo' },
  { value: 'autoria_archivo', label: 'Autoría de archivo' },
  { value: 'guiado_local', label: 'Guiado local' },
]

interface Props {
  moduleId: string
  /** Ejercicio a editar, o null para crear uno nuevo. */
  editing: Exercise | null
  /** order_index sugerido para el nuevo ejercicio. */
  nextOrder: number
  onSave: (draft: ExerciseDraft, id?: string) => Promise<Exercise | null>
  onCancel: () => void
}

/** letras a, b, c… para ids de opciones de quiz. */
const letter = (i: number) => String.fromCharCode(97 + i)

export function ExerciseForm({ moduleId, editing, nextOrder, onSave, onCancel }: Props) {
  const [type, setType] = useState<ExerciseType>(editing?.type ?? 'quiz')
  const [title, setTitle] = useState(editing?.title ?? '')
  const [prompt, setPrompt] = useState(editing?.prompt ?? '')
  const [order, setOrder] = useState(editing?.order_index ?? nextOrder)
  const [busy, setBusy] = useState(false)

  // ── Estado por tipo (se inicializa desde `editing` si corresponde) ──
  // quiz
  const [options, setOptions] = useState<QuizOption[]>(
    editing?.type === 'quiz'
      ? (editing.config as QuizConfig).options
      : [{ id: 'a', text: '' }, { id: 'b', text: '' }],
  )
  const [multiple, setMultiple] = useState(
    editing?.type === 'quiz' ? (editing.config as QuizConfig).multiple : false,
  )
  const [correct, setCorrect] = useState<string[]>(
    editing?.type === 'quiz' ? (editing.expected_answer as QuizAnswer).correct : [],
  )
  // calculo
  const [inputType, setInputType] = useState<'number' | 'text'>(
    editing?.type === 'calculo' ? (editing.config as CalculoConfig).input_type : 'number',
  )
  const [unit, setUnit] = useState(
    editing?.type === 'calculo' ? ((editing.config as CalculoConfig).unit ?? '') : '',
  )
  const [expectedValue, setExpectedValue] = useState(
    editing?.type === 'calculo' ? String((editing.expected_answer as CalculoAnswer).value) : '',
  )
  const [tolerance, setTolerance] = useState(
    editing?.type === 'calculo'
      ? String((editing.expected_answer as CalculoAnswer).tolerance ?? '')
      : '',
  )
  // autoria
  const [filename, setFilename] = useState(
    editing?.type === 'autoria_archivo' ? ((editing.config as AutoriaConfig).filename ?? '') : '',
  )
  const [template, setTemplate] = useState(
    editing?.type === 'autoria_archivo' ? ((editing.config as AutoriaConfig).template ?? '') : '',
  )
  const [minLength, setMinLength] = useState(
    editing?.type === 'autoria_archivo'
      ? String((editing.config as AutoriaConfig).min_length ?? '')
      : '',
  )
  // guiado
  const [steps, setSteps] = useState<string[]>(
    editing?.type === 'guiado_local' ? (editing.config as GuiadoConfig).steps : [''],
  )

  // ── Construcción del draft según tipo ──
  function buildDraft(): ExerciseDraft | { error: string } {
    const base = {
      module_id: moduleId,
      order_index: order,
      type,
      title: title.trim() || null,
      prompt: prompt.trim(),
    }
    if (!base.prompt) return { error: 'El enunciado es obligatorio.' }

    switch (type) {
      case 'quiz': {
        const opts = options.filter((o) => o.text.trim())
        if (opts.length < 2) return { error: 'Un quiz necesita al menos 2 opciones.' }
        if (correct.length === 0) return { error: 'Marque al menos una opción correcta.' }
        return {
          ...base,
          config: { options: opts, multiple } satisfies QuizConfig,
          expected_answer: { correct } satisfies QuizAnswer,
        }
      }
      case 'calculo': {
        if (!expectedValue.trim()) return { error: 'Defina la respuesta esperada.' }
        const value = inputType === 'number' ? Number(expectedValue) : expectedValue.trim()
        if (inputType === 'number' && Number.isNaN(value))
          return { error: 'La respuesta numérica no es válida.' }
        return {
          ...base,
          config: { input_type: inputType, ...(unit.trim() && { unit: unit.trim() }) } satisfies CalculoConfig,
          expected_answer: {
            value,
            ...(tolerance.trim() && { tolerance: Number(tolerance) }),
          } satisfies CalculoAnswer,
        }
      }
      case 'autoria_archivo':
        return {
          ...base,
          config: {
            ...(filename.trim() && { filename: filename.trim() }),
            ...(template && { template }),
            ...(minLength.trim() && { min_length: Number(minLength) }),
          } satisfies AutoriaConfig,
          expected_answer: null,
        }
      case 'guiado_local': {
        const cleanSteps = steps.map((s) => s.trim()).filter(Boolean)
        if (cleanSteps.length === 0) return { error: 'Agregue al menos un paso.' }
        return {
          ...base,
          config: { steps: cleanSteps } satisfies GuiadoConfig,
          expected_answer: null,
        }
      }
    }
  }

  const [formError, setFormError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const draft = buildDraft()
    if ('error' in draft) {
      setFormError(draft.error)
      return
    }
    setFormError(null)
    setBusy(true)
    const saved = await onSave(draft, editing?.id)
    setBusy(false)
    if (saved) onCancel() // cierra el form al guardar
  }

  return (
    <form className="ex-form" onSubmit={handleSubmit}>
      <div className="admin-row">
        <div className="admin-field">
          <label htmlFor="ex-order">Orden</label>
          <input
            id="ex-order"
            type="number"
            min={1}
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
            style={{ width: 70 }}
          />
        </div>
        <div className="admin-field" style={{ flex: 1 }}>
          <label htmlFor="ex-title">Título (opcional)</label>
          <input id="ex-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
      </div>

      <div className="admin-field">
        <label htmlFor="ex-prompt">Enunciado</label>
        <textarea id="ex-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} required />
      </div>

      <div className="ex-type-picker">
        {TYPES.map((t) => (
          <label key={t.value} className={type === t.value ? 'selected' : ''}>
            <input
              type="radio"
              name="ex-type"
              checked={type === t.value}
              onChange={() => setType(t.value)}
            />
            {t.label}
          </label>
        ))}
      </div>

      {/* Sub-formulario dinámico por tipo */}
      <div className="ex-subform">
        {type === 'quiz' && (
          <QuizFields
            options={options}
            setOptions={setOptions}
            multiple={multiple}
            setMultiple={setMultiple}
            correct={correct}
            setCorrect={setCorrect}
          />
        )}
        {type === 'calculo' && (
          <CalculoFields
            inputType={inputType}
            setInputType={setInputType}
            unit={unit}
            setUnit={setUnit}
            expectedValue={expectedValue}
            setExpectedValue={setExpectedValue}
            tolerance={tolerance}
            setTolerance={setTolerance}
          />
        )}
        {type === 'autoria_archivo' && (
          <AutoriaFields
            filename={filename}
            setFilename={setFilename}
            template={template}
            setTemplate={setTemplate}
            minLength={minLength}
            setMinLength={setMinLength}
          />
        )}
        {type === 'guiado_local' && <GuiadoFields steps={steps} setSteps={setSteps} />}
      </div>

      {formError && <p className="auth-error">{formError}</p>}

      <div className="admin-row">
        <button className="admin-btn" type="submit" disabled={busy}>
          {busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear ejercicio'}
        </button>
        <button className="admin-btn secondary" type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

// ─── Sub-formularios por tipo ───────────────────────────────────────────────

function QuizFields(props: {
  options: QuizOption[]
  setOptions: (o: QuizOption[]) => void
  multiple: boolean
  setMultiple: (b: boolean) => void
  correct: string[]
  setCorrect: (c: string[]) => void
}) {
  const { options, setOptions, multiple, setMultiple, correct, setCorrect } = props

  function toggleCorrect(id: string) {
    if (multiple) {
      setCorrect(correct.includes(id) ? correct.filter((c) => c !== id) : [...correct, id])
    } else {
      setCorrect([id])
    }
  }

  return (
    <>
      {options.map((opt, i) => (
        <div key={opt.id} className="ex-option-row">
          <input
            type={multiple ? 'checkbox' : 'radio'}
            name="correct"
            checked={correct.includes(opt.id)}
            onChange={() => toggleCorrect(opt.id)}
            title="Marcar como correcta"
          />
          <strong>{opt.id.toUpperCase()}</strong>
          <input
            type="text"
            value={opt.text}
            placeholder={`Opción ${opt.id.toUpperCase()}`}
            onChange={(e) => {
              const next = [...options]
              next[i] = { ...opt, text: e.target.value }
              setOptions(next)
            }}
          />
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setOptions(options.filter((_, j) => j !== i))
              setCorrect(correct.filter((c) => c !== opt.id))
            }}
          >
            ×
          </button>
        </div>
      ))}
      <div className="admin-row">
        <button
          type="button"
          className="admin-btn secondary"
          onClick={() => setOptions([...options, { id: letter(options.length), text: '' }])}
        >
          + agregar opción
        </button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
          <input type="checkbox" checked={multiple} onChange={(e) => setMultiple(e.target.checked)} />
          Permitir múltiples correctas
        </label>
      </div>
    </>
  )
}

function CalculoFields(props: {
  inputType: 'number' | 'text'
  setInputType: (t: 'number' | 'text') => void
  unit: string
  setUnit: (s: string) => void
  expectedValue: string
  setExpectedValue: (s: string) => void
  tolerance: string
  setTolerance: (s: string) => void
}) {
  return (
    <>
      <div className="admin-row">
        <div className="admin-field">
          <label>Tipo de input</label>
          <select value={props.inputType} onChange={(e) => props.setInputType(e.target.value as 'number' | 'text')}>
            <option value="number">Numérico</option>
            <option value="text">Texto</option>
          </select>
        </div>
        <div className="admin-field">
          <label htmlFor="c-unit">Unidad (opcional)</label>
          <input id="c-unit" value={props.unit} onChange={(e) => props.setUnit(e.target.value)} placeholder="USD" />
        </div>
      </div>
      <div className="admin-row">
        <div className="admin-field">
          <label htmlFor="c-val">Respuesta esperada</label>
          <input id="c-val" value={props.expectedValue} onChange={(e) => props.setExpectedValue(e.target.value)} required />
        </div>
        {props.inputType === 'number' && (
          <div className="admin-field">
            <label htmlFor="c-tol">Tolerancia ± (opcional)</label>
            <input id="c-tol" type="number" step="any" value={props.tolerance} onChange={(e) => props.setTolerance(e.target.value)} />
          </div>
        )}
      </div>
    </>
  )
}

function AutoriaFields(props: {
  filename: string
  setFilename: (s: string) => void
  template: string
  setTemplate: (s: string) => void
  minLength: string
  setMinLength: (s: string) => void
}) {
  return (
    <>
      <div className="admin-row">
        <div className="admin-field" style={{ flex: 1 }}>
          <label htmlFor="a-file">Nombre de archivo (opcional)</label>
          <input id="a-file" value={props.filename} onChange={(e) => props.setFilename(e.target.value)} placeholder="CLAUDE.md" />
        </div>
        <div className="admin-field">
          <label htmlFor="a-min">Longitud mínima (opcional)</label>
          <input id="a-min" type="number" min={0} value={props.minLength} onChange={(e) => props.setMinLength(e.target.value)} style={{ width: 120 }} />
        </div>
      </div>
      <div className="admin-field">
        <label htmlFor="a-tpl">Template inicial (opcional)</label>
        <textarea id="a-tpl" value={props.template} onChange={(e) => props.setTemplate(e.target.value)} />
      </div>
      <p className="ex-info">ℹ La evaluación automática con la API de Claude llega en la fase siguiente. Por ahora solo se guarda el contenido.</p>
    </>
  )
}

function GuiadoFields(props: { steps: string[]; setSteps: (s: string[]) => void }) {
  const { steps, setSteps } = props
  return (
    <>
      {steps.map((step, i) => (
        <div key={i} className="ex-step-row">
          <strong>{i + 1}.</strong>
          <input
            type="text"
            value={step}
            placeholder={`Paso ${i + 1}`}
            onChange={(e) => {
              const next = [...steps]
              next[i] = e.target.value
              setSteps(next)
            }}
          />
          <button type="button" className="icon-btn" onClick={() => setSteps(steps.filter((_, j) => j !== i))}>
            ×
          </button>
        </div>
      ))}
      <button type="button" className="admin-btn secondary" onClick={() => setSteps([...steps, ''])}>
        + agregar paso
      </button>
    </>
  )
}
