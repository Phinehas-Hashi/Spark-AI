# Spark AI — Founder Portal implementation and acceptance

**Status:** FOUNDER PORTAL ACCEPTED BY THE USER on 19 December 2026. The Founder dashboard loads correctly after the model-policy endpoint correction. Follow-on launch gates remain: role-scoped member directory regression, responsive-device QA, five-model chat smoke tests and a consolidated preview deployment. Production and merge remain separately gated.

## Product objective

A dedicated executive command centre for the verified Founder. It is separate from the User and Administrator portals, uses server-enforced Founder authorization, and provides accurate operational visibility and explicit governance controls. The approved visual direction is charcoal-black with refined gold and violet accents.

## Access and isolation

- Entry remains behind the existing private-access gate and supported Firebase reauthentication.
- Only an active `founder` workspace membership may load Founder data or invoke Founder operations.
- Active Administrators retain the Administrator Portal and must receive 403 from Founder-only actions.
- Standard/Premium members, suspended accounts and unauthenticated requests must be denied.
- Never trust browser-supplied role, UID, workspace key or entitlement.
- Privileged mutations require recent authentication and must write metadata-only audit events.
- Founder session sign-out and Firebase token-revocation limitations must be documented accurately; client sign-out alone does not revoke a copied ID token.
- Founder authority must not be granted by any Administrator action.

## Executive navigation target

1. Executive Overview
2. Platform Governance
3. Model Control Centre
4. Provider Management
5. User & Administrator Management
6. Subscription Management
7. Quota & Usage Control
8. AI Studio Governance
9. Knowledge Centre Governance
10. Agents & Automation Governance
11. Security Centre
12. Audit & Compliance
13. Financial & Cost Control
14. System Configuration
15. Release & Deployment

The repository contains `components/founder-center.tsx`, originally a nine-section Founder workspace. The identity gate now routes a verified Founder to it. The navigation has been expanded to 15 executive modules; several are intentionally read-only governance panels and are not full management systems. Existing backend actions remain the source of authority. The module list must not be treated as proof of complete functionality.

## Functional requirements

### Executive Overview
- Real workspace membership, administrator, invitation, model and usage metrics.
- Today, month and rolling 30-day request/token summaries where the service provides them.
- Clear data freshness, unavailable and error states.
- No invented revenue, cost, uptime, model-performance or user-growth figures.

### Governance and ownership
- Founder ownership and controlled two-party ownership transfer only where the existing backend enforces both parties, recent authentication, expiry and audit.
- Never expose a bypass that allows an Administrator or a nominated member to self-promote.
- Display immutable ownership/recovery limitations clearly.

### Models and providers
- Show the approved five-model catalogue and live zero-price verification status.
- Model activation and policy changes must be server-enforced and audited.
- Provider credentials must never be returned to the browser or written to logs/audit metadata.
- No paid model, paid fallback or provider activation without separate explicit user approval.
- Provider connection status must distinguish configured, verified, disabled and unavailable states.

### Members, invitations and subscriptions
- Founder-only member role/status governance, including the immutable Founder account.
- Invitations may assign only supported roles; no duplicate or self-escalation paths.
- Subscription views must use authoritative entitlement records; no fabricated payment/revenue data.
- Any subscription mutation must be separately specified, authorized, audited and tested before a control is shown.

### Quotas and platform controls
- Founder personal request quota remains unlimited, subject to global safety and emergency controls.
- Global and per-role limits are read from the authoritative service.
- Emergency lockdown remains independently enforced. After the user's explicit Portal 3 acceptance and AI activation approval, chat is enabled only in the isolated Spark AI preview workspace and preview branch environment. Paid models/fallbacks and external execution remain disabled.
- A UI toggle is not evidence of successful activation; show server-confirmed state and audit result.

### AI Studio, Knowledge and Agents
- Govern existing workflows and resources; do not imply execution or deployment where it remains disabled.
- No arbitrary code execution, external agent actions, or provider calls while activation gates are closed.
- Shared Knowledge remains distinct from personal Knowledge Base documents.

