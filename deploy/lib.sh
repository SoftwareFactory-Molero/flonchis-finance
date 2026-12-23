#!/usr/bin/env bash
# Funciones comunes del pipeline de FlonchisFinance (test/prod).
set -euo pipefail

# Los scripts de prod no deben heredar variables del entorno del usuario:
# se reejecutan solos con un entorno mínimo y los parámetros fijos del destino.
clean_env() {  # clean_env <script> <args…>
  if [[ -z ${FLONCHIS_CLEAN_ENV:-} ]]; then
    exec env -i HOME="$HOME" PATH="$PATH" LANG="${LANG:-en_US.UTF-8}" FLONCHIS_CLEAN_ENV=1 "$1" "${@:2}"
  fi
}

PROD_BACKEND_PORT=8111; PROD_FRONTEND_PORT=8092
TEST_BACKEND_PORT=8011; TEST_FRONTEND_PORT=8082

step() { printf '\n\033[1m▶ %s\033[0m\n' "$*"; }
ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
die()  { printf '\n\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# Lee VAR de un fichero .env sin cargar el resto en el entorno
envval() { grep -E "^$2=" "$1" | tail -1 | cut -d= -f2- | sed -e "s/^['\"]//" -e "s/['\"]$//"; }

dc() {  # dc <dir-con-docker-compose.yml> <args…>
  local dir=$1; shift
  docker compose --project-directory "$dir" -f "$dir/docker-compose.yml" "$@"
}

wait_healthy() {  # wait_healthy <contenedor> <segundos>
  local c=$1 t=${2:-90} s
  for ((i = 0; i < t; i += 2)); do
    s=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$c" 2>/dev/null || echo ausente)
    [[ $s == healthy ]] && return 0
    [[ $s == exited || $s == dead ]] && break
    sleep 2
  done
  docker logs --tail 25 "$c" 2>&1 | sed 's/^/    | /' >&2 || true
  return 1
}

# Pruebas de humo contra la app ya desplegada.
# Uso: smoke <puerto-frontend> <env> <versión> <fichero-env>
smoke() {
  local port=$1 env=$2 version=$3 envfile=$4 fail=0
  local secure base
  secure=$(envval "$envfile" COOKIE_SECURE)
  if [[ -n "${PUBLIC_URL:-}" && "$secure" == "true" ]]; then
    base="$PUBLIC_URL"
  else
    base="http://127.0.0.1:$port"
  fi
  local health index asset headers cookie email pass login_json code

  health=$(curl -fsS -m 10 "$base/health" || echo '{}')
  if python3 -c 'import json,sys; d=json.loads(sys.argv[1]); sys.exit(not (d.get("status")=="ok" and d.get("env")==sys.argv[2] and d.get("version")==sys.argv[3]))' "$health" "$env" "$version"; then
    ok "/health: ok, entorno=$env, versión=$version"
  else
    printf '  \033[31m✗ /health no coincide (env=%s version=%s): %s\033[0m\n' "$env" "$version" "$health" >&2
    fail=1
  fi

  index=$(curl -fsS -m 10 "$base/" || true)
  if [[ "$index" == *'id="root"'* ]]; then ok "la SPA se sirve"; else printf '  \033[31m✗ la SPA no se sirve\033[0m\n' >&2; fail=1; fi

  asset=$(grep -oE '/assets/[^"]+\.(js|css)' <<<"$index" | head -2 || true)
  if [[ -n "$asset" ]]; then
    local a ok_assets=1
    for a in $asset; do
      code=$(curl -s -o /dev/null -w '%{http_code}' -m 10 "$base$a" || true)
      [[ $code == 200 ]] || ok_assets=0
    done
    if [[ $ok_assets == 1 ]]; then ok "assets JS/CSS responden 200"; else printf '  \033[31m✗ un asset no responde 200\033[0m\n' >&2; fail=1; fi
  else
      printf '  \033[31m✗ no se encontraron assets en el index\033[0m\n' >&2
    fi

    headers=$(curl -fsSI "$base/" || true)
    for h in \
      "x-content-type-options: nosniff" \
      "x-frame-options: sameorigin" \
      "referrer-policy: strict-origin-when-cross-origin" \
      "strict-transport-security: max-age=" \
      "permissions-policy: accelerometer=" \
      "cross-origin-opener-policy: same-origin" \
      "cross-origin-resource-policy: same-origin" \
      "content-security-policy: default-src 'self'"; do
      if ! printf '%s\n' "$headers" | grep -qi "^${h}"; then
        printf '  \033[31m✗ falta header de seguridad: %s\033[0m\n' "$h" >&2
        fail=1
      fi
    done
    [[ $fail == 0 ]] && ok "headers de seguridad presentes"

    for path in /manifest.webmanifest /sw.js /icons/icon-192.png /icons/icon-512.png /icons/apple-touch-icon.png; do
      code=$(curl -s -o /dev/null -w '%{http_code}' -m 10 "$base$path" || true)
      [[ $code == 200 ]] || { printf '  \033[31m✗ %s devolvió %s\033[0m\n' "$path" "$code" >&2; fail=1; }
    done
    [[ $fail == 0 ]] && ok "manifest/SW/íconos PWA responden 200"

    code=$(curl -s -o /dev/null -w '%{http_code}' -m 10 "$base/no-existe" || true)
  [[ $code == 200 ]] && ok "ruta desconocida cae en la SPA" || { printf '  \033[31m✗ ruta desconocida devuelva %s (esperado 200)\033[0m\n' "$code" >&2; fail=1; }

  code=$(curl -s -o /dev/null -w '%{http_code}' -m 10 "$base/api/movements" || true)
  [[ $code == 401 ]] && ok "API protegida devuelve 401 sin sesión" || { printf '  \033[31m✗ /api/movements sin sesión devolvió %s (esperado 401)\033[0m\n' "$code" >&2; fail=1; }

  code=$(curl -s -o /dev/null -w '%{http_code}' -m 10 "$base/api/admin/users" || true)
  [[ $code == 401 ]] && ok "/api/admin/users sin sesión devuelve 401" || { printf '  \033[31m✗ /api/admin/users sin sesión devolvió %s\033[0m\n' "$code" >&2; fail=1; }

  code=$(curl -s -o /dev/null -w '%{http_code}' -m 10 "$base/api/ingest/template" || true)
  [[ $code == 200 ]] && ok "la plantilla CSV es accesible (200)" || { printf '  \033[31m✗ /api/ingest/template devolvió %s\033[0m\n' "$code" >&2; fail=1; }

  email=$(envval "$envfile" ADMIN_EMAIL)
  pass=$(envval "$envfile" ADMIN_PASSWORD)
  if [[ -z "$email" || -z "$pass" ]]; then
    printf '  \033[31m✗ el .env no tiene ADMIN_EMAIL/ADMIN_PASSWORD\033[0m\n' >&2
    return 1
  fi

  cookie=$(mktemp)
  login_json=$(ADMIN_EMAIL="$email" ADMIN_PASSWORD="$pass" python3 -c 'import json,os; print(json.dumps({"email": os.environ["ADMIN_EMAIL"], "password": os.environ["ADMIN_PASSWORD"]}))')
  code=$(curl -sS -c "$cookie" -o /tmp/flonchis-login.json -w '%{http_code}' \
    -X POST -H 'Content-Type: application/json' -d "$login_json" "$base/api/auth/login" || true)
  if [[ $code == 200 ]]; then
    ok "login del administrador (200)"
  else
    printf '  \033[31m✗ login del administrador devolvió %s: %s\033[0m\n' "$code" "$(cat /tmp/flonchis-login.json 2>/dev/null || true)" >&2
    fail=1
  fi

  if [[ $code == 200 ]]; then
    code=$(curl -sS -b "$cookie" -o /dev/null -w '%{http_code}' -m 10 "$base/api/auth/me" || true)
    [[ $code == 200 ]] && ok "/api/auth/me con sesión (200)" || { printf '  \033[31m✗ /api/auth/me con sesión devolvió %s\033[0m\n' "$code" >&2; fail=1; }

    code=$(curl -sS -b "$cookie" -o /dev/null -w '%{http_code}' -m 10 "$base/api/movements" || true)
    [[ $code == 200 ]] && ok "/api/movements con sesión (200)" || { printf '  \033[31m✗ /api/movements con sesión devolvió %s\033[0m\n' "$code" >&2; fail=1; }

    code=$(curl -sS -b "$cookie" -o /dev/null -w '%{http_code}' -m 10 -X POST "$base/api/auth/logout" || true)
    [[ $code == 200 ]] && ok "logout (200)" || { printf '  \033[31m✗ logout devolvió %s\033[0m\n' "$code" >&2; fail=1; }

    code=$(curl -sS -b "$cookie" -o /dev/null -w '%{http_code}' -m 10 "$base/api/auth/me" || true)
    [[ $code == 401 ]] && ok "sesión cerrada tras logout (401)" || { printf '  \033[31m✗ tras logout /api/auth/me devolvió %s\033[0m\n' "$code" >&2; fail=1; }
  fi

  rm -f "$cookie" /tmp/flonchis-login.json
  return $fail
}

# Copia consistente de la base de datos (API de backup de SQLite) -> fichero .db.gz
backup_db() {  # backup_db <contenedor-backend> <directorio-destino> <etiqueta> [conservar]
  local c=$1 dest=$2 label=$3 keep=${4:-30} f
  mkdir -p "$dest"; f="$dest/flonchis-$(date +%Y%m%d-%H%M%S)-$label.db"
  docker exec "$c" python -c "import sqlite3; s=sqlite3.connect('/app/data/data.db'); d=sqlite3.connect('/tmp/bk.db'); s.backup(d); d.close()" || return 1
  docker cp "$c:/tmp/bk.db" "$f" >/dev/null && docker exec "$c" rm -f /tmp/bk.db
  python3 -c "import sqlite3,sys; r=sqlite3.connect(sys.argv[1]).execute('pragma integrity_check').fetchone()[0]; sys.exit(r!='ok')" "$f" || { rm -f "$f"; return 1; }
  gzip -9 "$f"; chmod 600 "$f.gz"
  ls -1t "$dest"/flonchis-*.db.gz 2>/dev/null | tail -n +$((keep + 1)) | xargs -r rm -f
  echo "$f.gz"
}

# Ejecuta los tests pytest dentro de la imagen, sin tocar datos reales.
run_image_tests() {  # run_image_tests <imagen>
  local img=$1 t
  for t in $(docker run --rm --entrypoint sh "$img" -c 'ls tests/test_*.py'); do
    if docker run --rm -e PYTHONPATH=/app --entrypoint python "$img" -m pytest "$t" -q >/tmp/flonchis-test.out 2>&1; then
      ok "$t: $(tail -1 /tmp/flonchis-test.out)"
    else
      cat /tmp/flonchis-test.out >&2
      die "falló $t"
    fi
  done
}