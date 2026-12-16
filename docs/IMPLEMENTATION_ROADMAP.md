# Spark AI implementation roadmap

## Architecture
- Identity: existing Firebase Authentication project spark-stack-academy-ssa; Firebase identities remain shared and are not migrated.
- Core chat data: isolated Spark AI Supabase project xwvkyawaxsogvszfhioc; the spark_ai schema contains conversations, messages, usage, entitlements and quota reservations.
- Knowledge Base and retention use the same isolated Spark AI Supabase project and private Storage bucket.
- Core chat and Knowledge Base Edge Functions independently verify Firebase ID tokens and scope records to the verified Firebase UID.
- Supabase service-role credentials remain inside Edge Function runtimes; direct client grants to anon and authenticated are revoked.
- Academy production project jiqejvhvebuadxojpxpg is not changed or deleted; its legacy Spark AI tables are retained as a rollback copy.
- No merge to main or production deployment without explicit approval.

## Milestone 1 — Identity and persistent conversations
- [x] Firebase email/password and Google sign-in UI.
- [x] Verify Firebase ID tokens server-side.
- [x] Owner-scoped conversation APIs, history and archive.
- [x] Isolate Spark AI core data in the dedicated Spark AI Supabase project.
- [x] Preserve the four existing conversation records; no messages, usage rows or entitlements existed to transfer.
- [x] Deploy the Firebase-authenticated spark-ai-data Edge Function to the isolated project.
- [x] Point the Spark AI preview branch core Supabase environment variables to the isolated project.
- [ ] Validate CI and a fresh preview deployment with the isolated data service.
- [ ] Test sign-in, history, persistence and ownership isolation.

## Milestone 2 — Model Hub and usage
- [ ] Discover model availability from live gateway metadata.
- [ ] Add manual model selection and automatic routing.
- [ ] Track tokens, latency, errors and cost; enforce per-user and global limits.

## Milestone 3 — Knowledge Base
- [x] Dedicated isolated Supabase project and private Storage bucket.
- [x] Owner-scoped document and chunk tables with restricted grants.
- [x] Full-text and semantic retrieval, embeddings and source metadata.
- [x] Browser-side OCR for scanned PDF pages with bounded page and text limits.
- [x] Retention enforcement worker and daily schedule.
- [ ] Validate CI and fresh preview build.
- [ ] Test OCR, common document formats, ownership isolation, download, deletion and retention expiry.

## Milestone 4 — Workspace foundation and model access
- [x] Workspace shell, navigation and persistent History UI.
- [ ] Complete Model Hub provider discovery and free-model availability checks.
- [ ] Keep paid models and paid fallback disabled unless separately approved.

## Milestone 5 — AI Studio and Agents
- [x] Create isolated server-only data schema for workflows, agents, tools, runs, approvals, execution events and evaluations.
- [ ] Prompt and workflow builder UI with draft/version management.
- [ ] Typed tools with explicit permission scopes and default-deny registration.
- [ ] Human approval for consequential actions before execution.
- [ ] Execution history, cancellation and event timeline.
- [ ] Evaluation case builder and repeatable evaluation runs.
- [ ] Safe sandboxing and tool-level authorization tests.
- [ ] Implement authenticated owner-scoped server APIs and preview verification.

## Milestone 6 — Administration and release
- [ ] Provider configuration and secret status.
- [ ] User, usage, cost and error dashboards.
- [ ] Privacy, export, retention and deletion controls.
- [ ] Security, accessibility, mobile and load acceptance tests.
- [ ] Release preparation; no production promotion without approval.

## Security notes
- Chat remains disabled unless SPARK_AI_CHAT_ENABLED=true.
- Firebase ID tokens are verified for signature, issuer, audience, expiry and subject.
- Free-model-only policy: no paid API calls or silent paid fallback.
- Files are private; downloads use short-lived signed URLs after owner verification.
- OCR is performed locally in the browser; recognized text is sent only to the authenticated Spark AI Knowledge Base service for indexing.
- Agent tools are disabled by default; any consequential connector or external action must be explicitly scoped and approved.
- No arbitrary generated code execution is permitted in the application runtime.
