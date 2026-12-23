# Despliegue de FlonchisFinance

Dos entornos en el mismo MacMini, con el mismo mecanismo (imágenes Docker, sin montar código):

| | Test | Producción |
|---|---|---|
| URL | https://flonchis-finance-test.molero.org | https://flonchis-finance.molero.org |
| Carpeta | `~/Code/test/flonchis-finance` (clon de trabajo) | `~/Code/prod/flonchis-finance` (versiones exportadas) |
| Puertos (solo 127.0.0.1) | web 8082 · API 8011 | web 8092 · API 8111 |
| Proyecto/volumen Docker | `flonchis-test` / `flonchis-test_data` | `flonchis-prod` / `flonchis-prod_data` |
| Se despliega | lo que haya en el árbol de trabajo | solo una etiqueta `vX.Y.Z` de `main` |
| Secretos | `.env` del repo | `~/Code/prod/flonchis-finance/.env` |

## Flujo de una versión nueva

1. Trabaja en una rama y haz commits.
2. `deploy/test.sh` → construye, pasa los tests pytest dentro de la imagen, copia la BD, despliega en test y ejecuta pruebas de humo.
   Con el árbol limpio y todo en verde, el contenido queda **marcado como verificado** (`~/Code/test/.verified/flonchis-finance/`).
3. PR y merge a `main` sin cambiar el contenido (fast-forward o squash: se verifica el contenido, no el commit).
4. `git tag vX.Y.Z && git push --tags`.
5. `deploy/release.sh vX.Y.Z` → comprueba que la etiqueta está en `origin/main` **y** que su contenido pasó por test; exporta la versión, copia la BD, construye, ejecuta tests, despliega, hace pruebas de humo y **si algo falla vuelve solo a la versión anterior** (y restaura la copia de la BD).

## Primera vez / sembrar datos

Los volúmenes `flonchis-test_data` y `flonchis-prod_data` empiezan vacíos. Para partir de los datos actuales (21 movimientos, antes de la limpieza de migración), copia una copia consistente del viejo `data.db` y ajusta el dueño a UID 10001 (usuario `app` del backend):

```bash
# Copia consistente desde el contenedor antiguo, si aún existe:
docker exec flonchis-finance-backend-1 python -c \
  "import sqlite3; s=sqlite3.connect('/app/data/data.db'); d=sqlite3.connect('/tmp/bk.db'); s.backup(d); d.close()"
docker cp flonchis-finance-backend-1:/tmp/bk.db ./old-data.db

# Por entorno (test/prod):
for env in test prod; do
  docker volume create flonchis-${env}_data >/dev/null
  docker run --rm -v flonchis-${env}_data:/d -v "$PWD/old-data.db:/b.db:ro" alpine \
    sh -c 'cp /b.db /d/data.db && chown 10001:10001 /d/data.db'
done
```

La primera arranque ejecuta la migración: añade `account_id`, asigna los movimientos huérfanos a “Cuenta principal”, repara hashes y elimina el duplicado legacy (MERCADONA id=1/id=2), y crea el administrador desde `ADMIN_EMAIL`/`ADMIN_PASSWORD`.

## Secretos

Copia `.env.example` a `.env` (test) y a `~/Code/prod/flonchis-finance/.env` (prod), y pon permisos 600:

```bash
cp .env.example .env && chmod 600 .env
mkdir -p "$HOME/Code/prod/flonchis-finance"
cp .env.example "$HOME/Code/prod/flonchis-finance/.env"
chmod 600 "$HOME/Code/prod/flonchis-finance/.env"
```

Usa contraseñas distintas en test y prod, y un `ADMIN_EMAIL` real. Los scripts exigen `.env` con permisos 600 en prod.

## Operación

- Volver atrás: `deploy/rollback.sh [vX.Y.Z]` (no toca datos).
- Copia de la BD: `deploy/backup.sh prod|test` (prod, además, a diario a las 04:30 con launchd; se guardan 30).
- Restaurar: `deploy/restore.sh <copia.db.gz>` (pide confirmación y guarda antes el estado actual).
- Historial: `~/Code/prod/flonchis-finance/releases.log`. Versión desplegada: `curl localhost:8092/health`.

## Reglas para no romper producción

- Las migraciones de base de datos deben ser **compatibles hacia atrás** (añadir, no borrar ni renombrar), porque el rollback del código no deshace el esquema. Si no lo son, el rollback debe acompañarse de `restore.sh`.
- Nada se edita en `~/Code/prod`: solo lo escribe `release.sh`.
- Cambiar secretos de prod = editar su `.env` y volver a ejecutar el despliegue (o `rollback.sh` a la misma versión no basta: hace falta recrear el contenedor).
- El smoke comprueba `/health`, la SPA, assets, 401 sin sesión en `/api/movements` y `/api/admin/users`, la plantilla CSV, login del admin, `/api/auth/me`, `/api/movements` con sesión, logout y que la sesión queda cerrada.

## Cloudflare

El túnel `scriba` necesita dos hostnames más (además de `aod`/`aod-test`):

```
flonchis-finance-test.molero.org → http://127.0.0.1:8082
flonchis-finance.molero.org     → http://127.0.0.1:8092
```

Crear los DNS CNAME con `cloudflared tunnel route dns scriba <hostname>` y reiniciar el servicio `cloudflared`.