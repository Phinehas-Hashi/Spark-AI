# Spark AI

Spark AI is the independent AI workspace for Spark Stack International Tech Firm.

## Product architecture

Spark AI is being built as three separate portals over shared identity, data and AI services:

1. **User Portal** — the public product for Standard and Premium users.
2. **Administrator Portal** — private operational management; deferred until User Portal acceptance.
3. **Founder Portal** — private executive governance; deferred until User Portal acceptance.

The current development priority is Portal 1 only. The User Portal is the root experience at `/`; privileged accounts are redirected to the separate `/private-access` gate and cannot enter the User Portal. Administrator and Founder portal pages remain deferred; Portal 1 has now been accepted by the user. Administrator and Founder controls must not appear in the User Portal.

## User Portal

- Premium charcoal, gold and violet interface with responsive workspace layout.
- Authenticated chat workspace with owner-scoped conversations and a right-side model/usage panel.
- Five free-model catalogue entries with live zero-price checks and database/server-side model allowlisting.
- Model Hub capability filters and provider data-handling notices.
- AI Studio: Code Studio, Document Lab, Data & Analyse, Image Studio prompt design and App Builder briefs.
- Six specialist agent starters and private agent drafts; execution remains disabled.
- Private Knowledge Base with keyword search, source-grounded chat, download, deletion and retention.
- OCR and local semantic indexing are opt-in to avoid unexpected mobile-data downloads.
- Conversation history with search, rename, archive, restore, export and permanent deletion, plus a private Saved Items library for bookmarked responses.
- Daily/monthly quotas, per-request token caps and per-model request summaries.
- Settings with profile, AI preferences, opt-in personal memory, notification preferences, model access, usage and privacy controls.

## Model and provider policy

The current catalogue contains:
- `nvidia/nemotron-3.5-lightning-free`
- `recursive/flint-v1.1`
- `reflection/beam-contributor`
- `stealth/glyph-cluster`
- `subquadratic/subq-savant-1.4`

All five currently appear with zero input and output price in the Vercel AI Gateway catalogue. Zero price is not a privacy guarantee. None currently advertises both zero-data-retention and no-training protection. Do not submit sensitive or confidential information.

Paid models and paid fallbacks remain blocked. Chat remains disabled until both the environment gate and database control are explicitly enabled after readiness approval. No provider request should occur while either gate is closed.

## Stack

- Next.js 15 App Router
- React 19
- TypeScript
- Vercel AI SDK 7
- Vercel AI Gateway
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

The single Portal 1 preview was deployed after implementation, CI checks and security review; the user confirmed all manual acceptance tests passed on 17 December 2026. The development branch remains open. No merge to `main`, production deployment, provider activation or Academy project changes without explicit approval. No merge to `main`, production deployment, provider activation or Academy project changes without explicit approval.

See [docs/IMPLEMENTATION_ROADMAP.md](docs/IMPLEMENTATION_ROADMAP.md) and [docs/USER_PORTAL_ACCEPTANCE.md](docs/USER_PORTAL_ACCEPTANCE.md).
