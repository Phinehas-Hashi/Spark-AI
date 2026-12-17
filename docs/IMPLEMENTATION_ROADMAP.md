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
1. User Portal — public product experience. **Current priority.**
2. Administrator Portal — private operational management. Deferred until Portal 1 is accepted.
3. Founder Portal — private executive governance. Deferred until Portal 2 is accepted.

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

**Status: deferred. Do not begin until Portal 1 is accepted.**

Planned sections:
- Admin Overview
- User Management
- Account Verification
- Subscription Support
- Usage Monitoring
- AI Service Status
- Moderation
- Support Centre
- Knowledge Management (permitted shared resources only)
- Audit Activity
- Admin Settings

Administrator quotas: 100 requests daily and 2,000 monthly. Administrators cannot change their own permissions, quotas, provider credentials, Founder controls, global safety limits or model policy.

## Portal 3 — Founder Portal

**Status: deferred. Do not begin until Portal 2 is accepted.**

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

## Model catalogue and provider policy

Approved model IDs:
- `nvidia/nemotron-3.5-lightning-free`
- `recursive/flint-v1.1`
- `reflection/beam-contributor`
- `stealth/glyph-cluster`
- `subquadratic/subq-savant-1.4`

The catalogue must be checked against live provider availability and zero input/output price before use. Zero price does not guarantee privacy. Current providers do not advertise both zero-data-retention and no-training protection. No sensitive data in preview.

## Current release gate

- Portal 1 User Portal accepted by the user after all manual tests passed.
- Development branch remains open for review; no merge to `main` has occurred.
- Chat remains disabled.
- Paid models and paid fallbacks remain disabled.
- External execution remains disabled.
- No production deployment or provider activation.
- No further preview deployment required for Portal 1.
- Portal 2 and Portal 3 remain deferred until separately authorized.
- No Academy database or deployment changes.
