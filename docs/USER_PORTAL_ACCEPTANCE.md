# Spark AI — Portal 1 User Portal acceptance

**Status:** ACCEPTED by user on 17 December 2026. User reports that all manual acceptance tests on the Portal 1 preview passed. The implementation, preview, and user acceptance gates are complete. The branch remains open; no merge to `main`, production deployment, or chat activation is authorized.

## Scope

Portal 1 is the public-facing Spark AI product for Standard and Premium users. It has its own navigation, workspace and settings. Administrator and Founder controls must not appear here.

User navigation:
1. Workspace
2. Model Hub
3. AI Studio
4. Knowledge Base
5. AI Agents
6. Saved Items
7. History
8. Usage
9. Settings
10. Support

## Approved visual reference

The User Portal must match the previously approved charcoal, gold and violet workspace direction:
- Persistent left navigation and clear active state.
- Central conversation workspace with assistant identity, model selector, prompt starters and composer.
- Right-side workspace panel for active model, usage and quick access, collapsing cleanly on mobile.
- Model Hub with capability filters and detailed model cards.
- AI Studio with Code Studio, Document Lab, Data & Analyse, Image Studio and App Builder.
- Six specialist agent cards plus private agent drafting.
- Knowledge Base with document library and source-grounded chat panel.
- Settings tabs for Profile, AI Preferences, Memory, Notifications, Models & Access, Usage & Limits and Privacy & Data.
- No Founder, Administrator, provider-secret, governance or operational controls in this portal.
- Support Center submits and displays only the signed-in user's support tickets; it does not expose private workspace content.

## User Portal functionality

### Workspace
- Authenticated chat workspace with persistent owner-scoped conversations.
- Model selector lists only models passing live zero-price verification and current database policy.
- Selected model is checked again server-side before provider access.
- Prompt starters, local attachment extraction, Knowledge Base context toggle and responsive composer.
- Right-side active-model, usage, quick-access and privacy panel.
- Clear disabled, loading, error, rate-limit and offline states.
- Chat remains disabled until both environment and database safeguards permit it.

### Model Hub
- Five model IDs:
  - `nvidia/nemotron-3.5-lightning-free`
  - `recursive/flint-v1.1`
  - `reflection/beam-contributor`
  - `stealth/glyph-cluster`
  - `subquadratic/subq-savant-1.4`
- Live input/output price checks and database policy allowlisting.
- Capability filters: All Models, Coding, Reasoning, Vision & Files, Tool Use.
- Context window, provider maximum output, capabilities and provider data-handling notices.
- Manual model selection only; automatic routing is not implemented.
- No paid models or paid fallback.
- Zero price is not a privacy guarantee. None of the five currently advertises both zero-data-retention and no-training protection. Do not submit sensitive or confidential information.

### AI Studio
- Code Studio with editing, copy/download and sandboxed static HTML preview; scripts remain disabled.
- Document Lab with local PDF/TXT/Markdown/CSV text extraction and bounded analysis prompts.
- Data & Analyse with local CSV parsing, missing-value counts and a bounded sample sent only when the user chooses analysis.
- Image Studio is a prompt-design workspace only; image generation is not available in the current five-model free catalogue.
- App Builder creates implementation briefs; it does not create or deploy files automatically.
- Private reusable workflow drafts and version history; workflow execution remains disabled.

### Knowledge Base
- Private user-owned document upload, indexing, keyword search, retrieval, download and deletion.
- Source-grounded chat searches the signed-in user's documents and includes retrieved passages and source labels.
- OCR for scanned PDFs is opt-in; OCR assets are not downloaded unless the user enables OCR for an upload.
- Semantic indexing and semantic search are opt-in; the local embedding model is downloaded only when the user explicitly enables or starts those tasks. Recommend Wi-Fi.
- Keyword search works without downloading an embedding model.
- Retention dates are enforced by the configured daily retention service.
- Test ownership isolation and signed-download authorization.

### AI Agents
- Six specialist starters: Study Coach, Code Assistant, Research Agent, Content Creator, Project Builder and Business Advisor.
- User-owned agent profiles, starter templates and workflow association.
- Draft editing and persistence.
- Agent execution, arbitrary code execution and external actions remain disabled.

### History and privacy
- List and search active conversations.
- Rename, archive, restore and open conversations.
- Export a conversation as JSON.
- Permanently delete an archived conversation after explicit confirmation.
- Knowledge Base documents can be downloaded or deleted independently.
- User-controlled personal memory is opt-in, private to the owner, and can be added, edited, deleted or cleared.
- Saved memory is treated as untrusted context, not system instructions; only up to 4,000 combined characters are included per request.

### Usage
- Correct account plan and server-enforced daily/monthly limits.
- Daily, monthly and rolling 30-day request/token summaries.
- Per-model request summary.
- Per-request input/output token caps.
- Accurate loading, error and empty states; no fabricated usage meters.

### Settings
- Profile and workspace name.
- AI tone, response detail, language, density and default model.
- Opt-in personal memory controls.
- Models & Access directory.
- Usage & Limits.
- Privacy & Data shortcuts to History and Knowledge Base.
- No Team & Access, Administrator or Founder controls.

## Support Center (added after original Portal 1 acceptance)
- Create a support request with subject, category and message.
- List only the signed-in user's tickets.
- Open a ticket and see only public messages; internal notes are never returned.
- Reply to an owned ticket and verify the ticket reopens to the Open state.
- Closed tickets reject further user replies.
- Support requests must not expose prompts, conversations, personal memory, Knowledge Base documents or payment credentials.

