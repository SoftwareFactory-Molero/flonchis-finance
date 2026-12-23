#!/usr/bin/env bash
# Restaura la base de datos de TEST desde una copia. Pide confirmación y guarda antes el estado actual.
# Uso: deploy/restore-test.sh <fichero.db.gz>
source "$(dirname "$0")/lib.sh"
clean_env "$(cd "$(dirname "$0")" && pwd)/$(basename "$0")" "$@"
ROOT=$(cd "$(dirname "$0")/.." && pwd)
bk=${1:-}; [[ -f $bk ]] || die "uso: deploy/restore-test.sh <fichero.db.gz>  (copias en $ROOT/backups/flonchis-finance)"

export ENV_NAME=test BACKEND_PORT=$TEST_BACKEND_PORT FRONTEND_PORT=$TEST_FRONTEND_PORT ENV_FILE=$ROOT/.env APP_VERSION="test-$(git -C "$ROOT" rev-parse --short HEAD)"
C=flonchis-test-backend-1
VOL=flonchis-test_data

step "Guardando el estado actual de test"
ok "$(backup_db "$C" "$ROOT/backups/flonchis-finance" pre-restore-test 30)"

step "Deteniendo backend"
dc "$ROOT" stop backend >/dev/null

step "Restaurando $bk"
docker run --rm -v "$VOL":/d -v "$(cd "$(dirname "$bk")" && pwd)/$(basename "$bk")":/b.gz:ro \
  alpine sh -c 'gunzip -c /b.gz > /d/data.db && rm -f /d/data.db-wal /d/data.db-shm && chown 10001:10001 /d/data.db' \
  || die "no se pudo restaurar la base de datos"

step "Arrancando backend"
dc "$ROOT" up -d backend >/dev/null
wait_healthy "$C" 90 || die "el backend no arrancó tras restaurar"

version=$(curl -fsS "http://127.0.0.1:$TEST_FRONTEND_PORT/health" | python3 -c 'import json,sys; print(json.load(sys.stdin)["version"])' 2>/dev/null || true)
[[ -n $version ]] || die "no se pudo leer la versión del backend"
smoke "$TEST_FRONTEND_PORT" test "$version" "$ROOT/.env" || die "las pruebas de humo fallaron tras restaurar"

tmp=$(mktemp /tmp/flonchis-restore.XXXXXX)
trap 'rm -f "$tmp"' EXIT
gzip -dc "$bk" > "$tmp"
backup_count=$(python3 - "$tmp" <<'PY'
import sqlite3
import sys

con = sqlite3.connect(sys.argv[1])
for (table,) in con.execute("select name from sqlite_master where type='table' and name not like 'sqlite_%'").fetchall():
    columns = [row[1] for row in con.execute(f'pragma table_info("{table}")')]
    if "amount" in columns and "date" in columns:
        print(con.execute(f'select count(*) from "{table}"').fetchone()[0])
        break
else:
    print(0)
PY
)

cookie=$(mktemp)
trap 'rm -f "$tmp" "$cookie"' EXIT
email=$(envval "$ROOT/.env" ADMIN_EMAIL)
pass=$(envval "$ROOT/.env" ADMIN_PASSWORD)
login_json=$(ADMIN_EMAIL="$email" ADMIN_PASSWORD="$pass" python3 -c 'import json,os; print(json.dumps({"email": os.environ["ADMIN_EMAIL"], "password": os.environ["ADMIN_PASSWORD"]}))')
code=$(curl -sS -c "$cookie" -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d "$login_json" "http://127.0.0.1:$TEST_FRONTEND_PORT/api/auth/login" || true)
[[ $code == 200 ]] || die "login de verificación falló ($code)"
api_total=$(curl -sS -b "$cookie" -D - -o /dev/null "http://127.0.0.1:$TEST_FRONTEND_PORT/api/movements?page_size=1" | awk 'BEGIN{IGNORECASE=1} /^x-total-count:/ {gsub(/\r/, ""); print $2}')
rm -f "$cookie"

printf '\n\033[32m✔ Restauración completada: backup=%s movimientos, API=%s movimientos, smoke OK\033[0m\n' "$backup_count" "${api_total:-?}"