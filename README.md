# FlonchisFinance

Gestor personal de gastos e ingresos — 100% local, FastAPI + React + Docker.

## Quick Start

```bash
# Copiar la configuración y ajustar credenciales/puertos
cp .env.example .env

# Arrancar todo (usa los puertos de .env; por defecto test: 8082/8011)
docker compose up --build

# Frontend/API: http://localhost:8082
# API docs: http://localhost:8082/docs
```

Para desplegar en test/prod con backups, smoke y rollback, usa `./deploy/test.sh` y `./deploy/release.sh vX.Y.Z`. Detalles en `deploy/README.md`.

## Login, usuarios y cuentas

- Sin auto-registro: solo un administrador crea, edita y borra usuarios desde el panel **Admin**.
- Cada usuario puede tener una o varias cuentas; solo ve y edita las cuentas asignadas.
- El administrador puede acceder a todas las cuentas y usar "Todas las cuentas".
- Al iniciar sesión se elige la cuenta (o "Todas" para el admin) y el dashboard/importaciones se filtran por ella.

## Despliegue test/prod

El pipeline imita el de Disco del Día:

- Imágenes versionadas, volumen por entorno y puertos en `127.0.0.1` (test 8082/8011, prod 8092/8111 por defecto).
- `./deploy/test.sh`: build, tests dentro de la imagen, backup, despliegue, `/health` con versión y smoke (SPA, assets, login/logout, 401). Marca el commit como "verificado en test" si el árbol está limpio.
- `./deploy/release.sh vX.Y.Z`: exige tag en `origin/main` y la marca de verificación; exporta la versión, backup, despliegue, smoke y registra rollback/últimas versiones.
- Migraciones al arrancar; no hay migraciones versionadas fuera del esquema inicial, así que los cambios de esquema deben ser compatibles hacia atrás o se restaura la BD.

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

## Project

https://github.com/orgs/SoftwareFactory-Molero/projects/14

## Estructura

- `backend/` — FastAPI (movimientos, dashboard, reglas, watchdog)
- `frontend/` — React + Vite + Tailwind + Recharts
- `docs/` — [PRD](docs/PRD.md) y [arquitectura](docs/ARCHITECTURE.md)
