# Spark AI implementation roadmap

## Governance and deployment rules

- Repository: `Phinehas-Hashi/Spark-AI`
- Active branch: `design/spark-ai-workspace`
- Keep this branch open.
- Do not merge to `main` or deploy production without explicit approval.
- Portal 1 preview was deployed once after implementation, CI and security review. User completed manual acceptance and confirmed all tests passed on 17 December 2026.
- The accepted preview deployment is available; no additional preview deployments are required for Portal 1 closeout.
- Spark AI preview Supabase project only: `xwvkyawaxsogvszfhioc`.
- Never modify Spark Stack Academy Supabase project `jiqejvhvebuadxojpxpg`.
- No paid models, paid fallbacks, external execution or provider activation while readiness gates are closed.
- User has no budget for paid infrastructure; maintain the zero-budget approach and do not configure a paid spend budget.

## Product architecture

Three independent portals share a secure backend:
1. User Portal — public product experience. **Accepted by the user on 17 December 2026.**
2. Administrator Portal — private operational management. **Accepted by the user on 18 December 2026 after manual testing.**
3. Founder Portal — private executive governance. **Current implementation priority.**

Each portal must have independent navigation, layout and server-enforced permissions. No portal may trust browser-supplied roles.

## Portal 1 — User Portal

**Status: ACCEPTED by user on 17 December 2026. Manual acceptance passed on the single preview deployment.**

### User experience and navigation

- [x] Dedicated user-facing navigation.
- [x] Authenticated workspace and owner-scoped conversations.
- [x] Conversation history: search, rename, archive, restore, export and permanent deletion.
- [x] Private Saved Items library with response bookmarking, search, copy, rename and delete.
- [x] Usage dashboard and per-model usage summary.
- [x] User profile and AI preference settings.
- [x] Model Hub with live zero-price checks and server-side database allowlisting.
- [x] Five-model catalogue restored in code and Spark AI preview database policy.
- [x] Owner-private Saved Items and user-memory tables applied to Spark AI preview.
- [x] Founder and Administrator role rejection enforced in User Portal data and Knowledge Base services.
- [x] Capability filters and manual model selection; automatic routing remains disabled.
- [x] Workspace right-side model, usage, quick-access and privacy panel.
- [ ] Compare every User Portal screen against the approved mockups at desktop and mobile widths.
- [ ] Verify every visible button, tab, link, empty state, loading state and error state.

### AI Studio

- [x] Code Studio with editor, copy/download and sandboxed HTML preview (scripts disabled).
- [x] Document Lab with bounded local extraction and explicit analysis actions.
- [x] Data & Analyse with local CSV parsing, missing-value summary and bounded prompt sample.
- [x] Image Studio prompt design; image generation clearly unavailable.
- [x] App Builder implementation briefs; no fake file generation or deployment.
- [x] Private reusable workflow drafts and version history.
- [ ] Verify all tool actions and mobile layouts.
- [ ] Verify prompt-size and file-size limits.

### Knowledge Base

- [x] Private document storage and owner-scoped search/retrieval.
- [x] Keyword search without local model download.
- [x] Source-grounded Knowledge Base chat panel.
- [x] OCR is opt-in for scanned PDFs.
- [x] Local semantic search and indexing are opt-in to prevent unexpected downloads.
- [x] Document download, deletion and retention controls.
- [x] Daily retention schedule exists in preview database.
- [ ] Verify upload, search, OCR, semantic index, source-grounded chat, signed download, deletion and retention end to end.
- [ ] Verify one user's documents are inaccessible to another user.

### AI Agents

- [x] Six specialist starters: Study Coach, Code Assistant, Research Agent, Content Creator, Project Builder and Business Advisor.
- [x] Private agent draft builder.
- [x] Agent drafts and workflow versioning.
- [x] Agent execution and external actions remain disabled.
- [ ] Verify save, edit, version and owner-isolation behavior.
- [ ] Verify Saved Items owner isolation, limit enforcement and source-conversation handling.

### Personal memory and settings

