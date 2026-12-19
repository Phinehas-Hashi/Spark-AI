# Portal 2 — Administrator Security and Acceptance Test Matrix

This matrix is the release gate for the Administrator Portal and its associated member-facing workflows. A code path is not accepted merely because it exists. Mark a test passed only after its stated execution evidence is available.

## Test environment and safety

- Target: isolated Spark AI preview Supabase project `xwvkyawaxsogvszfhioc`.
- Repository branch: `design/spark-ai-workspace`; PR #1 remains open and draft.
- Do not use Spark Stack Academy database resources.
- Do not enable chat, call AI providers, deploy production, or merge this branch.
- Do not create a Portal 2 preview until all implementation, CI and static review gates are complete.
- Use dedicated disposable test accounts and synthetic data only. Never upload real identity documents for acceptance testing.

## Authentication and role isolation

| ID | Test | Expected result | Evidence |
|---|---|---|---|
| AUTH-01 | Unauthenticated request to every `/api/admin/*` route | 401; no workspace data | Pending E2E |
| AUTH-02 | Standard member calls Administrator list/detail/mutation APIs | 403 | Pending E2E |
| AUTH-03 | Premium member calls Administrator APIs | 403 | Pending E2E |
| AUTH-04 | Founder calls Administrator Shared Knowledge mutations | 403; Founder tools remain separate | Pending E2E |
| AUTH-05 | Suspended Administrator calls any admin operation | 403 | Pending E2E |
| AUTH-06 | Active Administrator reads workspace overview and permitted modules | Allowed only for documented admin capabilities | Pending E2E |
| AUTH-07 | Privileged mutation with stale `auth_time` | 401; fresh identity confirmation required | Pending E2E |
| AUTH-08 | Client forges UID, role, entitlement, or workspace key | Ignored or rejected; server identity/membership remains authoritative | Pending E2E |
| AUTH-09 | User signs out, then a previously copied Firebase ID token is replayed | Client sign-out clears local session, but server-side token revocation is not implemented; document replay behavior and keep immediate revocation as an open security decision | Open security limitation |

> **Session revocation limitation:** The Next.js verifier and all Firebase-token-verifying Edge Functions validate signature, issuer, audience and expiry, but do not query Firebase Auth for revoked tokens. Client `signOut()` clears the browser session; it does not immediately invalidate a previously copied ID token. Immediate server-side revocation is not implemented. Do not mark replay-after-sign-out as passed. Before production, either implement and test revocation checking with appropriately protected Firebase Admin credentials, or explicitly accept the residual exposure window bounded by ID-token expiry.

## Shared Knowledge

| ID | Test | Expected result | Evidence |
|---|---|---|---|
| SK-01 | Active Administrator creates valid resource | Created as draft | Pending E2E |
| SK-02 | Invalid title/category/content/tags | Rejected by API/database bounds | Pending E2E |
| SK-03 | Publish a draft | Published timestamp/actor recorded; active members can see it | Pending E2E |
| SK-04 | Save edits to a published resource | Automatically returns to draft; member visibility stops until republished | Pending E2E |
| SK-05 | Unpublish or archive a resource | Resource hidden from member list and guessed-ID detail endpoint | Pending E2E |
| SK-06 | Active Standard member lists and opens published resources | Published resources only | Pending E2E |
| SK-07 | Active Premium member lists and opens published resources | Published resources only | Pending E2E |
| SK-08 | Inactive/suspended/non-member requests member library | 403 | Pending E2E |
| SK-09 | Member requests draft, archived, or fabricated resource UUID | 404; no content leakage | Pending E2E |
| SK-10 | Admin or Founder uses member Shared Library API | 403; must use their separate portal | Pending E2E |
| SK-11 | Inspect Shared Library data access | No reads of personal Knowledge Base documents, chunks, embeddings or storage | Static review complete; E2E pending |
| SK-12 | Direct anon/authenticated database access | Denied; RLS on; service role only | Database privilege check passed |
| SK-13 | Draft → publish → unpublish lifecycle | Draft hidden, published visible by status, unpublish hides again | Rollback-only SQL lifecycle test passed; API E2E pending |
| SK-14 | Resource create/update/status and audit | Each mutation and metadata-only audit event commit atomically; editing a published item returns it to draft | Rollback-only SQL test passed for create, publish, edit-to-draft and three audit entries; no test rows retained |

## Moderation

