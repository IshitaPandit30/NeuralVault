# NeuralVault — Local Privacy-First RAG Knowledge Base

NeuralVault is a complete full-stack project based on the MCA synopsis requirements. It lets users upload PDF, DOCX, Markdown, and TXT documents, then ask natural-language questions and receive grounded answers with source citations.

## Features

- FastAPI backend with Swagger docs
- React chat frontend
- Multi-format document upload: PDF, DOCX, TXT, MD
- Text extraction and recursive chunking
- Local embeddings using `all-MiniLM-L6-v2`
- Persistent ChromaDB vector store
- Hybrid retrieval: vector search + BM25 + Reciprocal Rank Fusion
- Local LLM answer generation through Ollama
- Source citation panel with filename, chunk index, score, and retrieved text
- Document listing and deletion
- Local-first architecture; no external API is used after models are downloaded

## Folder Structure

```text
neuralvault/
  backend/
    app/
      api/routes.py
      core/config.py
      models/schemas.py
      services/
        chunker.py
        document_loader.py
        embeddings.py
        llm.py
        retrieval.py
        vector_store.py
      main.py
    requirements.txt
  frontend/
    src/
      main.jsx
      style.css
      services/api.js
    package.json
  data/
    uploads/
    chroma/
  docs/
  scripts/
```

## Prerequisites

- Python 3.10+
- Node.js 18+
- Ollama installed locally

## Setup

### 1. Start Ollama and pull a model

```bash
ollama pull mistral
ollama serve
```

For low-RAM machines, use:

```bash
ollama pull phi3:mini
```

Then change `ollama_model` in `backend/app/core/config.py` from `mistral` to `phi3:mini`.

### 2. Run Backend

```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux/Mac
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend docs: http://localhost:8000/docs

### 3. Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:3000

## Main API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API and Ollama status |
| POST | `/api/documents/upload` | Upload PDF/DOCX/TXT/MD |
| GET | `/api/documents` | List uploaded documents |
| DELETE | `/api/documents/{document_id}` | Delete document and chunks |
| POST | `/api/query` | Ask a question |

## Query Flow

```text
Question
  → query embedding
  → ChromaDB vector search
  → BM25 keyword search
  → RRF fusion
  → context formatting
  → Ollama local LLM
  → answer + citations
```

## Ingestion Flow

```text
Upload
  → save file
  → extract text
  → normalize text
  → chunk text
  → generate embeddings
  → store chunks + metadata in ChromaDB
```

## Viva / Interview Explanation

NeuralVault is a local RAG-based knowledge base. It solves the problem of scattered engineering documentation by allowing developers to upload internal files and ask questions in natural language. The backend extracts text, chunks it, creates embeddings, stores them in ChromaDB, and retrieves relevant chunks using hybrid search. The answer is generated locally using Ollama, so private documents are not sent to external APIs.

## Notes

- First run may take time because sentence-transformers downloads the embedding model.
- Ollama must be running before asking questions.
- ChromaDB data persists in `data/chroma`.
