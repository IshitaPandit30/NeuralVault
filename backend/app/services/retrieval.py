import re
from rank_bm25 import BM25Okapi
from app.core.config import settings
from app.services.vector_store import all_chunks, vector_search

def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-zA-Z0-9_./:-]+", text.lower())

def bm25_search(question: str, limit: int = 10) -> list[dict]:
    docs = all_chunks()
    if not docs:
        return []
    corpus = [tokenize(d["text"]) for d in docs]
    bm25 = BM25Okapi(corpus)
    scores = bm25.get_scores(tokenize(question))
    ranked = sorted(zip(docs, scores), key=lambda x: x[1], reverse=True)[:limit]
    return [{**doc, "bm25_score": float(score)} for doc, score in ranked if score > 0]

def reciprocal_rank_fusion(lists: list[list[dict]], top_k: int) -> list[dict]:
    fused = {}
    for ranked in lists:
        for rank, item in enumerate(ranked, start=1):
            key = item["id"]
            if key not in fused:
                fused[key] = {**item, "score": 0.0}
            fused[key]["score"] += 1 / (settings.rrf_k + rank)
    return sorted(fused.values(), key=lambda x: x["score"], reverse=True)[:top_k]

def hybrid_search(question: str, top_k: int | None = None) -> list[dict]:
    k = top_k or settings.top_k
    vector = vector_search(question, n_results=max(10, k * 3))
    keyword = bm25_search(question, limit=max(10, k * 3))
    return reciprocal_rank_fusion([vector, keyword], k)
