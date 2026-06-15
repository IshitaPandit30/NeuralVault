from pydantic import BaseModel
from typing import List, Optional

class Source(BaseModel):
    document_id: str
    filename: str
    chunk_index: int
    score: float
    text: str

class QueryRequest(BaseModel):
    question: str
    top_k: Optional[int] = None

class QueryResponse(BaseModel):
    answer: str
    sources: List[Source]

class DocumentInfo(BaseModel):
    document_id: str
    filename: str
    chunk_count: int

class HealthResponse(BaseModel):
    api: str
    ollama: str
    model: str
