import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { PageTransition } from '@/components/PageTransition'
import { ExerciseManager } from '@/components/admin/ExerciseManager'
import { ParticipantsList } from '@/components/admin/ParticipantsList'
import { ProgressTable } from '@/components/admin/ProgressTable'
import { ResultsTable } from '@/components/admin/ResultsTable'
import { UnlockControls } from '@/components/admin/UnlockControls'
import { WorkshopCreator } from '@/components/admin/WorkshopCreator'
import { useAdminSession } from '@/hooks/useAdminSession'
import { useAdminWorkshopChannel } from '@/hooks/useAdminWorkshopChannel'
import { useModules } from '@/hooks/useModules'
import { useWorkshopAdmin } from '@/hooks/useWorkshopAdmin'
import { useWorkshopProgress } from '@/hooks/useWorkshopProgress'
import { useWorkshopResults } from '@/hooks/useWorkshopResults'
import { supabase } from '@/lib/supabaseClient'
import type { UnlockChangedPayload, Workshop } from '@/types'
import '@/pages/Admin.css'

/** Panel del facilitador: crear workshops, controlar avance y ver progreso en vivo. */
export function Admin() {
  const navigate = useNavigate()
  const { session } = useAdminSession()
  const { workshops, loading, error, createWorkshop, updateWorkshop } = useWorkshopAdmin()
  const { modules } = useModules()

  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Selecciona el primer workshop automáticamente cuando cargan.
  useEffect(() => {
    if (!selectedId && workshops.length > 0) setSelectedId(workshops[0].id)
  }, [workshops, selectedId])

  const selected = workshops.find((w) => w.id === selectedId) ?? null

  // Realtime del workshop seleccionado (presence + broadcast + responses).
  const { connected, broadcastUnlock, responsesVersion } =
    useAdminWorkshopChannel(selectedId)
  const { rows } = useWorkshopProgress(selectedId, responsesVersion)
  const { summaries } = useWorkshopResults(selectedId, responsesVersion)

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/admin/login', { replace: true })
  }

  // Persiste el cambio en DB y luego lo emite por broadcast a los participantes.
  async function handleUnlockChange(
    patch: Partial<Workshop>,
    payload: UnlockChangedPayload,
  ) {
    if (!selected) return
    const updated = await updateWorkshop(selected.id, patch)
    if (updated) broadcastUnlock(payload)
  }

  return (
    <PageTransition>
      <div className="admin-shell">
        <header className="admin-header">
          <h1>Panel facilitador</h1>
          <div>
            <span style={{ color: '#666', marginRight: 12, fontSize: '0.85rem' }}>
              {session?.user.email}
            </span>
            <button className="admin-btn secondary" onClick={handleLogout}>
              Cerrar sesión
            </button>
          </div>
        </header>

        {error && <p className="auth-error">{error}</p>}

        <WorkshopCreator onCreate={createWorkshop} />

        {/* Selector de workshop */}
        <section className="admin-section">
          <h2>Workshops</h2>
          {loading ? (
            <p>Cargando…</p>
          ) : workshops.length === 0 ? (
            <p style={{ color: '#888', margin: 0 }}>
              No hay workshops todavía. Creá uno arriba.
            </p>
          ) : (
            workshops.map((w) => (
              <div
                key={w.id}
                className={`workshop-item ${w.id === selectedId ? 'active' : ''}`}
                onClick={() => setSelectedId(w.id)}
              >
                <span>
                  {w.title}{' '}
                  <span className="code-pill">{w.access_code}</span>
                </span>
                <span className={`badge ${w.status}`}>{w.status}</span>
              </div>
            ))
          )}
        </section>

        {selected && (
          <>
            <UnlockControls workshop={selected} onChange={handleUnlockChange} />
            <ParticipantsList connected={connected} />
            <ProgressTable rows={rows} connectedCount={connected.length} />
            <ResultsTable summaries={summaries} workshopTitle={selected.title} />
          </>
        )}

        {/* Gestión de ejercicios: independiente del workshop (currículum global) */}
        {modules.length > 0 && <ExerciseManager modules={modules} />}
      </div>
    </PageTransition>
  )
}
