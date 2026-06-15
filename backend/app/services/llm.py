import httpx
from app.core.config import settings
MAX_CHUNKS = 3

SYSTEM_PROMPT = """
You are NeuralVault.

Answer ONLY using the supplied context.
If the answer is not present, reply:
"I could not find this in the uploaded documents."

Keep the answer under 150 words.
Reference sources like [Source 1].
Do not use outside knowledge.
"""

async def check_ollama() -> bool:
    try:
        async with httpx.AsyncClient(timeout=2) as client:
            response = await client.get(f"{settings.ollama_base_url}/api/tags")
            return response.status_code == 200
    except Exception:
        return False

async def generate_answer(question: str, chunks: list[dict]) -> str:
    if not chunks:
        return "I could not find this in the uploaded documents."

    context = "\n\n".join(
        f"[Source {i+1}] {c['metadata']['filename']} | Chunk {c['metadata']['chunk_index']}\n{c['text'][:800]}"
        for i, c in enumerate(chunks[:MAX_CHUNKS])
    )
    print("Context length:", len(context))
    print("Chunks sent:", min(len(chunks), 3))
    payload = {
        "model": settings.ollama_model,
        "stream": False,
        "options": {
            "temperature": 0.1,
            "num_predict": 256
        },
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": f"Context:\n{context}\n\nQuestion: {question}"
            },
        ],
    }
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(connect=10.0, read=600.0, write=60.0, pool=60.0)) as client:
            response = await client.post(f"{settings.ollama_base_url}/api/chat", json=payload)
            response.raise_for_status()
            return response.json()["message"]["content"]
    except Exception as exc:
        return (
            "Ollama error: "
            f"{type(exc).__name__}: {repr(exc)}"
        )
