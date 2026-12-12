# Chabo AI Platform

A portfolio showcase of a multi-tenant AI chat platform originally built with React, TypeScript, Node.js, DynamoDB and AI provider integrations.

## Run the local demo

Requires Node.js 20 or later. No dependencies, cloud accounts or API keys are required.

```sh
npm start
```

Open http://127.0.0.1:3000. Choose Harbor Cafe or Maple Studio and ask about opening hours, appointments or reservations. Responses are extracted from fictional documents and include source titles.

```sh
npm test
```

## Architecture

```mermaid
flowchart LR
  UI[Local browser demo] --> API[Node HTTP API]
  API --> R[Workspace-scoped retrieval]
  R --> D[Sample knowledge documents]
  R --> UI
```

## Original engineering source

The selected excerpts in `backend/` and `admin-dashboard/` illustrate the original project's React dashboard, PDF chunking and embedding, Gemini/OpenAI-compatible provider integration, retrieval-augmented generation and DynamoDB persistence.

The self-contained `demo/` is an AI-assisted portfolio adaptation, not the original production application. It uses deterministic keyword retrieval rather than embeddings or live LLM calls, and workspace selection is not authentication. Original excerpts are not wired into the demo or independently runnable.

## Security and scope

The demo binds to loopback only, serves synthetic data, validates inputs, limits request bodies and renders text without HTML injection. It is not intended for public hosting. Production URLs, embedded tenant credentials, internal documents and original Git history were excluded. Original authentication, deployment configuration and unrestricted URL ingestion were not included. The original excerpts still require tenant isolation review, dependency review and security testing before any deployment. No claim of a complete security audit is made.

## Project layout

- `demo/`: runnable local demonstration, test suite and sample knowledge base
- `backend/`: selected original AI and data-layer source excerpts
- `admin-dashboard/`: selected original React/TypeScript source excerpts
