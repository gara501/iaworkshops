import { useCallback, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import type { AiFeedback } from '@/types'

type Status = 'idle' | 'loading' | 'done' | 'error'

/**
 * Cliente del frontend para la evaluación con IA. NO conoce a Groq: solo invoca
 * la Edge Function `evaluate-submission`, que es la que habla con el proveedor.
 * Toda la lógica de LLM queda del lado servidor; acá solo manejamos el estado
 * de la UI (carga / error / reintento).
 */
export function useAiEvaluation(client: SupabaseClient | null, participantId: string) {
  const [status, setStatus] = useState<Status>('idle')
  const [feedback, setFeedback] = useState<AiFeedback | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const evaluate = useCallback(
    async (exerciseId: string, content: string): Promise<AiFeedback | null> => {
      if (!client) return null
      setStatus('loading')
      setErrorMsg(null)

      const { data, error } = await client.functions.invoke('evaluate-submission', {
        body: { exercise_id: exerciseId, participant_id: participantId, content },
      })

      // functions.invoke marca error ante status >= 400; traducimos a mensajes
      // accionables en español según el tipo de fallo que devuelve la función.
      if (error || !data?.feedback) {
        const kind = (data as { kind?: string } | null)?.kind
        setErrorMsg(messageFor(kind))
        setStatus('error')
        return null
      }

      setFeedback(data.feedback as AiFeedback)
      setStatus('done')
      return data.feedback as AiFeedback
    },
    [client, participantId],
  )

  const reset = useCallback(() => {
    setStatus('idle')
    setErrorMsg(null)
  }, [])

  return { status, feedback, errorMsg, evaluate, reset, setFeedback }
}

function messageFor(kind?: string): string {
  switch (kind) {
    case 'timeout':
      return 'La evaluación tardó demasiado. Probá reintentar.'
    case 'network':
    case 'http':
      return 'No pudimos contactar al evaluador. Revisá tu conexión y reintentá.'
    case 'parse':
      return 'El evaluador devolvió una respuesta inesperada. Reintentá.'
    case 'config':
      return 'El evaluador no está configurado. Avisale al facilitador.'
    default:
      return 'No se pudo evaluar. Reintentá en un momento.'
  }
}
