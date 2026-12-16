# Spark AI implementation roadmap

## Architecture
- Identity: existing Firebase Authentication project `spark-stack-academy-ssa`.
- Core chat data: existing Spark AI data service remains on the previously configured Supabase project until a separately approved migration.
- Knowledge Base preview data: dedicated Supabase Free organization `Spark AI`, project `xwvkyawaxsogvszfhioc` (`spark-ai-preview`, ap-south-1). This project is isolated from the Academy production Supabase project.
- Knowledge Base storage: private `spark-ai-knowledge` bucket, 20 MB per-file limit, with PDF, DOCX, TXT, Markdown and CSV allowlist.
- Knowledge Base authorization: Next.js API verifies the Firebase ID token; the dedicated `spark-ai-knowledge` Edge Function independently verifies the Firebase JWT signature, issuer, audience, expiry and subject.
- Data access: the Edge Function uses the Supabase server-side secret only inside the Edge Function runtime. Every document, chunk, download, deletion and search operation is scoped to the verified Firebase UID.
- Database: private `spark_ai` schema; RLS enabled on Knowledge Base tables; direct `anon` and `authenticated` grants revoked.
- Search: indexed English full-text retrieval with document title, filename, passage index and PDF page number references.
- OCR: PDF.js detects pages with little or no selectable text; Tesseract.js performs English OCR locally in the browser. Only recognized page text is sent to the authenticated Edge Function for indexing; the original PDF remains in private Storage. OCR is capped at 20 scanned pages, 12,000 characters per page and 160,000 characters total.
- Semantic embeddings and vector retrieval are not yet enabled.
- Existing Academy production project `jiqejvhvebuadxojpxpg`, its Edge Functions and data remain untouched.
- No merge to main or production deployment without explicit approval.

## Milestone 1 — Identity and persistent streaming chat
- [x] Add AI SDK streaming endpoint and server-side model configuration.
- [x] Add Firebase email/password and Google sign-in UI.
- [x] Verify Firebase ID tokens server-side.
- [x] Create dedicated `spark_ai` schema for core chat data.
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
- [x] Create isolated preview Supabase project and private Storage bucket.
- [x] Create owner-scoped document and chunk tables with RLS and restricted grants.
- [x] Add indexed full-text retrieval with source metadata.
- [x] Deploy Firebase-authenticated Knowledge Base Edge Function.
- [x] Add authenticated Next.js API routes for upload, listing, search, download, deletion and retention settings.
- [x] Add Knowledge Base workspace interface.
- [x] Add browser-side English OCR for scanned PDF pages with bounded page and text limits.
- [x] Preserve original PDF files and index OCR output with PDF page references.
- [ ] Configure preview-only Vercel environment variables for the isolated Knowledge Base project.
- [ ] Validate CI and preview build.
- [ ] Test OCR with scanned PDFs on desktop and mobile; verify searchable page references.
- [ ] Test TXT, Markdown, CSV, DOCX and selectable-text PDF extraction, ownership isolation, download, deletion and retention.
- [ ] Add scheduled enforcement for retention expiry.
- [ ] Add semantic embeddings and hybrid full-text/vector retrieval.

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
- Supabase service-role credentials remain inside Supabase Edge Function runtimes.
- The Knowledge Base preview Supabase project is separate from the Academy production database.
- Files are private; downloads use short-lived signed URLs after owner verification.
- OCR is performed locally in the browser; recognized text is sent only to the authenticated Spark AI Knowledge Base service for indexing.
- No merge to main or production deployment without explicit approval.
