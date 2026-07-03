// ═══════════════════════════════════════════════════════════════════════════
// Capa de cliente LLM — ÚNICO archivo que conoce el proveedor (Groq).
//
// El resto de la función llama a `evaluarConIA(systemPrompt, contenido)` y
// recibe un `AiFeedback` ya parseado y validado. Si mañana cambiás de proveedor
// (Ollama local, OpenAI, otro), reescribís SOLO este archivo: la firma es
// proveedor-agnóstica a propósito (requisito de desacople).
// ═══════════════════════════════════════════════════════════════════════════

/** Forma que consume la UI. Debe coincidir con AiFeedback en src/types. */
export interface AiFeedback {
  puntaje: number
  fortalezas: string[]
  sugerencias_de_mejora: string[]
}

/** Error tipado para que el handler distinga fallos del proveedor. */
export class LlmError extends Error {
  constructor(
    message: string,
    readonly kind: 'config' | 'network' | 'http' | 'parse' | 'timeout',
  ) {
    super(message)
    this.name = 'LlmError'
  }
}

// Groq es OpenAI-compatible. gpt-oss-20b es el modelo elegido: soporta
// response_format json_schema con strict:true (constrained decoding → el
// output SIEMPRE respeta el schema), es el más rápido y de los más baratos.
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_MODEL = 'openai/gpt-oss-20b'
const TIMEOUT_MS = 25_000

// Schema estricto. En strict mode Groq exige que TODAS las propiedades estén
// en `required` y que el objeto declare additionalProperties:false.
const FEEDBACK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['puntaje', 'fortalezas', 'sugerencias_de_mejora'],
  properties: {
    puntaje: {
      type: 'integer',
      minimum: 0,
      maximum: 100,
      description: 'Puntaje global de 0 a 100 según los criterios del prompt.',
    },
    fortalezas: {
      type: 'array',
      items: { type: 'string' },
      description: 'Qué hizo bien. 1 a 4 puntos concretos.',
    },
    sugerencias_de_mejora: {
      type: 'array',
      items: { type: 'string' },
      description: 'Qué mejorar, accionable. 1 a 4 puntos concretos.',
    },
  },
}

/**
 * Evalúa `contenido` con la rúbrica de `systemPrompt` y devuelve feedback
 * estructurado. Lanza LlmError con `kind` clasificado ante cualquier fallo.
 */
export async function evaluarConIA(
  systemPrompt: string,
  contenido: string,
): Promise<AiFeedback> {
  const apiKey = Deno.env.get('GROQ_KEY')
  if (!apiKey) {
    throw new LlmError('GROQ_KEY no está configurada en el entorno de la función', 'config')
  }

  // Timeout duro: si Groq tarda demasiado, abortamos y el handler responde
  // un error reintentable en vez de dejar al participante esperando.
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)

  let res: Response
  try {
    res = await fetch(GROQ_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.2, // baja: evaluar es una tarea de juicio, no creativa
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content:
              'Evaluá el siguiente contenido enviado por el participante. ' +
              'Respondé SOLO con el JSON del schema, en español.\n\n' +
              '--- CONTENIDO ---\n' +
              contenido,
          },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'feedback', strict: true, schema: FEEDBACK_SCHEMA },
        },
      }),
    })
  } catch (e) {
    // AbortError = timeout; el resto = fallo de red.
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new LlmError('La evaluación tardó demasiado', 'timeout')
    }
    throw new LlmError(`Fallo de red al contactar a Groq: ${String(e)}`, 'network')
  } finally {
    clearTimeout(timer)
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new LlmError(`Groq respondió ${res.status}: ${detail.slice(0, 300)}`, 'http')
  }

  // Parseo defensivo: aun con strict mode, la envoltura (choices/message) o un
  // corte parcial pueden romper. Validamos forma antes de confiar.
  let raw: string
  try {
    const json = await res.json()
    raw = json?.choices?.[0]?.message?.content
    if (typeof raw !== 'string') throw new Error('sin content')
  } catch {
    throw new LlmError('Respuesta de Groq sin el campo esperado', 'parse')
  }

  return parseFeedback(raw)
}

/** Parsea y normaliza el JSON del modelo a un AiFeedback confiable. */
function parseFeedback(raw: string): AiFeedback {
  let obj: unknown
  try {
    obj = JSON.parse(raw)
  } catch {
    throw new LlmError('El modelo no devolvió JSON válido', 'parse')
  }

  const o = obj as Record<string, unknown>
  const puntaje = Number(o?.puntaje)
  const fortalezas = o?.fortalezas
  const sugerencias = o?.sugerencias_de_mejora

  if (
    !Number.isFinite(puntaje) ||
    !Array.isArray(fortalezas) ||
    !Array.isArray(sugerencias)
  ) {
    throw new LlmError('El JSON no tiene la forma esperada', 'parse')
  }

  return {
    puntaje: Math.max(0, Math.min(100, Math.round(puntaje))),
    fortalezas: fortalezas.map(String).filter((s) => s.trim() !== ''),
    sugerencias_de_mejora: sugerencias.map(String).filter((s) => s.trim() !== ''),
  }
}
