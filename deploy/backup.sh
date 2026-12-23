#!/usr/bin/env bash
# Copia de seguridad de la base de datos de un entorno. Uso: deploy/backup.sh [prod|test]
source "$(dirname "$0")/lib.sh"
clean_env "$(cd "$(dirname "$0")" && pwd)/$(basename "$0")" "$@"
env=${1:-prod}
case $env in
  prod) dest=$HOME/Code/prod/flonchis-finance/backups ;;
  test) dest=$HOME/Code/test/backups/flonchis-finance ;;
  *) die "uso: deploy/backup.sh [prod|test]" ;;
esac
docker inspect "flonchis-$env-backend-1" >/dev/null 2>&1 || die "el entorno $env no está en marcha"
f=$(backup_db "flonchis-$env-backend-1" "$dest" daily 30) || die "la copia falló"
echo "$(date -Iseconds) copia $env: $f"