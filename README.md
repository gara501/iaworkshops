# IA Workshops — Claude Code

App web para un workshop presencial (2 h) sobre **Claude Code y su ecosistema**:
Context Management, CLAUDE.md, MCPs, Skills, Subagents, SDD/Speckit, Agent Hooks,
Plugins, Interfaces, Tokens/Pricing y Git Worktrees.

El **admin** (facilitador) controla qué módulos están desbloqueados; los
**participantes** entran con un código de acceso simple y avanzan a su ritmo
dentro de los módulos disponibles.

## Stack

- **Frontend:** React 19 + Vite 6 + TypeScript
- **Routing:** React Router v7
- **Animaciones:** Framer Motion (paquete `motion`)
- **Backend / datos:** Supabase (Postgres + Auth + Realtime)

## Estructura del proyecto

```
src/
├── components/       # UI reutilizable (PageTransition, ...)
├── pages/            # Vistas: Login, AdminLogin, Workshop, Admin
├── lib/              # Integraciones (supabaseClient)
├── hooks/            # Custom hooks (vacío por ahora)
├── types/            # Tipos compartidos (vacío por ahora)
├── router.tsx        # Rutas + transiciones (AnimatePresence)
├── App.tsx           # BrowserRouter
├── main.tsx          # Punto de entrada
└── index.css         # Estilos base
```

### Rutas base

| Ruta           | Vista        | Público      |
| -------------- | ------------ | ------------ |
| `/login`       | `Login`      | Participante |
| `/workshop`    | `Workshop`   | Participante |
| `/admin/login` | `AdminLogin` | Admin        |
| `/admin`       | `Admin`      | Admin        |

`/` redirige a `/login`.

## Requisitos

- Node.js 20+ (probado con Node 22)
- Una cuenta de [Supabase](https://supabase.com) con un proyecto creado

## Instalación

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.example .env.local
# Editá .env.local con tus credenciales de Supabase

# 3. Levantar el servidor de desarrollo
npm run dev
```

## Variables de entorno

Copiá `.env.example` a `.env.local` y completá:

| Variable                 | Descripción                                                        |
| ------------------------ | ------------------------------------------------------------------ |
| `VITE_SUPABASE_URL`      | URL del proyecto (Dashboard → Project Settings → API)              |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave pública `anon` (se protege con Row Level Security)           |

> Solo las variables con prefijo `VITE_` quedan expuestas al frontend.
> La `anon key` es pública por diseño; **nunca** pongas la `service_role` key
> en el frontend.

## Scripts

| Comando           | Descripción                                 |
| ----------------- | ------------------------------------------- |
| `npm run dev`     | Servidor de desarrollo (Vite)               |
| `npm run build`   | Compila TypeScript y genera el build de prod |
| `npm run preview` | Sirve el build de producción localmente     |
| `npm run lint`    | Linter                                      |

## Base de datos

El schema, las políticas de RLS y el seed de los 11 módulos viven en
[`supabase/`](./supabase/README.md). Ver ese README para el modelo de datos
y cómo aplicar las migraciones.

## Estado actual

- ✅ Proyecto Vite + React + TypeScript con estructura escalable
- ✅ Cliente de Supabase configurado
- ✅ Routing con las 4 rutas base (placeholders)
- ✅ Framer Motion + componente de transición de página
- ✅ Schema de base de datos: tablas, RLS (Nivel B) y seed de los 11 módulos

Pendiente (fases siguientes): lógica de negocio, diseño visual, carga de
ejercicios e integración con la API de Claude para feedback automático.
