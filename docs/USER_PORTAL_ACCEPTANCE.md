# Spark AI — Portal 1 User Portal acceptance

**Status:** In progress. This portal is not accepted and must not be preview-deployed until every required check below passes.

## Scope

Portal 1 is the public-facing Spark AI product for Standard and Premium users. Its navigation is limited to:

1. Workspace
2. Model Hub
3. AI Studio
4. Knowledge Base
5. AI Agents
6. History
7. Usage
8. Settings

Administrator and Founder controls must not appear in this portal. Their implementation is deferred until Portal 1 is accepted.

## User Portal functionality

### Workspace
- Authenticated chat workspace with persistent owner-scoped conversations.
- Five-model selector; selected model is passed to the server and checked against the allowlist.
- Conversation context, prompt shortcuts, attachment extraction and responsive composer.
- Clear disabled, loading, error, rate-limit and offline states.
- Chat remains disabled until both environment and database safeguards permit it.

### Model Hub
- Five model IDs:
  - `nvidia/nemotron-3.5-lightning-free`
  - `recursive/flint-v1.1`
  - `reflection/beam-contributor`
  - `stealth/glyph-cluster`
  - `subquadratic/subq-savant-1.4`
- Verify input and output prices from the live Gateway catalogue before allowing selection.
- No paid models or paid fallback.
- Show context limits, capabilities and provider data-handling notices.
- Zero price is not a privacy guarantee. None of the five currently advertises both zero-data-retention and no-training protection. Do not submit sensitive or confidential information.

### AI Studio
- Writing, coding, research, document analysis, learning and planning task starters.
- Custom prompt builder.
- Private workflow drafts and immutable version history.
- Task execution is unavailable while chat is disabled; workflow execution remains disabled.

### Knowledge Base
- Private user-owned document upload, indexing, search, retrieval, download and deletion.
- Scanned PDF OCR remains bounded by page and text limits.
- Retention dates are enforced by the configured retention service.
- Test ownership isolation and signed-download authorization.

### AI Agents
- User-owned agent profiles, starter templates and workflow association.
- Draft editing and persistence.
- No arbitrary code execution, external actions or tool execution.

### History and privacy
- List and search active conversations.
- Rename, archive, restore and open conversations.
- Export a conversation as JSON.
- Permanently delete an archived conversation after explicit confirmation.
- Knowledge Base documents can be downloaded or deleted independently.

### Usage
- Correct account plan and server-enforced daily/monthly limits.
- Daily, monthly and rolling 30-day request/token summaries.
- Accurate loading, error and empty states.
- No fabricated usage meters or quota values.

### Settings
- Profile and account preferences.
- Personalization and default model.
- Workspace preferences and notifications.
- Privacy shortcuts to History and Knowledge Base.
- Clearly state that cross-conversation personal memory is not active in this preview.

## Acceptance tests

- [ ] Standard user can sign up, sign in, refresh and sign out.
- [ ] Premium entitlement displays correctly and cannot be self-assigned by the browser.
- [ ] User cannot open Administrator or Founder routes or APIs.
- [ ] Conversation creation works for a new account with no history.
- [ ] Messages persist and reload under the correct owner.
- [ ] Rename, archive, restore, export and permanent deletion work.
- [ ] A user cannot read or mutate another user's conversation.
- [ ] All five models appear and current zero pricing is verified live.
- [ ] Unsupported model IDs are rejected server-side.
- [ ] No paid fallback or external execution can occur.
- [ ] Chat status reflects both environment and database gates.
- [ ] While chat is disabled, no provider request is sent.
- [ ] TXT, Markdown, CSV and selectable-text PDF attachments work within limits.
- [ ] Oversized, unsupported, scanned-only and empty attachments fail clearly.
- [ ] AI Studio task starters and workflow version history work.
- [ ] Agent templates save owner-scoped drafts; execution remains disabled.
- [ ] Knowledge Base upload, retrieval, download, deletion and retention work.
- [ ] Daily/monthly quotas and usage values match backend records.
- [ ] Settings save and reload across sessions.
- [ ] Every button, link, tab and control has a real action or is not displayed.
- [ ] No blank, demo, placeholder or misleading statistics screens remain.
- [ ] Android mobile, tablet and desktop layouts are reviewed.
- [ ] Keyboard navigation, focus states, reduced motion and error states are reviewed.
- [ ] GitHub Actions validation passes.

## Deployment gate

Only after all acceptance tests pass:
1. Review the complete diff and security-sensitive code.
2. Apply the Spark AI preview-only migrations and deploy preview Edge Functions.
3. Deploy one Vercel preview for final user acceptance.
4. Keep the branch open; no merge to main or production promotion without explicit approval.

The Spark Stack Academy project and database must remain untouched.
