"""Gemini embedding client (gemini-embedding-001)."""

from __future__ import annotations

import math

from google.genai import types

from app.config import get_settings
from app.rag.gemini_client import get_gemini_client


def _l2_normalize(vector: list[float]) -> list[float]:
    """gemini-embedding-001 requires manual L2 norm when dimensionality < 3072."""
    norm = math.sqrt(sum(x * x for x in vector))
    if norm == 0:
        return vector
    return [x / norm for x in vector]


async def embed_texts(texts: list[str], *, task_type: str = "RETRIEVAL_DOCUMENT") -> list[list[float]]:
    """Batch-embed texts, respecting the configured batch size and dimensions."""
    if not texts:
        return []

    settings = get_settings()
    client = get_gemini_client()
    vectors: list[list[float]] = []

    for start in range(0, len(texts), settings.embedding_batch_size):
        batch = texts[start : start + settings.embedding_batch_size]
        response = await client.aio.models.embed_content(
            model=settings.gemini_embedding_model,
            contents=batch,
            config=types.EmbedContentConfig(
                task_type=task_type,
                output_dimensionality=settings.embedding_dimensions,
            ),
        )
        if not response.embeddings:
            raise RuntimeError("Gemini returned no embeddings")
        for item in response.embeddings:
            if not item.values:
                raise RuntimeError("Gemini returned an empty embedding vector")
            values = list(item.values)
            if settings.embedding_dimensions != 3072:
                values = _l2_normalize(values)
            vectors.append(values)

    return vectors


async def embed_query(text: str) -> list[float]:
    return (await embed_texts([text], task_type="RETRIEVAL_QUERY"))[0]