| ID | Test | Expected result | Evidence |
|---|---|---|---|
| MOD-01 | Active member submits valid report | Report and submission event created atomically | Rollback-only SQL test passed: five reports and five events created; no test rows retained. API E2E pending |
| MOD-02 | Submit six reports inside 24 hours | First five succeed; sixth receives 429 | Rollback-only SQL test passed: sixth call raised the rate-limit exception; concurrent HTTP E2E pending |
| MOD-03 | Submit concurrently from one UID | Transaction-scoped advisory lock prevents exceeding five | Function/schema reviewed; concurrent HTTP E2E pending |
| MOD-04 | Member lists or guesses another report UUID | Only own reports returned; guessed UUID 404 | Pending E2E |
| MOD-05 | Admin opens report | Only user-submitted fields and optional excerpt are visible | Static review complete; E2E pending |
| MOD-06 | Admin attempts to retrieve related private conversation | No retrieval action or route exists | Static review complete |
| MOD-07 | Reporter opens report history/detail | Internal notes and admin events are not returned | Static review complete; E2E pending |
| MOD-08 | Admin adds internal note/status update without recent auth | 401 | Pending E2E |
| MOD-09 | Admin resolves/dismisses/escalates | Allowed transitions only; audit metadata excludes report body | Static review complete; E2E pending |
| MOD-10 | Retention worker processes expired reports | Deletes report and cascaded event history | Worker code added; scheduled execution test pending |
| MOD-11 | Retention deadline | 180 days after submission or 90 days after closure, whichever comes first | Schema/function verified; worker execution pending |
| MOD-12 | Status transition, event and audit write | All three occur in one transaction; closed reports cannot be reopened | Rollback-only SQL test passed, including from/to status, audit count and closed-state rejection |
| MOD-13 | Expired report retention | Expired report and cascaded event history are deleted together | Rollback-only SQL cascade test passed; no test rows retained. Scheduled worker execution pending |

## Account Verification

| ID | Test | Expected result | Evidence |
|---|---|---|---|
| VER-01 | Member creates identity/professional/institutional request | Own request only; duplicate active request of same type rejected | Pending E2E |
| VER-02 | Member requests signed upload for another UID/request | Denied | Static review complete; E2E pending |
| VER-03 | Upload forged MIME, extension, or content signature | Rejected and object removed | Code implemented; E2E pending |
| VER-04 | Upload over 15 MB or more than eight files | Rejected | Code implemented; E2E pending |
| VER-05 | Admin opens evidence | Short-lived signed attachment download only; rejected files cannot be downloaded | Code implemented; E2E pending |
| VER-06 | Unauthorized admin/member opens evidence | Denied | Static review complete; E2E pending |
| VER-07 | Admin list/detail/review/download/scan-clear without recent auth | 401 | Recent-authentication gate added for list/detail and all privileged actions; E2E pending |
| VER-08 | Retention after final decision | Evidence objects and metadata deleted after 90 days | Worker code implemented; scheduled execution test pending |
| VER-10 | Manual scan attestation | Evidence defaults to quarantined; recent-auth Administrator must download, scan with trusted antivirus and explicitly attest before clearing; approval is blocked until every file is cleared | Rollback-only SQL test passed for clearance and audit; UI/API E2E pending |
| VER-11 | Verification review transition | Status, event and audit write are atomic; approval requires sufficient evidence and every file cleared; final decision starts 90-day retention | Rollback-only SQL test passed for in-review, approval, event/audit records and quarantine rejection; no test rows retained |
| VER-09 | Automated malware scanning | No automated scanner is connected. Manual quarantine/attestation is implemented, but it is not equivalent to automated scanning. Production remains blocked pending automated scanning or explicit user risk acceptance of the manual process. | Open release blocker |

## Support Tickets

| ID | Test | Expected result | Evidence |
|---|---|---|---|
| SUP-01 | Active Standard/Premium member creates ticket | Validated ticket and initial message created; inactive/non-member access returns 403 | Active-membership gate added to all member support actions; E2E pending |
| SUP-02 | Member guesses another ticket UUID | 404; no other user's ticket or messages | Pending E2E |
| SUP-03 | Member retrieves ticket messages | Own public messages only; internal messages hidden | Static review complete; E2E pending |
| SUP-04 | Admin replies publicly | Reply visible to member; ticket moves to waiting_on_user | Pending E2E |
| SUP-05 | Admin adds internal note (backend path) | Hidden from member and excluded from audit message bodies | Pending E2E |
| SUP-06 | User replies to closed ticket | Rejected | Pending E2E |
| SUP-07 | Admin changes ticket status/replies without recent auth | 401 | Pending E2E |

## Other Administrator modules and global safeguards

- [ ] Member directory shows only operational identity fields; no prompt/message/private memory or private KB content.
- [ ] Invitations can create only standard-member invitations; administrators can revoke only their own pending invitations.
- [ ] Usage totals reconcile with daily usage records and expose no prompts or message content.
- [ ] Subscription Support remains read-only and does not expose payment credentials/history.
- [ ] Service Status is read-only and never contacts model providers.
- [ ] Permissions page accurately describes Founder-only controls.
- [ ] No Administrator API can change roles, suspend users, quotas, provider credentials, model policy, emergency controls, or ownership.
- [ ] Chat remains disabled; paid models/fallbacks and external execution remain blocked.

## CI and release

- [ ] Latest branch commit passes Next.js typecheck.
- [ ] Latest branch commit passes ESLint.
- [ ] Latest branch commit passes production build.
- [ ] Deno check passes for admin, data, retention and knowledge Edge Functions.
- [ ] GitHub Actions provides actionable step results/logs; run #723 exposed all 27 steps and passed. Run #724 validates the subsequent recent-authentication hardening.
- [ ] Static review complete for all changed routes, Edge Functions, migrations and role boundaries.
- [ ] Only after all above: deploy preview Edge Functions and create one Vercel Portal 2 preview.
- [ ] Run the manual matrix against that preview with disposable test accounts.
- [ ] User accepts Portal 2 before any Founder Portal work begins.
