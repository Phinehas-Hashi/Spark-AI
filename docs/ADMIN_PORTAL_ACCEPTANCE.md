# Spark AI — Administrator Portal Acceptance Plan

## Current implementation status

The Administrator Portal is implemented on `design/spark-ai-workspace`. This document is a test plan, not a claim that every test has passed. See also [`PORTAL_2_SECURITY_TEST_MATRIX.md`](./PORTAL_2_SECURITY_TEST_MATRIX.md) for the detailed role, ownership, privacy, retention, and release test matrix.

### Implemented modules
- Overview: active members, pending invitations created by the signed-in administrator, 30-day aggregate request count, and suspended-member count.
- Members: searchable workspace directory with role and status.
- Invitations: create in-app invitations for standard members; revoke only pending invitations created by the signed-in administrator.
- Usage: aggregate and per-member request/input-token/output-token counts. Prompt and conversation contents are not returned.
- Subscription Support: read-only account entitlement view for active standard members. Shows the stored plan and AI entitlement; does not expose payment credentials or permit plan changes.
- Support Tickets: member-submitted tickets, status filtering, ticket details, public replies, and status updates. Internal notes are not exposed in the UI.
- Moderation: member-submitted reports, owner-only report history, administrator queue, review status workflow, internal notes, Founder escalation, atomic five-per-24-hour limit, and scheduled retention. Administrators cannot inspect private conversations or apply account/platform sanctions.
- Shared Knowledge: administrator-authored resources with categories, tags, draft/published/archived lifecycle, edit-safe unpublishing, and a separate read-only published library for active Standard/Premium members. It is distinct from personal Knowledge Base documents.
- Service Status: read-only database, identity, AI gate, and email-delivery signals.
- Permissions: explicit display of Administrator authority boundaries.

## Account Verification

### Workflow implementation in code — not live yet
- [x] Private schema for identity, professional, and institutional verification requests, evidence metadata, and status events.
- [x] User Portal submission, request listing/detail, withdrawal, and additional-information response UI/API.
- [x] Private signed-upload flow; server generates object paths and checks request ownership/category before issuing upload tokens.
- [x] Uploaded file content is downloaded server-side and checked against PDF/JPEG/PNG magic signatures, extension, and 15 MB limit before evidence metadata is registered.
- [x] Administrator queue, status filtering, request detail, evidence metadata, and short-lived signed evidence viewing links.
- [x] Administrator review actions require recent authentication and support in-review, request-information, approve, and reject transitions.
- [x] User-visible reviewer feedback and metadata-only verification event/audit records.
- [x] User and administrator APIs enforce Firebase identity, owner scoping, and active Administrator membership server-side.
- [x] Evidence retention is scheduled for deletion 90 days after approval, rejection, or withdrawal; the existing daily retention worker removes evidence objects and metadata and records outcomes.
- [x] Unconfirmed signed uploads are removed after 24 hours by the same daily worker; upload intent records are private and service-role-only.
- [ ] Implement malware scanning or document an explicit risk acceptance and upload quarantine policy before production use.
- [x] Rate limits: up to three requests per user per 24 hours, five signed upload links per user per hour, and eight evidence files per request.
- [ ] Add signed-download flow for applicants to retrieve their own submitted files, if required by final UX.
- [ ] End-to-end tests for cross-user denial, category mismatch, forged MIME, oversized files, expired signed uploads, admin role denial, and status transitions.
- [ ] Deploy updated Edge Functions only after CI and static security review; no preview deployment yet.

The code is committed but not deployed. Do not present verification or moderation as live until required security tests, policy reviews, Edge Function deployment, and manual acceptance are complete.

## Moderation

