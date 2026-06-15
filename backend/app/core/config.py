from pydantic_settings import BaseSettings
from pathlib import Path

class Settings(BaseSettings):
    app_name: str = "NeuralVault"
    uploads_dir: Path = Path("../data/uploads")
    chroma_dir: Path = Path("../data/chroma")
    collection_name: str = "neuralvault_docs"
    embedding_model: str = "all-MiniLM-L6-v2"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "phi3:mini"
    chunk_size: int = 1000 #reduced the chunk size, overlap and top k as the machine is having 8GB RAM
    chunk_overlap: int = 100
    top_k: int = 3
    rrf_k: int = 60

settings = Settings()
settings.uploads_dir.mkdir(parents=True, exist_ok=True)
settings.chroma_dir.mkdir(parents=True, exist_ok=True)
