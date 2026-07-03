import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

import { workshopChannel } from '@/lib/realtime'
import {
  UNLOCK_EVENT,
  type UnlockChangedPayload,
  type WorkshopStatus,
} from '@/types'

interface ParticipantChannelState {
  /** Último unlocked_order conocido (del broadcast o del valor inicial). */
  unlockedOrder: number
  /** Estado del workshop según el último broadcast. */
  status: WorkshopStatus
}

/**
 * Canal del participante. Se suscribe al mismo canal que el admin y:
 *  - Publica su presencia (participantId, name, currentModule) vía track().
 *  - Escucha el broadcast `unlock_changed` para actualizar la UI al instante,
 *    sin recargar y sin depender de RLS-sobre-Realtime (ver diseño Nivel B).
 */
export function useParticipantWorkshopChannel(params: {
  client: SupabaseClient | null
  workshopId: string
  participantId: string
  name: string
  currentModule: number | null
  initialUnlockedOrder: number
  initialStatus: WorkshopStatus
}): ParticipantChannelState {
  const {
    client,
    workshopId,
    participantId,
    name,
    currentModule,
    initialUnlockedOrder,
    initialStatus,
  } = params

  const [unlockedOrder, setUnlockedOrder] = useState(initialUnlockedOrder)
  const [status, setStatus] = useState<WorkshopStatus>(initialStatus)
  const channelRef = useRef<RealtimeChannel | null>(null)

  // Suscripción: se rearma solo si cambia el cliente o el workshop.
  useEffect(() => {
    if (!client) return

    const channel = client.channel(workshopChannel(workshopId), {
      config: { presence: { key: participantId } },
    })

    channel
      .on('broadcast', { event: UNLOCK_EVENT }, ({ payload }) => {
        const p = payload as UnlockChangedPayload
        setUnlockedOrder(p.unlocked_order)
        setStatus(p.status)
      })
      .subscribe((subStatus) => {
        if (subStatus === 'SUBSCRIBED') {
          channel.track({ participantId, name, currentModule })
        }
      })

    channelRef.current = channel

    return () => {
      client.removeChannel(channel)
      channelRef.current = null
    }
    // currentModule se actualiza aparte (abajo) para no re-suscribir en cada cambio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, workshopId, participantId, name])

  // Actualiza la presencia cuando el participante cambia de módulo,
  // sin recrear el canal.
  useEffect(() => {
    channelRef.current?.track({ participantId, name, currentModule })
  }, [currentModule, participantId, name])

  return { unlockedOrder, status }
}
