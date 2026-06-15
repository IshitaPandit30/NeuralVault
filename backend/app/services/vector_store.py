import chromadb
from chromadb.config import Settings as ChromaSettings
from app.core.config import settings
from app.services.embeddings import embed_texts, embed_query

_client = chromadb.PersistentClient(
    path=str(settings.chroma_dir),
    settings=ChromaSettings(anonymized_telemetry=False),
)
_collection = _client.get_or_create_collection(
    name=settings.collection_name,
    metadata={"hnsw:space": "cosine"},
)

def add_chunks(document_id: str, filename: str, chunks: list[str]) -> int:
    if not chunks:
        return 0
    ids = [f"{document_id}:{i}" for i in range(len(chunks))]
    metadatas = [
        {"document_id": document_id, "filename": filename, "chunk_index": i}
        for i in range(len(chunks))
    ]
    embeddings = embed_texts(chunks)
    _collection.add(ids=ids, documents=chunks, metadatas=metadatas, embeddings=embeddings)
    return len(chunks)

def vector_search(question: str, n_results: int = 10) -> list[dict]:
    if _collection.count() == 0:
        return []
    result = _collection.query(query_embeddings=[embed_query(question)], n_results=n_results)
    rows = []
    for i, doc in enumerate(result.get("documents", [[]])[0]):
        meta = result["metadatas"][0][i]
        distance = result["distances"][0][i]
        rows.append({
            "id": result["ids"][0][i],
            "text": doc,
            "metadata": meta,
            "vector_score": 1 - float(distance),
        })
    return rows

def all_chunks() -> list[dict]:
    total = _collection.count()
    if total == 0:
        return []
    result = _collection.get(include=["documents", "metadatas"])
    return [
        {"id": result["ids"][i], "text": result["documents"][i], "metadata": result["metadatas"][i]}
        for i in range(len(result["ids"]))
    ]

def list_documents() -> list[dict]:
    docs = {}
    for item in all_chunks():
        meta = item["metadata"]
        doc_id = meta["document_id"]
        docs.setdefault(doc_id, {"document_id": doc_id, "filename": meta["filename"], "chunk_count": 0})
        docs[doc_id]["chunk_count"] += 1
    return list(docs.values())

def delete_document(document_id: str) -> int:
    items = _collection.get(where={"document_id": document_id})
    ids = items.get("ids", [])
    if ids:
        _collection.delete(ids=ids)
    return len(ids)
