# Spark AI — Approved Visual Design Specification

Status: **LOCKED — implementation must visually match the approved mockups**

This document is the source of truth for the initial Spark AI interface. Do not change the approved visual direction without explicit approval.

## Product identity
- Product: Spark AI
- Organisation: Spark Stack International Tech Firm
- Visual character: premium, modern, focused AI workstation
- Core palette: charcoal-black surfaces, warm gold highlights, restrained violet AI accents
- Avoid emerald/green as a dominant brand colour.
- Keep the interface polished and restrained; avoid excessive glow, gradients, blur, and motion.

## Core navigation
1. Workspace — conversations, chat history, model selection, attachments, prompt composer
2. Model Hub — provider availability, model catalogue, free-tier status, usage limits, routing controls
3. AI Studio — coding, research, writing, document analysis and specialist tools
4. Knowledge Base — user-controlled files, indexed documents and knowledge sources
5. AI Agents — specialist workflows and task automation
6. History — saved conversations and search
7. Settings — profile, preferences, memory and privacy controls
8. Usage — provider/model usage and quota visibility
9. Administration — privileged configuration and operational controls

## Workspace layout
- Desktop: persistent left navigation, compact top bar, central conversation canvas, composer anchored at the bottom of the content region.
- Tablet: collapsible navigation and fluid content width.
- Mobile: navigation drawer, compact header, vertically stacked content, touch-friendly controls and a composer that remains easy to reach.
- Model selection must be visible in the conversation context.
- Conversation history must be discoverable without crowding the active conversation.
- Empty, loading, error, offline and rate-limited states must be designed—not left blank.

## Design tokens
- Background: near-black charcoal.
- Elevated surfaces: layered charcoal/slate, with clear contrast from the page background.
- Primary accent: warm metallic gold for key actions, selected navigation and important status.
- Secondary accent: violet for AI-specific indicators and selected AI tools.
- Text: high-contrast off-white for primary content; muted cool grey for secondary labels.
- Borders: subtle low-contrast charcoal-grey.
- Typography: modern sans-serif, clear hierarchy, readable body size and compact metadata.
- Corners: consistent medium-radius cards and controls.
- Shadows: restrained; avoid large blurred shadows.
- Motion: subtle transitions only; respect prefers-reduced-motion and avoid motion that delays interaction.

## Interaction principles
- Manual model selection and automatic routing are both supported in the design.
- Provider/model availability and free-tier status must be accurate and clearly qualified.
- Never imply a model is free or unlimited without current provider evidence.
- Memory, conversation history, uploaded files and knowledge sources have separate privacy controls.
- Every visible control must eventually perform a real action; do not ship decorative fake buttons.
- Use clear feedback for success, failure, loading, rate limits and provider fallback.

## Acceptance criteria
- Implemented screens must visually match the approved mockups and this specification.
- Check desktop and Android/mobile layouts.
- Check navigation, active/hover/focus/disabled states, empty/loading/error states and reduced motion.
- Keep components consistent across all sections.
- Do not add backend integrations or paid dependencies merely to make the visual prototype work.
- Do not redesign the brand, information architecture or visual direction without approval.

## Implementation sequence
1. Establish app shell, theme tokens, typography and responsive navigation.
2. Implement Workspace visual structure and conversation states.
3. Implement Model Hub, AI Studio, Knowledge Base, AI Agents, History, Settings and Usage screens.
4. Compare screenshots against approved mockups and refine spacing, typography, colours and responsive behaviour.
5. Only after the visual acceptance pass, proceed to provider gateway and backend foundation.