### Workflow implementation in code — not live yet
- [x] Private report and event tables with RLS enabled and direct `anon` / `authenticated`  access revoked.
- [x] User Portal report form accepts a user-selected category, source type, optional excerpt, and explanation; it does not automatically read or attach private conversations.
- [x] User report history and detail are scoped to the authenticated reporter UID; internal reviewer notes and event details are never returned to reporters.
- [x] Administrator queue and detail expose only submitted report fields and user-provided excerpts, not conversation retrieval APIs.
- [x] Administrator review actions require recent authentication and support in-review, Founder escalation, resolution, and dismissal.
- [x] Internal notes and status transitions are recorded in report events; status, event and metadata-only audit writes are transactional.
- [x] Rate limit: up to five reports per member per 24 hours; report description and excerpt sizes are bounded.
- [x] Administrator moderation actions do not include suspension, role changes, quota changes, model controls, or platform enforcement. Those remain Founder-controlled.
- [ ] Add end-to-end tests for ownership isolation, admin-role denial, forged report IDs, concurrent HTTP rate-limit attempts, and status transitions. Rollback-only SQL tests for atomic report creation/limits and atomic status/event/audit transitions have passed.
- [x] User-facing disclosure explains submitted-data scope, the lack of automatic private-conversation access, and the lack of email notifications.
- [x] Retention: reports expire 180 days after submission or 90 days after resolution/dismissal, whichever comes first. The daily retention worker deletes expired reports and cascades their event history.
- [x] The five-per-24-hour limit is concurrency-safe: a transaction-scoped per-reporter advisory lock protects count-and-insert, and report plus submission event are created atomically.
- [ ] Deploy Edge Functions only after clean CI and security review; no preview deployment yet.

## Acceptance checklist

### Access and identity
- [ ] Unauthenticated visitors cannot open Administrator data or APIs.
- [ ] Standard members and Premium members are denied Administrator API access.
- [ ] Suspended administrators are denied access.
- [ ] Only an active `admin` workspace membership can render this portal.
- [ ] Recent identity authentication is required for privileged operations.
- [ ] Signing out exits the portal and clears the client session. Server-side Firebase ID-token revocation is not currently implemented; replay of a copied token may remain valid until token expiry. Treat immediate revocation as an open production security decision, not a passed acceptance test.

### Members
- [ ] Directory displays only workspace identity fields needed for administration.
- [ ] Search matches email, display name, role, and status.
- [ ] No conversation messages, prompts, memory items, or private Knowledge Base content are returned.
- [ ] Administrator cannot change a member role, suspend/reactivate a member, or remove membership.

### Invitations
- [ ] Administrator can create an invitation only for the `member` role.
- [ ] Invalid email, own email, existing member, and duplicate pending invitation are rejected.
- [ ] UI clearly states that delivery is in-app only; no email is sent.
- [ ] Administrator can revoke only a pending invitation created by their own UID.
- [ ] Administrator cannot revoke another administrator's or Founder's invitation.
- [ ] Revoked or expired invitations cannot be accepted.
- [ ] Invitation creation, acceptance, and revocation produce the expected audit records.

### Usage
- [ ] Usage is restricted to active workspace members and the configured reporting window.
- [ ] Aggregate totals match the underlying `usage_daily` records.
- [ ] Per-member totals match the same source records.
- [ ] No prompts, messages, document contents, or memory contents are included.
- [ ] Empty usage data is rendered as zero without fabricated activity.

### Account Verification acceptance (implementation present; tests pending)
- [ ] Applicant can submit identity verification independently of professional/institutional verification and see their own request history.
- [ ] Applicant can upload only allowed evidence to their own request through a server-authorized flow.
- [ ] Evidence cannot be listed, downloaded, or signed by another user or an unauthorized administrator.
- [ ] Administrator can review only permitted verification fields/evidence and request additional information.
- [ ] Only authorized administrator actions can approve/reject; every transition is recorded.
- [ ] Applicant sees status and reviewer feedback without internal notes.
- [ ] Retention/deletion rules are documented and enforced before production use.
- [x] MIME type, size, filename, and content signature checks are enforced; evidence defaults to private quarantine and is only downloaded as an attachment.
- [x] Administrator must download and manually scan each file with trusted antivirus, then attest with recent authentication before it can be marked cleared; approvals are blocked while any file remains quarantined. Rollback-only SQL clearance/audit test passed.
- [x] Verification status, event and metadata-only audit writes are transactional; approval requires sufficient evidence and all files cleared. Rollback-only SQL review/approval/quarantine tests passed.
- [ ] Automated malware scanning is not connected. Obtain explicit user risk acceptance of the manual scanning process or add automated scanning before production.

### Moderation acceptance (implementation present; tests pending)
- [ ] Member can submit a report with valid category/source and a bounded description.
- [ ] Member can list/retrieve only their own reports.
- [ ] Admin queue shows only user-submitted report fields and the selected excerpt; it cannot retrieve the associated private conversation.
- [ ] Standard/Premium users and suspended admins cannot access moderation admin APIs.
- [ ] Admin can triage, add internal notes, resolve/dismiss, or escalate to Founder; no admin enforcement controls are exposed.
- [ ] Internal notes and events are hidden from the reporting member.
- [x] Five-per-day report limit is atomic under concurrent submissions; input bounds are enforced server-side.
- [x] Reports expire 180 days after submission or 90 days after closure, whichever is earlier; the scheduled worker removes report rows and cascaded event history.