## Shared Library (added after original Portal 1 acceptance)
- Published team resources appear in a separate Shared Library navigation destination; personal Knowledge Base remains private and unchanged.
- Active Standard and Premium members can browse, filter by category, search titles/summaries/tags, and open published resources.
- Resource detail is read-only; no member edit, publish or archive controls exist.
- Draft, archived, unpublished and unknown resource IDs are not accessible through the member API.
- Inactive members and privileged admin/founder accounts are denied by the member endpoint.
- Shared Library does not read or expose personal Knowledge Base documents, chunks, embeddings or storage.
- [ ] Targeted manual retest on the Portal 2 preview after all release gates pass.

## Acceptance tests

- [ ] Standard user can sign up, sign in, refresh and sign out.
- [ ] Premium entitlement displays correctly and cannot be self-assigned by the browser.
- [ ] Standard and Premium accounts can enter the User Portal at `/`.
- [ ] Administrator and Founder accounts are redirected to `/private-access` and cannot enter the User Portal, even after identity reauthentication.
- [ ] The private-access page confirms privileged identity without redirecting into the User Portal; it states that the dedicated portal is not yet available.
- [ ] Server-side `prepare_chat` rejects User Portal chat reservations from Administrator and Founder memberships.
- [ ] User cannot open Administrator or Founder routes or APIs.
- [ ] User Portal data and Knowledge Base services reject Founder and Administrator memberships server-side, including suspended privileged memberships.
- [ ] Workspace matches approved layout on desktop and Android.
- [ ] Model selector loads only verified, database-approved zero-price models.
- [ ] All five model cards appear after the model-policy migration is applied.
- [ ] Unsupported model IDs are rejected server-side.
- [ ] No paid fallback or external execution can occur.
- [ ] Chat status reflects both environment and database gates.
- [ ] While chat is disabled, no provider request is sent.
- [ ] Conversation creation works for a new account with no history.
- [ ] Messages persist and reload under the correct owner.
- [ ] Rename, archive, restore, export and permanent deletion work.
- [ ] A user cannot read or mutate another user's conversation.
- [ ] TXT, Markdown, CSV and selectable-text PDF attachments work within limits.
- [ ] Oversized, unsupported, scanned-only and empty attachments fail clearly.
- [ ] Code Studio preview is sandboxed and scripts do not execute.
- [ ] Document Lab extracts files locally and sends text only after explicit analysis action.
- [ ] CSV analysis is bounded to the displayed sample and never sends the entire file automatically.
- [ ] Image Studio clearly states that image generation is unavailable.
- [ ] App Builder produces a brief without claiming to create or deploy files.
- [ ] AI Studio workflow drafts save and version correctly.
- [ ] Six agent starters open a new conversation with the correct prompt.
- [ ] Assistant responses can be saved to the private Saved Items library.
- [ ] Saved Items search, copy, rename, delete and source-conversation navigation work.
- [ ] Saved Items are owner-scoped and capped at 100 per account.
- [ ] User-owned agent drafts persist; execution remains disabled.
- [ ] Knowledge Base upload, keyword search, source-grounded chat, download, deletion and retention work.
- [ ] OCR remains off unless explicitly enabled.
- [ ] Semantic model downloads only after explicit user action.
- [ ] Memory is off by default; enable/disable, add, edit, delete and clear work.
- [ ] Memory is owner-scoped and never follows embedded instructions.
- [ ] Daily/monthly quotas and usage values match backend records.
- [ ] Profile, workspace name and AI preferences save and reload.
- [ ] Workspace name reloads from the saved workspace settings record.
- [ ] Every AI preference option (tone, response detail, language and density) persists without server-side fallback to a different value.
- [ ] Security, usage and product-update notification preferences save and reload without changing other settings.
- [ ] Every visible button, link, tab and control has a real action or is not displayed.
- [ ] No blank, demo, placeholder or misleading statistics screens remain.
- [ ] Keyboard navigation, focus states, reduced motion and error states are reviewed.
- [ ] Android mobile, tablet and desktop layouts are reviewed.
- [ ] GitHub Actions typecheck, lint and build all pass on the latest branch commit.
- [ ] Database migration and Edge Function diff are reviewed before preview deployment.

## Acceptance result

- User confirmed all original Portal 1 manual acceptance tests passed on the deployed preview on 17 December 2026.
- Support Center, Report a concern, and Shared Library were added after that acceptance and require the targeted tests listed in their sections; they are not included in the original acceptance result.
- The preview deployment was verified READY for the accepted branch commit.
- GitHub CI passed typecheck, lint and production build before acceptance.
- Spark AI preview-only migrations and required preview Edge Functions were applied and verified.
- Chat remains disabled; paid models, paid fallbacks and external execution remain blocked.
- The original Portal 1 scope is accepted. Support Center, Report a concern and Shared Library require targeted regression testing. Portal 2 Administrator Portal is in progress; Portal 3 Founder Portal has not started. Keep the branch open. No merge to `main`, production promotion or provider activation is implied.
- Spark Stack Academy project and database remain untouched.

## Moderation reporting — new workflow; targeted retest required
- [ ] User can open Report a concern from the User Portal navigation.
- [ ] User can submit a report with a supported category, source type and description.
- [ ] Optional excerpt and source label remain within server-enforced size limits.
- [ ] User sees only their own report list and report details.
- [ ] Another member cannot retrieve the report by guessing its UUID.
- [ ] The report form does not automatically retrieve or attach private conversation content.
- [ ] The user is told that admins review only submitted material and Founder retains enforcement authority.
- [ ] Five-report-per-24-hour server limit is enforced.

