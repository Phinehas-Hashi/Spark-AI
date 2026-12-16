# Spark AI

Spark AI is the independent AI workspace for Spark Stack International Tech Firm.

## Current implementation
- Next.js 15 App Router, React 19 and TypeScript.
- Approved charcoal, gold and violet workspace design.
- Streaming chat UI powered by the Vercel AI SDK.
- Server-side AI Gateway model configuration.
- Chat endpoint remains disabled until authentication and access controls are implemented.

## Stack
- Next.js 15 App Router
- React 19
- TypeScript
- Vercel AI SDK 7
- Vercel AI Gateway
- Custom CSS design system and Lucide icons

## Local setup
```bash
npm install
cp .env.example .env.local
npm run dev
```

Configure `AI_GATEWAY_API_KEY` and `SPARK_AI_DEFAULT_MODEL` for local provider testing. On Vercel, AI Gateway can use the deployment's OIDC integration where configured.

**Security gate:** Keep `SPARK_AI_CHAT_ENABLED=false` until the authentication and authorization milestone is complete. Do not enable public chat on an unauthenticated deployment.

## Quality checks
```bash
npm run typecheck
npm run lint
npm run build
```

## Implementation roadmap
See [docs/IMPLEMENTATION_ROADMAP.md](docs/IMPLEMENTATION_ROADMAP.md).