### Shared Knowledge acceptance (implementation present; tests pending)
- [ ] Active Administrator can list all resource states and cannot be replaced by a client-supplied role or UID.
- [ ] Administrator can create a draft with valid title, summary, category, tags and Markdown content.
- [ ] Drafts and archived resources are not returned to member APIs, including guessed UUID requests.
- [ ] Saving an edited published resource automatically returns it to draft and removes it from member visibility until republished.
- [x] Resource mutations and metadata-only audit entries are transactional; editing a published resource returns it to draft. Rollback-only SQL lifecycle/audit test passed.
- [ ] Only an active Administrator with recent authentication can create, edit, publish, unpublish or archive resources.
- [ ] Active Standard/Premium members can list and open published resources only.
- [ ] Inactive members, suspended members, and non-members are denied; admins and Founder cannot use the member endpoint.
- [ ] Shared Library remains separate from personal Knowledge Base documents, chunks, embeddings and storage.
- [ ] Content limits, tag limits, category allowlist, and 100-resource listing cap are enforced.

### Support Tickets
- [ ] Standard/Premium user can submit a ticket with validated subject, category, and message.
- [ ] User can list only their own tickets and retrieve only their own non-internal messages.
- [ ] User can reply only to their own ticket; closed tickets reject further replies.
- [ ] Administrator can list and filter workspace tickets after server-side active-role verification.
- [ ] Administrator can view ticket messages and member identity fields needed for support, but not private chat, memory, or Knowledge Base content.
- [ ] Administrator replies are visible to the member and move the ticket to waiting_on_user.
- [ ] Administrator can update ticket status only to the defined workflow states.
- [ ] Privileged ticket replies and status changes require recent identity authentication.
- [ ] Ticket actions create metadata-only audit events; message bodies are not copied into the audit log.
- [ ] Closed tickets cannot receive user replies; admin must reopen before public response.

### Subscription Support
- [ ] Only active standard-member entitlement records are displayed.
- [ ] Missing entitlement records display as unknown, not as a fabricated Free plan.
- [ ] The displayed plan and AI entitlement match `account_entitlements`.
- [ ] No payment history, payment credentials, refund controls, or plan mutation is exposed.
- [ ] A plan entitlement is not represented as proof that AI chat is operational.

### Service Status
- [ ] Database status is reported only after a successful authenticated workspace query.
- [ ] Identity status is reported only after server-side identity and membership verification.
- [ ] AI execution is enabled only when the environment gate is true, the workspace override permits it, and emergency lockdown is false.
- [ ] An environment-level disabled gate cannot be overridden by a database setting.
- [ ] Email delivery is shown as not configured while invitations remain in-app only.
- [ ] The page does not call model providers or expose credentials.

### Security and release
- [ ] All Administrator API operations repeat server-side role and status checks.
- [ ] Client-supplied role, UID, plan, quota, or permission values cannot elevate access.
- [ ] Administrator cannot access Founder audit records, provider credentials, model policy, quotas, emergency controls, or ownership workflows.
- [ ] Supabase private-schema tables remain inaccessible to `anon` and `authenticated` roles.
- [ ] Deno type-check for all changed Edge Functions, Next.js type-check, lint, and production build pass on the final branch commit.
- [ ] User Portal Support Center is manually tested after its addition; the earlier Portal 1 acceptance does not cover this new feature.
- [ ] Preview Edge Function deployment and one Vercel preview are performed only after the full Portal 2 implementation and static review are complete.
- [ ] Manual acceptance tests pass on that single preview before Portal 2 is marked accepted.

## Not implemented — do not present as available

Shared Knowledge is implemented in code and schema but is not live until CI, security review, Edge Function deployment, and manual acceptance pass.

Account verification, moderation, support tickets, and Shared Knowledge workflows remain unavailable until their outstanding security tests, retention verification, CI checks, Edge Function deployment, and manual acceptance are complete.

## Release safeguards

- Keep PR #1 open and draft until explicitly approved.
- Do not merge to `main`.
- Do not create a Vercel preview deployment until Portal 2 is complete and validated.
- Do not deploy production or activate AI providers.
- Keep chat disabled, paid models and paid fallbacks blocked, and external execution disabled.
- Use only the Spark AI preview Supabase project. Never modify the Spark Stack Academy database.