### Security, audit and release
- Security posture is evidence-based and must identify known limitations.
- Audit records are metadata-only, paginated, and read-only to the Founder UI.
- Release gates show CI, preview, migration and Edge Function states from authoritative sources.
- Production deployment, branch merge, chat activation, paid services and provider activation remain separate approval gates.

### Financial and cost visibility
- Display only verifiable billing or usage evidence available through connected systems.
- If Vercel/provider billing data is unavailable, say so; do not estimate or fabricate currency values.
- No paid budget or subscription is to be created.

## Implemented Founder foundation (18 December 2026)

- Founder identity is routed to `FounderCenter` only after the private-access gate confirms the `founder` role; Administrators continue to receive `AdminPortal`.
- Navigation has 15 executive modules, vertical scrollable navigation, bottom-anchored sign-out and responsive layout rules.
- Existing Founder API actions require active Founder membership for privileged operations; sensitive actions are included in the 30-minute `auth_time` freshness check.
- Platform-control changes use `set_workspace_platform_controls`, which validates the active Founder and records the audit event in the same database transaction.
- Ownership transfer uses the two-party `request_ownership_transfer` and `respond_ownership_transfer` RPCs with expiry and transactional audit/history.
- New migration `20261218120000_spark_ai_atomic_founder_member_governance.sql` adds `manage_workspace_member` so member role/status/removal changes and their metadata-only audit events are atomic. The Edge Function now calls this RPC. The migration was applied to the isolated Spark AI preview database on 18 December 2026. The `spark-ai-admin` Edge Function is ACTIVE at version 13 and calls the RPC. RPC grants were verified: `service_role` can execute; `anon` and `authenticated` cannot.
- Founder audit retrieval is paginated at 100 records per page; the UI provides previous/next navigation. Security Centre explicitly discloses known Firebase revocation and manual evidence-scanning limitations.
- Founder UI does not expose an unreviewed chat-enable toggle. Following explicit user approval after Portal 3 acceptance, the backend platform-control RPC recorded `chat_enabled_override=true` with an audit event for the isolated Spark AI preview workspace; `SPARK_AI_CHAT_ENABLED=true` is scoped to the `design/spark-ai-workspace` Preview environment only. Production remains untouched.
- Executive Overview wording now distinguishes the implemented two-party ownership-transfer workflow from the still-locked recovery credential rotation.
- Provider, subscription, AI Studio, Knowledge, Agent, Financial and System Configuration modules currently disclose verified metadata or intentional restrictions; they do not claim to offer unimplemented mutations.
- CI run 50264843438 for commit `e812cae77fb9a25461da488950c250c0562e8435` completed successfully: dependency install, typecheck, lint, production build, and four configured Deno checks all passed. The later mobile-accessibility and expanded SQL regression-test commits still require their own CI run.
- The rollback-only member-governance SQL regression test was expanded to assert that Administrator and standard-member actors are denied, Founder authority is protected, and successful member mutations create exactly four audit events before removal. It was executed against the Spark AI preview database on 19 December 2026 and completed without SQL error; the transaction rolled back.
- The current Vercel preview deployment `dpl_94qjk63Taxcf4KY7Q4EAoHToPBba` is READY at `https://spark-qq6i38qf7-spark-stack-international-tech-firm.vercel.app`. The user confirmed the Founder authorization error is gone. No warning/error/fatal runtime logs were returned for the sampled 30-minute window.
- Founder mobile navigation now includes a dismissible backdrop, Escape-key close, body-scroll lock, explicit expanded state, visible keyboard focus and reduced-motion handling. These latest source changes are not yet in the existing preview; they need CI and a separately approved preview deployment before device QA.

Before adding or exposing any action, inspect its exact handler in `supabase/functions/spark-ai-admin/index.ts` and related SQL/RPC. Confirm:
- Founder-only role guard and active membership check.
- Recent-authentication requirement for sensitive actions.
- Input validation, target ownership and allowed state transitions.
- Transactional mutation plus metadata-only audit where required.
- No secret, prompt, conversation, personal-memory or private Knowledge Base leakage.
- Correct behavior for Administrator, member, suspended and unauthenticated callers.

## Acceptance checklist

