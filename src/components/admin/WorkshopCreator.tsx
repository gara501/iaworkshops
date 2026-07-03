import { useState, type FormEvent } from 'react'

import type { Workshop } from '@/types'

interface Props {
  onCreate: (title: string, sessionDate: string | null) => Promise<Workshop | null>
}

/** Formulario para crear un workshop; el código de acceso se autogenera. */
export function WorkshopCreator({ onCreate }: Props) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    const created = await onCreate(title.trim(), date || null)
    setBusy(false)
    if (created) {
      setTitle('')
      setDate('')
    }
  }

  return (
    <section className="admin-section">
      <h2>Crear workshop</h2>
      <form className="admin-row" onSubmit={handleSubmit}>
        <div className="admin-field" style={{ flex: 1 }}>
          <label htmlFor="w-title">Título</label>
          <input
            id="w-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Workshop Claude Code"
            required
          />
        </div>
        <div className="admin-field">
          <label htmlFor="w-date">Fecha</label>
          <input
            id="w-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <button className="admin-btn" type="submit" disabled={busy}>
          {busy ? 'Creando…' : 'Crear + generar código'}
        </button>
      </form>
    </section>
  )
}
