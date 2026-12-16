# Spark AI implementation roadmap

## Architecture
- Identity: existing Firebase Authentication project `spark-stack-academy-ssa`.
- Data: existing Supabase project `jiqejvhvebuadxojpxpg`.
- Isolation: dedicated `spark_ai` Postgres schema, separate from Academy's existing `public.spark_ai_*` tables.
- Access: Firebase ID tokens verified with Firebase Admin on every API request; server-only Supabase secret key; every query scoped to the verified Firebase UID; RLS enabled and direct client-role grants revoked.
- Model calls: Vercel AI Gateway, server-side only.
- Production Academy data and deployments remain untouched.

## Milestone 1 — Identity and persistent streaming chat
- [x] Add AI SDK streaming endpoint and server-side model configuration.
- [x] Add Firebase email/password and Google sign-in UI.
- [x] Verify Firebase ID tokens server-side.
- [x] Add owner-scoped conversation APIs and archived deletion.
- [x] Load conversation history from database and persist streamed responses.
- [ ] Create and expose the dedicated `spark_ai` schema for server-role access only.
- [ ] Configure preview-only environment variables.
- [ ] Validate CI and preview build.
- [ ] Test sign-in, conversation ownership, persistence and streaming.

## Milestone 2 — Model Hub and usage
- [ ] Discover model availability from live gateway metadata.
- [ ] Add manual selection and automatic routing.
- [ ] Track tokens, latency, errors and cost; enforce per-user and global limits.

## Milestone 3 — Knowledge Base
- [ ] Private file upload and storage.
- [ ] Text extraction, chunking and retrieval with source references.
- [ ] Workspace ownership, deletion and retention controls.

## Milestone 4 — AI Studio and Agents
- [ ] Prompt and workflow builder.
- [ ] Typed tools with permission scopes.
- [ ] Human approval for consequential actions.
- [ ] Execution history, cancellation and evaluations.

## Milestone 5 — Administration and release
- [ ] Provider configuration and secret status.
- [ ] User, usage, cost and error dashboards.
- [ ] Privacy, export, retention and deletion controls.
- [ ] Security, accessibility, mobile and load acceptance tests.

## Security gates
- Chat stays disabled unless `SPARK_AI_CHAT_ENABLED=true`.
- Firebase Admin and Supabase secret keys are server-only.
- The custom schema must not grant `anon` or `authenticated` access.
- No merge to main or production deployment without explicit approval.
