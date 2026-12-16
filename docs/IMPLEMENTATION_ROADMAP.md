# Spark AI implementation roadmap

## Architecture
- Identity: existing Firebase Authentication project `spark-stack-academy-ssa`.
- Data: existing Supabase project `jiqejvhvebuadxojpxpg`.
- Isolation: dedicated `spark_ai` Postgres schema, separate from Academy's existing `public.spark_ai_*` tables.
- Authentication: Firebase ID tokens verified with Google's published Firebase signing keys in the Next.js API and the Supabase Edge Function.
- Data access: dedicated Supabase Edge Function uses the built-in server-side service-role credential; every operation is scoped to the verified Firebase UID. The service-role key is never copied into Vercel or browser code.
- Database: RLS enabled; direct `anon` and `authenticated` grants revoked. Only the server function uses the service role.
- Model calls: Vercel AI SDK through Vercel AI Gateway.
- Academy's existing tables and production app deployment remain untouched.

## Milestone 1 — Identity and persistent streaming chat
- [x] Add AI SDK streaming endpoint and server-side model configuration.
- [x] Add Firebase email/password and Google sign-in UI.
- [x] Verify Firebase ID tokens server-side.
- [x] Create dedicated `spark_ai` schema with conversations, messages and usage tables.
- [x] Enable RLS and revoke direct public/authenticated database access.
- [x] Deploy dedicated `spark-ai-data` Edge Function with Firebase JWT verification and owner-scoped operations.
- [x] Add owner-scoped conversation APIs and archive operation.
- [x] Load conversation history from the database and persist streamed responses.
- [ ] Configure preview-only Firebase and Supabase public environment variables.
- [ ] Validate CI and preview build.
- [ ] Test sign-in, conversation ownership, persistence and streaming.

## Milestone 2 — Model Hub and usage
- [ ] Discover model availability from live gateway metadata.
- [ ] Add manual model selection and automatic routing.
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

## Security notes
- Chat remains disabled unless `SPARK_AI_CHAT_ENABLED=true`.
- Firebase ID tokens are verified for signature, issuer, audience, expiry and subject.
- Supabase service-role credentials remain inside Supabase Edge Function runtime.
- The `spark_ai` schema is isolated from Academy's existing `public.spark_ai_*` tables.
- No merge to main or production deployment without explicit approval.
