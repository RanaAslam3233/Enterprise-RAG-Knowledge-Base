from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_session
from app.models import Document
from app.rag.ingest import ingest_document
from app.schemas import DocumentOut

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.post("", response_model=DocumentOut, status_code=201)
async def upload_document(
    file: UploadFile,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_session),
):
    settings = get_settings()
    if not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    contents = await file.read()
    if len(contents) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"File exceeds {settings.max_upload_mb} MB limit.")
    if not contents.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="File does not appear to be a valid PDF.")

    document = Document(
        filename=file.filename or "document.pdf",
        title=Path(file.filename or "document.pdf")
        .stem.replace("_", " ")
        .replace("-", " ")
        .strip()
        or (file.filename or "document"),
    )
    session.add(document)
    await session.commit()
    await session.refresh(document)

    # Prefer in-memory bytes: Vercel's filesystem is read-only outside /tmp, and
    # BackgroundTasks are unreliable after the response on serverless.
    if settings.is_serverless:
        await ingest_document(document.id, pdf_bytes=contents)
        await session.refresh(document)
    else:
        background_tasks.add_task(ingest_document, document.id, pdf_bytes=contents)

    return document


@router.get("", response_model=list[DocumentOut])
async def list_documents(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(Document).order_by(Document.created_at.desc()))
    return result.scalars().all()


@router.get("/{document_id}", response_model=DocumentOut)
async def get_document(document_id: str, session: AsyncSession = Depends(get_session)):
    document = await session.get(Document, document_id)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found.")
    return document


@router.delete("/{document_id}", status_code=204)
async def delete_document(document_id: str, session: AsyncSession = Depends(get_session)):
    document = await session.get(Document, document_id)
    if not document:
        raise HTTPException(status_code=404, detail="Document not found.")
    await session.delete(document)
    await session.commit()

    # Best-effort cleanup of any leftover temp files (local /tmp or data/uploads).
    settings = get_settings()
    upload_dir = Path(settings.upload_dir)
    if upload_dir.exists():
        for path in upload_dir.glob(f"{document_id}-*.pdf"):
            path.unlink(missing_ok=True)
