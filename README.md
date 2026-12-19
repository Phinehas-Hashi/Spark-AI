# Spark AI

Spark AI is the independent AI workspace for Spark Stack International Tech Firm.

## Product architecture

Spark AI is being built as three separate portals over shared identity, data and AI services:

1. **User Portal** — accepted by the user on 17 December 2026.
2. **Administrator Portal** — private operational management; manually accepted by the user on 18 December 2026.
3. **Founder Portal** — private executive governance; active implementation after Portal 2 acceptance.

The User Portal is the root experience at `/`; privileged accounts are redirected to the separate `/private-access` gate and cannot enter the User Portal. Administrator and Founder controls must not appear in the User Portal.

## User Portal

- Premium charcoal, gold and violet interface with responsive workspace layout.
- Authenticated chat workspace with owner-scoped conversations and a right-side model/usage panel.
- Five model catalogue entries with direct-provider availability checks and database/server-side model allowlisting; only Groq is currently wired directly.
- Model Hub capability filters and provider data-handling notices.
- AI Studio: Code Studio, Document Lab, Data & Analyse, Image Studio prompt design and App Builder briefs.
- Six specialist agent starters and private agent drafts; execution remains disabled.
- Private Knowledge Base with keyword search, source-grounded chat, download, deletion and retention; separate Shared Library for published team resources.
- OCR and local semantic indexing are opt-in to avoid unexpected mobile-data downloads.
- Conversation history with search, rename, archive, restore, export and permanent deletion, plus a private Saved Items library for bookmarked responses.
- Daily/monthly quotas, per-request token caps and per-model request summaries.
- Settings with profile, AI preferences, opt-in personal memory, notification preferences, model access, usage and privacy controls.

## Administrator Portal

Portal 2 is under active implementation on `design/spark-ai-workspace`. Its private workspace includes Overview, Members, Invitations, Usage, Subscription Support, Support Tickets, Verification, Moderation, Shared Knowledge, Service Status and Permissions. Administrative access is server-side role-checked; Founder governance and provider controls remain excluded. Shared Library resources are separate from personal Knowledge Base files and only published resources are visible to active Standard/Premium members. These workflows are not live until security tests, CI, deployment and manual acceptance pass.

## Model and provider policy

The current catalogue contains:
- `nvidia/nemotron-3.5-lightning-free`
- `recursive/flint-v1.1`
- `reflection/beam-contributor`
- `stealth/glyph-cluster`
- `subquadratic/subq-savant-1.4`

Chat routes directly to Groq GPT-OSS 120B. The Groq Free plan is rate-limited; Developer plan usage is billed. Preview chat requires explicit Free-plan confirmation. Paid fallback is disabled. Provider data-handling terms apply; do not submit sensitive or confidential information.

Paid models and paid fallbacks remain blocked. Chat remains disabled until both the environment gate and database control are explicitly enabled after readiness approval. No provider request should occur while either gate is closed.

## Stack

- Next.js 15 App Router
- React 19
- TypeScript
- Vercel AI SDK 7
- Direct Groq API
- Firebase Authentication
- Isolated Spark AI Supabase project
- Custom CSS design system and Lucide icons

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Configure server-side credentials only in local environment variables or the approved deployment environment. Never commit secrets or paste them into chat.

## Quality checks

```bash
npm run typecheck
npm run lint
npm run build
```

## Deployment gate

The single Portal 1 preview was deployed after implementation, CI checks and security review; the user confirmed all manual acceptance tests passed on 17 December 2026. Portal 2 must be completed and validated before a single preview deployment is created. The development branch remains open. No merge to `main`, production deployment, provider activation or Academy project changes without explicit approval.

See [docs/IMPLEMENTATION_ROADMAP.md](docs/IMPLEMENTATION_ROADMAP.md) and [docs/USER_PORTAL_ACCEPTANCE.md](docs/USER_PORTAL_ACCEPTANCE.md).