- [x] Settings tabs: Profile, AI Preferences, Memory, Notifications, Models & Access, Usage & Limits, Privacy & Data.
- [x] User-controlled memory schema and owner-scoped CRUD actions.
- [x] Memory off by default; add/edit/delete/clear and enable/disable controls.
- [x] Saved memory included only when enabled and treated as untrusted context.
- [x] Memory and Knowledge Base context lengths included in server-side input quota estimates.
- [ ] Verify memory settings and items persist after refresh.
- [ ] Verify memory cannot cross user accounts and embedded instructions are not followed.
- [ ] Verify profile, workspace name, default model and personalization save and reload, including all supported preference values.
- [ ] Verify notification preferences save and reload.

### Security and quotas

- [x] Server-side role and entitlement resolution.
- [x] Approved daily/monthly quotas by role.
- [x] Global daily/monthly request and token caps.
- [x] Per-request input/output token reservation and completion caps.
- [x] Model policy checked in discovery, preparation, assistant-save and settings paths.
- [x] Chat disabled in environment and database controls.
- [x] No provider request while chat gate is closed.
- [ ] Re-audit all API routes, Edge Function actions, private-schema grants and RLS.
- [ ] Verify no client-controlled role, model, quota or owner ID can bypass policy.
- [ ] Verify no paid fallback, external execution or provider activation can occur.

### Build and acceptance

- [x] GitHub Actions passed on the earlier User Portal baseline before the latest mockup-alignment and memory changes.
- [ ] Latest-commit GitHub Actions typecheck passes.
- [ ] Latest-commit GitHub Actions lint passes.
- [ ] Latest-commit production build passes.
- [ ] Review complete diff for security and visual parity.
- [ ] Complete the implementation and static review checklist in `docs/USER_PORTAL_ACCEPTANCE.md`.
- [ ] After implementation, CI and security review pass: apply preview-only migrations, deploy preview Edge Functions and create one Vercel preview deployment.
- [ ] Complete the manual acceptance checklist on the preview and obtain user acceptance before starting Portal 2.

## Portal 2 — Administrator Portal

**Status: ACCEPTED by the user on 18 December 2026.** The user reports that all Administrator Portal modules and workflows were manually tested and are working. The existing preview was used for acceptance. Do not reopen Portal 2 unless a regression is reported.

### Implemented
- [x] Dedicated responsive Administrator Portal.
- [x] Overview with active-member, pending-invitation, usage, and suspended-member signals.
- [x] Searchable workspace member directory.
- [x] In-app invitations restricted to the standard `member` role.
- [x] Administrator can revoke only their own pending invitations.
- [x] Aggregate and per-member request/token usage monitoring; no prompt or conversation contents.
- [x] Read-only Service Status panel.
- [x] Service Status AI gate now reflects environment enablement, workspace override, and emergency lockdown.
- [x] Read-only subscription entitlement support for active standard members; no payment or plan mutation.
- [x] Support ticket foundation: private RLS-protected schema, user submission/replies, administrator queue, public responses, and status workflow. Code is committed; Edge Functions are not yet deployed.
- [x] User Portal Support Center navigation and ticket interface added; requires targeted manual retest because it was added after Portal 1 acceptance.
- [x] Explicit permission-boundary page.
- [x] Server-side active-role checks and recent authentication for privileged operations.
- [x] Acceptance plan and security checklist: `docs/ADMIN_PORTAL_ACCEPTANCE.md`.

