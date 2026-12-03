# FlonchisFinance

Gestor personal de gastos e ingresos — 100% local, FastAPI + React + Docker.

## Quick Start

```bash
# Arrancar todo
docker compose up --build

# Backend: http://localhost:8000
# Frontend: http://localhost:8000 (nginx sirve ambos)
# API docs: http://localhost:8000/docs
```

## Ingesta CSV

Coloca tus extractos bancarios (`.csv`) en `./data/imports/`:
- Separador: `;`
- Decimal: `,`
- Fecha: `DD/MM/YYYY`
- Gastos en negativo

El watcher los detecta automáticamente, parsea, deduplica y categoriza.

## Requisitos

- Docker + Docker Compose
- Ollama instalado localmente en `host.docker.internal:11434` (opcional, para IA)

## Estructura

- `backend/` — FastAPI (movimientos, dashboard, reglas, watchdog)
- `frontend/` — React + Vite + Tailwind + Recharts
- `docs/` — PRD y arquitectura