### Identity and role isolation
- [ ] Verified active Founder enters Founder Portal after reauthentication.
- [ ] Administrator enters only Administrator Portal.
- [ ] Standard and Premium users cannot enter Founder Portal.
- [ ] Suspended Founder cannot load Founder data or invoke actions.
- [ ] Unauthenticated requests receive 401; non-Founder requests receive 403.
- [ ] Forged UID, role, workspace key and entitlement are ignored/rejected.
- [ ] Stale authentication is rejected for privileged mutations.
- [ ] Sign-out/replayed-token behavior is documented and tested against the known Firebase revocation limitation.

### Navigation and responsive UX
- [x] All 15 target sections are implemented or explicitly documented as intentionally unavailable.
- [x] Vertical, independently scrollable navigation with logout fixed at the bottom (confirmed in the Founder preview).
- [ ] Mobile navigation works without horizontal page scrolling.
- [ ] Desktop, tablet and Android layouts are reviewed.
- [ ] Every visible control has a real action; no demo or placeholder screens.
- [ ] Loading, empty, error, success and disabled states are consistent.
- [x] Keyboard focus styling, accessible navigation labels/state, and reduced-motion handling are implemented in the current branch; visual device review remains pending.

### Governance and data integrity
- [ ] Founder ownership cannot be changed by Administrator or member.
- [ ] Ownership transfer requires current Founder initiation and nominee acceptance.
- [x] Member role/status changes are server-authorized and audited through the Founder-only RPC; rollback regression test covers denied Administrator/member actors and Founder protection.
- [x] Member role/status/removal mutation and its audit event are one transaction through `manage_workspace_member`.
- [ ] Founder cannot remove or demote their own sole owner identity through an unsafe path.
- [ ] Invitation role assignment is constrained and acceptance is verified.
- [ ] All dashboard metrics match authoritative backend data.

### Models, providers and platform
- [x] Five model catalogue entries are present in the workspace free-only policy; live Gateway checks on 19 December 2026 reported zero input/output price for all five.
- [x] Paid models and fallbacks remain blocked.
- [ ] Provider secrets never reach client payloads, logs or audit metadata.
- [ ] Model/provider changes require recent auth and audit.
- [x] Chat activation was explicitly approved by the user after Portal 3 acceptance; activation is scoped to Spark AI preview only and remains subject to a new preview deployment before the current Vercel build can execute it.
- [ ] Emergency lockdown and global quotas are enforced server-side.
- [ ] No external execution or provider request occurs while gates are closed.

### Audit, financial and release
- [ ] Audit log is paginated, read-only and metadata-only.
- [ ] Security panel identifies known limitations accurately.
- [ ] Release status matches actual CI/deployment/migration evidence.
- [ ] Financial panel never displays fabricated revenue or costs.
- [ ] No paid service or spend is activated.

### Regression and release gates
- [x] Administrator Portal remains unchanged and was previously accepted.
- [x] Member-directory API query is role-scoped: Founder receives all workspace roles; Admin query filters at the database query to `role='member'`, excluding Founder and other Admin records. Standard-member access to the admin endpoint remains denied.
- [ ] User Portal routes and role isolation remain intact.
- [ ] GitHub Actions typecheck, lint and production build pass on the final commit (latest source commits are awaiting CI).
- [ ] Deno checks pass for every changed Edge Function.
- [ ] Static security review covers all changed APIs, Edge Functions, SQL and RLS.
- [ ] Manual acceptance is completed on the approved preview.
- [x] User explicitly accepted Portal 3 on 19 December 2026. This approval does not authorize PR merge or production deployment.

## Deployment and activation restrictions

- Keep work on `design/spark-ai-workspace` unless the user explicitly approves a branch change.
- Use only Spark AI preview Supabase project `xwvkyawaxsogvszfhioc`; never modify Spark Stack Academy project `jiqejvhvebuadxojpxpg`.
- Do not merge PR #1 or deploy production without separate explicit approval. Chat activation is approved for the isolated preview only; paid models/fallbacks, provider activation and external execution remain disabled.
- Do not create another Vercel preview until implementation, CI and security review are complete and the user explicitly approves the additional deployment. The existing preview predates the latest mobile-accessibility changes.
