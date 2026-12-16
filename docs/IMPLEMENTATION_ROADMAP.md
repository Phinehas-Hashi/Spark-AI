# Spark AI implementation roadmap

## Product guardrails
- Preserve the approved charcoal-black, warm gold and restrained violet design.
- Keep all provider credentials server-side.
- Never show illustrative provider availability as live status.
- Do not enable public model calls before authentication, authorization and abuse controls are in place.
- No production deployment or merge to main without explicit approval.

## Milestone 1 — Application foundation and streaming chat
- [x] Add Vercel AI SDK dependencies.
- [x] Wire the workspace composer to a streaming chat transport.
- [x] Add a server-side AI Gateway route with request bounds.
- [x] Add a feature gate that keeps chat disabled until access control is ready.
- [x] Document required environment variables.
- [ ] Verify the build and preview deployment.
- [ ] Configure a real model and gateway credential in a protected environment.

## Milestone 2 — Identity and data
- [ ] Select and configure the dedicated Spark AI authentication and database project.
- [ ] Add sign-in, sign-out, session handling and protected routes.
- [ ] Define users, workspaces, conversations and messages with ownership checks.
- [ ] Persist conversations and implement history, rename and delete.
- [ ] Add per-user rate limits and usage accounting.

## Milestone 3 — Model Hub
- [ ] Discover models from configured providers rather than hardcoding availability.
- [ ] Add model capability metadata, context limits and provider status.
- [ ] Add automatic routing and manual model selection.
- [ ] Record token usage, latency, errors and estimated cost.

## Milestone 4 — Knowledge Base
- [ ] Secure file upload and storage.
- [ ] Extract, chunk and index supported documents.
- [ ] Add retrieval with source references and per-workspace access controls.
- [ ] Add document deletion and retention controls.

## Milestone 5 — AI Studio and Agents
- [ ] Build prompt and workflow creation.
- [ ] Add typed tools with explicit permissions.
- [ ] Add human approval for consequential actions.
- [ ] Add run history, retries, cancellation and evaluation.

## Milestone 6 — Administration and release
- [ ] Add provider configuration and secret status without exposing secret values.
- [ ] Add user, usage, cost and error dashboards.
- [ ] Add privacy, retention, export and deletion controls.
- [ ] Run security, accessibility, mobile and load tests.
- [ ] Complete preview acceptance before production approval.

## Current security status
The chat route returns HTTP 503 unless `SPARK_AI_CHAT_ENABLED=true`. This is intentional: authentication and authorization are not yet present, so the model endpoint must not be exposed to unauthenticated visitors.
