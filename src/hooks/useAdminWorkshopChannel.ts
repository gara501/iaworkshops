import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabaseClient'
import { workshopChannel } from '@/lib/realtime'
import {
  UNLOCK_EVENT,
  type ParticipantPresence,
  type UnlockChangedPayload,
} from '@/types'

interface AdminChannelState {
  /** Participantes conectados ahora (vía Presence). */
  connected: ParticipantPresence[]
  /** Emite el broadcast de desbloqueo a los participantes. */
  broadcastUnlock: (payload: UnlockChangedPayload) => void
  /** Cambia (por evento de responses) para que el consumidor re-fetchee progreso. */
  responsesVersion: number
}

/**
 * Canal admin del workshop. Combina en una sola conexión:
 *  - Presence      → quiénes están conectados y qué módulo miran
 *  - Broadcast      → empujar el cambio de desbloqueo a los participantes
 *  - Postgres Changes → detectar entregas en `responses` (progreso agregado)
 */
export function useAdminWorkshopChannel(
  workshopId: string | null,
): AdminChannelState {
  const [connected, setConnected] = useState<ParticipantPresence[]>([])
  const [responsesVersion, setResponsesVersion] = useState(0)
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    if (!workshopId) return

    const channel = supabase.channel(workshopChannel(workshopId), {
      config: { presence: { key: 'admin' } },
    })

    channel
      // Presence: recomputa la lista de conectados en cada sync.
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<ParticipantPresence>()
        // presenceState devuelve { key: [meta, ...] } donde cada meta trae
        // además un presence_ref inyectado por Supabase. Aplanamos, filtramos
        // los que tienen identidad de participante y normalizamos al tipo propio.
        const people = Object.values(state)
          .flat()
          .filter((m) => 'participantId' in m)
          .map((m) => ({
            participantId: m.participantId,
            name: m.name,
            currentModule: m.currentModule,
          }))
        setConnected(people)
      })
      // Postgres Changes: cualquier entrega en responses de este workshop.
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'responses' },
        () => setResponsesVersion((v) => v + 1),
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [workshopId])

  const broadcastUnlock = useCallback((payload: UnlockChangedPayload) => {
    channelRef.current?.send({
      type: 'broadcast',
      event: UNLOCK_EVENT,
      payload,
    })
  }, [])

  return { connected, broadcastUnlock, responsesVersion }
}