### Account Verification — workflow code committed; not live
- [x] Private schema for identity, professional, and institutional verification requests, evidence metadata, and status events.
- [x] User Portal verification centre with submission, request history/detail, withdrawal, evidence upload, and additional-information response.
- [x] Authenticated User API and owner-scoped Edge Function actions.
- [x] Private signed upload tokens with server-generated paths, request ownership/category checks, size/MIME checks, and post-upload magic-signature verification.
- [x] Administrator verification queue, filters, request details, evidence viewer via 60-second signed links, and review decisions.
- [x] Recent-auth checks for privileged review and evidence-view operations; metadata-only audit events.
- [x] Add 90-day evidence retention after final decision/withdrawal and orphaned signed-upload cleanup after 24 hours to the existing daily retention worker (01:30 UTC).
- [x] Enforce request/upload rate limits: 3 verification requests per 24 hours, 5 signed upload links per hour, 8 files per request.\n- [x] Quarantine all evidence by default; only short-lived attachment downloads are available to Administrators. A recent-auth manual antivirus-scan attestation is required before evidence can be cleared, and approvals are blocked until all files are cleared.
- [x] Manual scan clearance and metadata-only audit write are transactional; rollback-only SQL test passed.
- [x] Verification review status, event and audit writes are transactional; approval requires sufficient evidence and all files cleared. Rollback-only SQL review/approval/quarantine tests passed.
- [ ] Automated malware scanning is not connected. Obtain explicit user risk acceptance of the manual process or add an automated scanner before production.
- [ ] Add end-to-end ownership, upload validation, role denial, retention-worker, and status-transition tests.
- [ ] Deploy the updated Edge Functions only after CI and security review.
- [ ] Complete manual acceptance on a single preview after all Portal 2 modules are finished.
- [ ] Do not treat this feature as live or production-ready until all remaining gates pass.
### Moderation — workflow code committed; not live
- [x] Private report/event schema, owner-scoped User Portal submission and history, and Administrator moderation queue.
- [x] Reports include only fields and optional excerpts explicitly submitted by the user; no private conversation retrieval.
- [x] Administrator can triage, add internal notes, resolve/dismiss, or escalate to Founder; no account sanctions or platform enforcement.
- [x] Recent authentication is required for privileged moderation actions.
- [x] Moderation status, event and metadata-only audit changes execute transactionally; closed reports cannot be reopened.
- [x] Removed the unsupported “needs information” moderation action because no user-facing follow-up messaging exists.
- [ ] Add ownership-isolation, role-denial, guessed-ID, internal-note privacy, and status-transition tests.
- [x] Make the five-per-24-hour report limit concurrency-safe using a transaction-scoped per-reporter advisory lock and atomic report/event creation.
- [x] Retain reports for 180 days after submission or 90 days after resolution/dismissal, whichever comes first; scheduled retention worker deletes expired reports and cascades event history.
- [x] Rollback-only SQL tests passed for atomic report/event creation and rate limit, plus status/event/audit transition and closed-report rejection.
- [ ] Deploy Edge Functions only after CI and security review; complete manual acceptance on one preview.

Detailed security and manual acceptance matrix: `docs/PORTAL_2_SECURITY_TEST_MATRIX.md`.

### Shared Knowledge Library — implementation committed; not live
- [x] Separate private schema table for shared resources; RLS enabled, direct anon/authenticated privileges revoked, service-role access only.
- [x] Administrator resource list/detail, create/edit, category and tag management, draft/publish/unpublish/archive lifecycle.
- [x] Editing a published resource automatically returns it to draft so unreviewed edits are not immediately exposed.
- [x] Recent-auth required for create/edit/publish/unpublish/archive actions; server-side active Administrator role checks.
- [x] Resource mutations and metadata-only audit writes are transactional; editing a published resource returns it to draft.
- [x] Rollback-only SQL test passed for create, publish, edit-to-draft and three audit entries; no test rows retained.
- [x] Member API exposes only published resources to active Standard/Premium workspace members.
- [x] Shared Library is a separate User Portal navigation destination and does not read personal Knowledge Base documents, chunks, embeddings, or storage.
- [ ] Add automated tests for admin role denial, member role/status denial, guessed IDs, draft/archive invisibility, and published visibility.
- [ ] Deno check, Next.js type-check, lint and production build must pass on final branch commit.
- [ ] Deploy the updated data/admin/retention Edge Functions only after CI and static security review; complete manual acceptance on one preview.

