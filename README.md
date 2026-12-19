# Enterprise RAG Knowledge Base

Upload dense, multi-page PDFs (legal contracts, research papers, 10-K filings) and chat with them. Answers are generated with retrieval-augmented generation (RAG): grounded in the document text and cited down to the page.

**Stack:** React/Vite frontend · FastAPI backend · Gemini (`google-genai`) · Neon Postgres + pgvector · Vercel Services

## Quick start (local)

```bash
cp .env.example .env   # add GEMINI_API_KEY (and DATABASE_URL if not using compose)
docker compose up --build
```

Open [http://localhost:5173](http://localhost:5173), drop in a PDF, wait for the status badge to turn `ready`, and start asking questions.

## Deploy on Vercel

This repo is configured as a single Vercel project with two services (`vercel.json`):

| Service | Root | Public routes |
| --- | --- | --- |
| `frontend` | `frontend/` (Vite) | `/` |
| `backend` | `backend/` (`app.main:app`) | `/api/*` |

### Environment variables (Vercel dashboard)

| Variable | Required | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes | Google AI Studio key |
| `DATABASE_URL` | yes | Neon connection string (`postgres://` or `postgresql://`; `sslmode=require` OK) |
| `GEMINI_MODEL` | no | Default `gemini-3.5-flash-lite` |
| `GEMINI_EMBEDDING_MODEL` | no | Default `gemini-embedding-001` |
| `EMBEDDING_DIMENSIONS` | no | Default `1536` (must match pgvector column) |
| `CORS_ORIGINS` | no | Comma-separated; `*.vercel.app` previews allowed via regex; `VERCEL_URL` auto-added |
| `VITE_API_URL` | no | Leave unset in production (frontend uses relative `/api/...`) |

Before the first deploy (or after creating a fresh Neon database), run migrations once:

```bash
cd backend
python -m venv .venv && .venv/bin/pip install -r requirements.txt
DATABASE_URL='postgresql://…neon.tech/neondb?sslmode=require' \
  GEMINI_API_KEY=unused \
  .venv/bin/python scripts/migrate.py
```

PDF uploads are processed in memory (no durable disk). On Vercel, ingestion runs inline in the upload request (`maxDuration` 60s).

## Architecture

```mermaid
flowchart LR
    subgraph client [React Frontend]
        Upload[Upload and Library UI]
        Chat[Chat UI with citations]
    end

    subgraph api [FastAPI Backend]
        DocsAPI[Documents API]
        ChatAPI[Chat API - SSE]
        Ingest[Ingestion Pipeline]
        Retriever[Retriever plus LLM]
    end

    subgraph store [Neon Postgres and pgvector]
        DocsTable[documents and chunks tables]
        VecIndex[HNSW embedding index]
        ChatTables[conversations and messages]
    end

    LLM[Gemini API]

    Upload -->|POST PDF| DocsAPI --> Ingest
    Ingest -->|parse, chunk, embed| DocsTable
    Ingest --> VecIndex
    Chat -->|question| ChatAPI --> Retriever
    Retriever -->|similarity search top-k| VecIndex
    Retriever -->|context plus question| LLM
    LLM -->|streamed answer| Chat
    ChatAPI --> ChatTables
```

### Ingestion pipeline

1. **Upload** — `POST /api/documents` accepts a PDF into memory, creates a `documents` row, and runs ingestion (background task locally; awaited on Vercel).
2. **Parse** — `pypdf` extracts text page by page from a `BytesIO` buffer.
3. **Chunk** — LangChain's `RecursiveCharacterTextSplitter` (~1000 chars, 150 overlap). Pages are split independently so citations stay page-precise.
4. **Embed** — chunks are batch-embedded with `gemini-embedding-001` at `output_dimensionality=1536` (L2-normalized) into a pgvector `vector(1536)` column with an HNSW cosine index.
5. **Ready / failed** — the document row is marked `ready` with page/chunk counts, or `failed` with the error message shown in the UI.

### Query pipeline

1. The question is embedded (`RETRIEVAL_QUERY`) and pgvector returns the top-k (default 6) most similar chunks.
2. If every retrieved chunk scores below a similarity threshold, the API answers "I could not find that information" instead of letting the model guess.
3. Otherwise chunks are formatted into a grounding system prompt; Gemini streams the answer over Server-Sent Events with a `sources` event first.
4. Both turns are persisted to `conversations` / `messages`.

### Data model

| Table | Purpose |
| --- | --- |
| `documents` | Uploaded PDFs with ingestion status (`pending → processing → ready / failed`) |
| `chunks` | Chunk text + `vector(1536)` embedding, page number, HNSW cosine index |
| `conversations` | Chat sessions, optionally scoped to one document |
| `messages` | User/assistant turns; assistant messages store cited sources as JSON |

## Local development (without Docker)

```bash
# 1. Postgres with pgvector (Neon or: docker compose up db)
#    CREATE EXTENSION IF NOT EXISTS vector;

# 2. Backend
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp ../.env.example .env   # set GEMINI_API_KEY and DATABASE_URL
.venv/bin/python scripts/migrate.py
.venv/bin/uvicorn app.main:app --reload --port 8000

# 3. Frontend (proxies /api to localhost:8000)
cd frontend
npm install
npm run dev
```

API docs: [http://localhost:8000/docs](http://localhost:8000/docs).

## API surface

| Endpoint | Description |
| --- | --- |
| `POST /api/documents` | Upload a PDF; starts ingestion |
| `GET /api/documents` | List documents with status |
| `DELETE /api/documents/{id}` | Delete a document and its chunks |
| `POST /api/chat` | Ask a question; SSE stream of `conversation`, `sources`, `token`, `done` |
| `GET /api/conversations` | List chat sessions |
| `GET /api/conversations/{id}/messages` | Message history with citations |
| `GET /api/health` | Health check |

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | — | Gemini API key (required) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Chat / generation model |
| `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-001` | Embedding model |
| `EMBEDDING_DIMENSIONS` | `1536` | Must match the `chunks.embedding` column |
| `DATABASE_URL` | local compose URL | Neon or local Postgres |
| `CHUNK_SIZE` / `CHUNK_OVERLAP` | 1000 / 150 | Chunking parameters |
| `TOP_K` | 6 | Retrieved chunks per question |
| `SCORE_THRESHOLD` | 0.15 | Minimum cosine similarity before "not found" |
| `CORS_ORIGINS` | localhost:5173,3000 | Extra allowed browser origins |

## Production upgrade path

Deliberately deferred from v1, in rough priority order:

1. **Auth and multi-tenancy** — scope documents and conversations to users/organizations.
2. **Dedicated ingestion workers** — queue PDF processing outside the request path for large files.
3. **Hybrid retrieval** — combine pgvector with full-text search and a cross-encoder reranker.
4. **OCR fallback** — scanned PDFs currently fail with a clear error.
5. **Evaluation harness** — golden Q/A sets with faithfulness scoring.
