# Nomipaq Hub

Centraliza, limpia, valida y exporta bases de empleados dispersas para 
generar la Base Maestra que sube a Nomipaq.

## Stack
Next.js App Router · TypeScript · Tailwind · Drizzle ORM · PostgreSQL · 
Vercel · Inngest · NextAuth

## Decisiones de arquitectura
Ver `docs/context/ADR-000-decisiones-aprobadas.md`.

## Setup rápido
1. `cp .env.example .env.local` y completa valores.
2. `npm install`
3. `npm run db:migrate && npm run db:seed`
4. `npm run create-admin -- --email tu@email.com`
5. `npm run dev`

## Fases del proyecto
- [ ] Fase 0: Validación ADRs
- [ ] Fase 1: Esquema + seeds
- [ ] Fase 2: Motor de importación
- [ ] Fase 3: Exportación Nomipaq
- [ ] Fase 4: UI
- [ ] Fase 5: Auth + roles + PII
- [ ] Fase 6: Testing + cron + docs
