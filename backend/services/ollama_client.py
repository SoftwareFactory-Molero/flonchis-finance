"""Cliente HTTP para Ollama local."""

import httpx
import os
from services.constants import CATEGORIES, OLLAMA_URL, SYSTEM_PROMPT

# Modelos disponibles en el host, ordenados por velocidad
MODELS = ["llama3.1:8b-instruct-q8_0", "qwen3:32b", "qwen2.5:32b"]

def _get_model() -> str:
    """Devuelve el primer modelo disponible."""
    return MODELS[0]  # llama3.1:8b es más rápido

def classify_batch(movements) -> str:
    """Envía un movimiento a Ollama y devuelve la categoría."""
    if not movements:
        return "No clasificado"

    m = movements[0]
    # Prompt más específico para clasificación
    prompt = (
        f"Clasifica este movimiento bancario en EXACTAMENTE UNA de estas categorías:\n"
        f"{', '.join(CATEGORIES)}\n\n"
        f"Movimiento: {m.description}\n"
        f"Importe: {m.amount}\n\n"
        f"Responde SOLO con el nombre de la categoría, sin explicaciones."
    )

    model = _get_model()
    
    try:
        with httpx.Client(timeout=60) as client:
            response = client.post(
                f"{OLLAMA_URL}/api/generate",
                json={
                    "model": model,
                    "prompt": prompt,
                    "stream": False,
                }
            )
            response.raise_for_status()
            result = response.json()
            response_text = result.get("response", "").strip()
            
            # Buscar coincidencia exacta o parcial
            response_lower = response_text.lower()
            for cat in CATEGORIES:
                if cat.lower() in response_lower:
                    return cat
            
            # Si no hay coincidencia, devolver el primer token válido
            return "No clasificado"
    except Exception as e:
        return "No clasificado"
