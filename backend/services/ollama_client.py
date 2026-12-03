"""Cliente HTTP para Ollama local."""

import httpx
import os
from services.categorizer import CATEGORIES

OLLAMA_URL = os.getenv("OLLAMA_BASE_URL", "http://host.docker.internal:11434")

SYSTEM_PROMPT = """Eres un categorizador financiero experto. Clasifica cada movimiento bancario
en EXACTAMENTE UNA de estas categorías. Responde solo con el nombre de la categoría.
"""

def classify_batch(movements) -> str:
    """Envía un movimiento a Ollama y devuelve la categoría."""
    if not movements:
        return "No clasificado"

    m = movements[0]
    prompt = f"Describe el movimiento: {m.description} (importe: {m.amount})"

    try:
        with httpx.Client(timeout=30) as client:
            response = client.post(
                f"{OLLAMA_URL}/api/chat",
                json={
                    "model": "llama3.2",
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": prompt},
                    ],
                    "stream": False,
                }
            )
            result = response.json()
            response_text = result.get("message", {}).get("content", "").strip()
            for cat in CATEGORIES:
                if cat.lower() in response_text.lower():
                    return cat
            return "No clasificado"
    except Exception:
        return "No clasificado"
