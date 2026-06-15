from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, File, UploadFile, HTTPException
from app.core.config import settings
from app.models.schemas import QueryRequest, QueryResponse, DocumentInfo, Source, HealthResponse
from app.services.document_loader import SUPPORTED_EXTENSIONS, extract_text, normalize_text
from app.services.chunker import chunk_text
from app.services.vector_store import add_chunks, list_documents, delete_document
from app.services.retrieval import hybrid_search
from app.services.llm import generate_answer, check_ollama

router = APIRouter()

@router.get("/health", response_model=HealthResponse)
async def health():
    ok = await check_ollama()
    return HealthResponse(api="ok", ollama="connected" if ok else "offline", model=settings.ollama_model)

@router.post("/documents/upload", response_model=DocumentInfo)
async def upload_document(file: UploadFile = File(...)):
    ext = Path(file.filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type. Allowed: {sorted(SUPPORTED_EXTENSIONS)}")

    document_id = str(uuid4())
    safe_name = Path(file.filename).name
    stored_path = settings.uploads_dir / f"{document_id}_{safe_name}"
    content = await file.read()
    stored_path.write_bytes(content)

    try:
        text = normalize_text(extract_text(stored_path))
        chunks = chunk_text(text, settings.chunk_size, settings.chunk_overlap)
        count = add_chunks(document_id, safe_name, chunks)
    except Exception as exc:
        stored_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=str(exc))

    return DocumentInfo(document_id=document_id, filename=safe_name, chunk_count=count)

@router.get("/documents", response_model=list[DocumentInfo])
async def documents():
    return [DocumentInfo(**doc) for doc in list_documents()]

@router.delete("/documents/{document_id}")
async def remove_document(document_id: str):
    deleted = delete_document(document_id)
    for p in settings.uploads_dir.glob(f"{document_id}_*"):
        p.unlink(missing_ok=True)
    return {"document_id": document_id, "deleted_chunks": deleted}

@router.post("/query", response_model=QueryResponse)
async def query(req: QueryRequest):
    chunks = hybrid_search(req.question, req.top_k)
    answer = await generate_answer(req.question, chunks)
    sources = [
        Source(
            document_id=c["metadata"]["document_id"],
            filename=c["metadata"]["filename"],
            chunk_index=c["metadata"]["chunk_index"],
            score=round(float(c["score"]), 6),
            text=c["text"],
        )
        for c in chunks
    ]
    return QueryResponse(answer=answer, sources=sources)
