# Spark AI — Administrator Portal Acceptance Plan

## Current implementation status

The Administrator Portal is implemented on `design/spark-ai-workspace`. This document is a test plan, not a claim that every test has passed.

### Implemented modules
- Overview: active members, pending invitations created by the signed-in administrator, 30-day aggregate request count, and suspended-member count.
- Members: searchable workspace directory with role and status.
- Invitations: create in-app invitations for standard members; revoke only pending invitations created by the signed-in administrator.
- Usage: aggregate and per-member request/input-token/output-token counts. Prompt and conversation contents are not returned.
- Subscription Support: read-only account entitlement view for active standard members. Shows the stored plan and AI entitlement; does not expose payment credentials or permit plan changes.
- Support Tickets: member-submitted tickets, status filtering, ticket details, public replies, and status updates. Internal notes are not exposed in the UI.
- Service Status: read-only database, identity, AI gate, and email-delivery signals.
- Permissions: explicit display of Administrator authority boundaries.

## Account Verification

### Foundation implemented (not yet a usable feature)
- Identity, professional, and institutional verification request categories are represented in the private schema.
- Applicant identity details and short application summary are stored separately from evidence files.
- Evidence metadata supports government ID front/back, selfie, professional certificate/license, institution registration/letter, and other supporting evidence.
- Evidence bucket is private, limited to PDF/JPEG/PNG and 15 MB per file.
- Requests support submitted, in-review, needs-information, approved, rejected, and withdrawn states.
- One active request per user and verification category is enforced by a partial unique index.
- Status events record actor, role, transition, and bounded metadata; document contents are not copied into audit events.
- Tables are in the private `spark_ai` schema, RLS-enabled, and direct `anon`/`authenticated` grants are revoked. Server-side service-role access is the intended pattern.
- **Not yet implemented:** user submission UI/API, secure signed upload/download endpoints, admin review UI/API, notification flow, deletion/retention policy, and end-to-end tests. Do not expose this as available until those are complete.

## Acceptance checklist

### Access and identity
- [ ] Unauthenticated visitors cannot open Administrator data or APIs.
- [ ] Standard members and Premium members are denied Administrator API access.
- [ ] Suspended administrators are denied access.
- [ ] Only an active `admin` workspace membership can render this portal.
- [ ] Recent identity authentication is required for privileged operations.
- [ ] Signing out exits the portal and invalidates the current Firebase session.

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

### Account Verification acceptance (pending implementation)
- [ ] Applicant can submit identity verification independently of professional/institutional verification.
- [ ] Applicant can upload only allowed evidence to their own request through a server-authorized flow.
- [ ] Evidence cannot be listed, downloaded, or signed by another user or an unauthorized administrator.
- [ ] Administrator can review only permitted verification fields/evidence and request additional information.
- [ ] Only authorized administrator actions can approve/reject; every transition is recorded.
- [ ] Applicant sees status and reviewer feedback without internal notes.
- [ ] Retention/deletion rules are documented and enforced before production use.
- [ ] MIME type, size, filename, content signature, rate limits, and malware scanning policy are addressed.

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
- [ ] Deno type-check for both changed Edge Functions, Next.js type-check, lint, and production build pass on the final branch commit.
- [ ] User Portal Support Center is manually tested after its addition; the earlier Portal 1 acceptance does not cover this new feature.
- [ ] Preview Edge Function deployment and one Vercel preview are performed only after the full Portal 2 implementation and static review are complete.
- [ ] Manual acceptance tests pass on that single preview before Portal 2 is marked accepted.

## Not implemented — do not present as available

The following proposed modules do not yet have complete data models and authorized user submission flows:
- Account verification requests
- Moderation reports and case handling
- Support tickets and replies
- Shared Knowledge Base resources

They require a secure schema, user-facing submission and status flows, server-side authorization, retention rules where applicable, and acceptance tests before being added to the Administrator Portal.

## Release safeguards

- Keep PR #1 open and draft until explicitly approved.
- Do not merge to `main`.
- Do not create a Vercel preview deployment until Portal 2 is complete and validated.
- Do not deploy production or activate AI providers.
- Keep chat disabled, paid models and paid fallbacks blocked, and external execution disabled.
- Use only the Spark AI preview Supabase project. Never modify the Spark Stack Academy database.