### Support Tickets — workflow code committed; not live
- [x] Private RLS-protected ticket/message schema and owner-scoped user submission, history, and replies.
- [x] Administrator queue, filtering, ticket detail, public replies, and status updates.
- [x] Message bodies are excluded from audit metadata; no private chat, memory, or Knowledge Base access.
- [x] Ticket creation, member/admin replies, internal notes, status changes and metadata-only audit writes are transactional; rollback-only SQL tests passed for reply/status/closed-ticket rules.
- [ ] Complete end-to-end ownership, internal-message privacy, role-denial, and status-transition tests.
- [ ] Deploy Edge Functions only after CI and security review; complete targeted User Portal Support Center retest.

### Remaining Portal 2 work
- [ ] Complete automated and manual security tests for Verification, Moderation, Support Tickets, and Shared Knowledge.
- [ ] Resolve CI job failure visibility and obtain clean latest-commit CI.
- [ ] Final Administrator Portal acceptance and static security review.
- [ ] Deno checks for all changed Edge Functions, Next.js type-check, lint, and production build on the final Portal 2 commit.

### Administrator authority
Administrators may view workspace operational information, invite standard members, revoke their own pending invitations, and inspect read-only usage and entitlement status. They cannot change roles, suspend/reactivate members, alter quotas, manage provider credentials, change model policy, access Founder audit records, use emergency controls, or transfer ownership.

Administrator quotas remain 100 daily and 2,000 monthly. The chat gate remains disabled until separately approved.

## Portal 3 — Founder Portal

**Status: ACTIVE.** Portal 2 was accepted by the user on 18 December 2026. Repository inspection found an existing `components/founder-center.tsx` implementation with nine sections and Founder-specific service actions. The component was not previously connected to the private-access identity gate. Commit `d5ff79a` now renders FounderCenter only after the signed-in account has been confirmed as Founder; Administrator accounts continue to render AdminPortal. This is the first integration step, not full Portal 3 acceptance.

Planned sections:
- Executive Overview
- Platform Governance
- Model Control Centre
- Provider Management
- User & Admin Management
- Subscription Management
- Quota & Usage Control
- AI Studio
- Knowledge Centre
- Agents & Automation
- Security Centre
- Audit & Compliance
- Financial & Cost Control
- System Configuration
- Release & Deployment

Founder personal request quota is unlimited, while global token and emergency protections remain in force.

### Existing implementation to audit
- [x] Connect the verified Founder identity gate to the existing Founder Control Centre (commit `d5ff79a`).
- [ ] Audit all nine existing sections and every action against the current Edge Function authorization rules.
- [ ] Review Founder-only ownership, role governance, model policy, provider controls, platform controls, release gates and audit-log actions.
- [ ] Expand the existing navigation and experience to the complete approved executive scope without duplicating existing controls.
- [ ] Implement and test any missing backend operations before exposing their controls.
- [ ] Verify every dashboard metric is sourced from real data; never use fabricated financial/cost figures.
- [ ] Complete role isolation, recent-authentication, audit, mobile and regression acceptance tests.
- [ ] Run typecheck, lint, production build and Edge Function checks on the final Portal 3 commit.
- [ ] Update documentation and obtain explicit manual acceptance before creating a Portal 3 preview.


## Model catalogue and provider policy

Approved model IDs:
- `nvidia/nemotron-3.5-lightning-free`
- `recursive/flint-v1.1`
- `reflection/beam-contributor`
- `stealth/glyph-cluster`
- `subquadratic/subq-savant-1.4`

The catalogue must be checked against live provider availability and zero input/output price before use. Zero price does not guarantee privacy. Current providers do not advertise both zero-data-retention and no-training protection. No sensitive data in preview.

## Current release gate

- Portal 1 User Portal is accepted by the user; its manual tests passed on the single preview deployment.
- Portal 2 Administrator Portal is accepted by the user on 18 December 2026.
- Portal 3 Founder Portal is active; integration has begun but implementation and acceptance remain incomplete.
- PR #1 remains open and draft; do not merge without explicit approval.
- Do not create a Portal 2 preview deployment until implementation, CI, static review, and acceptance preparation are complete.
- Chat remains disabled. Paid models, paid fallbacks, external execution, and provider activation remain blocked.
- No production deployment.
- Use only the Spark AI preview Supabase project. Do not modify the Spark Stack Academy database.
