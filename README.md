# Enterprise RAG Knowledge Base

Upload dense, multi-page PDFs (legal contracts, research papers, 10-K filings) and chat with them. Answers are generated with retrieval-augmented generation (RAG): grounded in the document text and cited down to the page.

Test Here: enterprise-rag-knowledge-base-two.vercel.app

**Stack:** React/Vite frontend · FastAPI backend · Gemini (`google-genai`) · Neon Postgres + pgvector · Vercel Services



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



## Production upgrade path

Deliberately deferred from v1, in rough priority order:

1. **Auth and multi-tenancy** — scope documents and conversations to users/organizations.
2. **Dedicated ingestion workers** — queue PDF processing outside the request path for large files.
3. **Hybrid retrieval** — combine pgvector with full-text search and a cross-encoder reranker.
4. **OCR fallback** — scanned PDFs currently fail with a clear error.
5. **Evaluation harness** — golden Q/A sets with faithfulness scoring.
