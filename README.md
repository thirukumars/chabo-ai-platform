# Chabo AI Platform

Portfolio source review — private staging snapshot.

Chabo is a multi-tenant AI chat application. This snapshot contains selected source from the original project, with production configuration, credentials, original Git history and internal business documentation excluded.

## Engineering highlights
- React/TypeScript dashboard layout and chat log components.
- Node.js services for document ingestion, chunking, embedding and retrieval-augmented chat.
- DynamoDB document and conversation storage.
- Gemini and OpenAI-compatible provider integration.

## Architecture
```mermaid
flowchart TD
  UI[React dashboard] --> API[Express API - not included yet]
  API --> RAG[Chat service]
  API --> PDF[PDF ingestion]
  PDF --> EMB[Embedding provider]
  EMB --> DB[DynamoDB]
  RAG --> DB
  RAG --> LLM[LLM provider]
```

## Status
This is a partial source snapshot for review, not a runnable release. Authentication, routes, deployment infrastructure, dependency manifests and widget are intentionally withheld pending hardening. Arbitrary URL ingestion was removed from the document service. Tenant-scoped conversation access, input validation, rendering safety, dependency checks and automated tests remain to be verified. Do not deploy this snapshot or connect it to production. Keep private until ownership and security review are complete.
