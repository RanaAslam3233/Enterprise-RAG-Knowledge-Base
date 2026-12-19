"""Grounded answer generation with Gemini token streaming."""

from collections.abc import AsyncGenerator

from google.genai import types

from app.config import get_settings
from app.rag.gemini_client import get_gemini_client
from app.rag.prompts import SYSTEM_PROMPT, format_context
from app.rag.retriever import RetrievedChunk


def _to_gemini_contents(question: str, history: list[dict]) -> list[types.Content]:
    contents: list[types.Content] = []
    for turn in history:
        role = "user" if turn.get("role") == "user" else "model"
        contents.append(
            types.Content(role=role, parts=[types.Part.from_text(text=turn["content"])])
        )
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=question)]))
    return contents


async def stream_answer(
    question: str,
    chunks: list[RetrievedChunk],
    history: list[dict],
) -> AsyncGenerator[str, None]:
    """Stream the LLM answer grounded in the retrieved chunks.

    `history` is a list of {"role", "content"} dicts for prior turns
    (most recent turns only; the current question is passed separately).
    """
    settings = get_settings()
    client = get_gemini_client()

    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_PROMPT.format(context=format_context(chunks)),
        temperature=0,
    )

    stream = await client.aio.models.generate_content_stream(
        model=settings.gemini_model,
        contents=_to_gemini_contents(question, history),
        config=config,
    )
    async for event in stream:
        text = getattr(event, "text", None)
        if text:
            yield text
