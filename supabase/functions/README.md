# Edge Functions

## `evaluate-submission`

Intermediario seguro entre el participante y **Groq** para el feedback con IA de
los ejercicios `autoria_archivo`. La `GROQ_KEY` vive solo en el entorno de la
función (nunca en el bundle del cliente).

### Arquitectura

```
Browser  ──functions.invoke('evaluate-submission')──▶  Edge Function (Deno)
                                                          │ lee GROQ_KEY (secreto)
                                                          │ lee exercise.eval_prompt (service-role)
                                                          ▼
                                                        Groq  (gpt-oss-20b, json_schema strict)
                                                          │
                                          UPDATE responses.ai_feedback ◀──┘
```

- **`llm.ts`** — único archivo que conoce a Groq. Firma proveedor-agnóstica
  `evaluarConIA(systemPrompt, contenido)`. Para cambiar de proveedor (Ollama,
  OpenAI, etc.) se reescribe SOLO este archivo.
- **`index.ts`** — handler: valida, lee el ejercicio, llama al LLM, persiste.
- El prompt de evaluación es **configurable por ejercicio**
  (`expected_answer.eval_prompt`, ver `supabase/content/eval_prompts.sql`).
  Si falta, usa un prompt genérico.

### Modelo y JSON estructurado

Usa `openai/gpt-oss-20b` con `response_format: json_schema` en modo `strict`
(constrained decoding → el output siempre respeta el schema). Aun así, `llm.ts`
parsea y valida defensivamente por timeouts, 429 y cortes de red.

### Deploy

Requiere la Supabase CLI y el proyecto linkeado (`supabase link`).

```bash
# 1. Subir el secreto de Groq (una vez; o desde el dashboard → Edge Functions → Secrets)
supabase secrets set GROQ_KEY=gsk_...

# 2. Desplegar la función
supabase functions deploy evaluate-submission
```

`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta Supabase
automáticamente en el entorno de la función — no hay que setearlos.

### Probar en local

```bash
supabase functions serve evaluate-submission --env-file .env
# luego invocá desde el frontend en dev, o con curl:
curl -i --location 'http://localhost:54321/functions/v1/evaluate-submission' \
  --header 'Content-Type: application/json' \
  --data '{"exercise_id":"<uuid>","participant_id":"<uuid>","content":"..."}'
```
