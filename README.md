# Spark AI

Spark AI is the independent AI workspace for Spark Stack International Tech Firm.

## Current milestone
The first implementation milestone is the visual workspace. The approved design is documented in [docs/APPROVED_VISUAL_DESIGN.md](docs/APPROVED_VISUAL_DESIGN.md).

## Stack
- Next.js 15 App Router
- React 19
- TypeScript
- Custom CSS design system
- Lucide icons

## Run locally
```bash
npm install
npm run dev
```

## Quality checks
```bash
npm run typecheck
npm run lint
npm run build
```

The current workspace is a frontend prototype. Model-provider connections, authentication, persistent history, uploads and agent execution are not yet wired to live services. Do not treat illustrative model choices or status labels as live provider availability.
