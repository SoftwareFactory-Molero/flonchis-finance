# PRD — Flonchis Finance

Estado: **producción (v0.1.1)** + rediseño UI/UX en curso.  
Última actualización: 2026-12-28

## Objetivo

Gestor personal de gastos e ingresos, 100% local, para registrar movimientos, ingestar extractos CSV, deduplicar, categorizar con reglas y una capa opcional de IA local, y consultar un dashboard útil sin depender de la nube.

## Usuarios

- **Administrador:** crea/edita/borra usuarios y cuentas; puede acceder a todas las cuentas.
- **Usuario:** gestiona sus movimientos y categorías en las cuentas asignadas; elige cuenta al entrar.
- **Uso personal:** una o varias cuentas en el mismo despliegue.

## Alcance

### Incluye

- Autenticación y administración de usuarios/cuentas.
- CRUD de movimientos y visibilidad por cuenta.
- Ingesta de CSV bancario con separador `;`, decimal coma y fechas `DD/MM/YYYY`.
- Deduplicación por hash y procesamiento idempotente.
- Categorías, reglas de categorización y reclasificación.
- Dashboard con resúmenes, gráficos y filtros.
- Watcher de imports y categorización híbrida: reglas deterministas + Ollama local para lo desconocido (opcional).
- Despliegue Docker test/prod, backups y migraciones.

### No incluye (por ahora)

- Sincronización bancaria automática o descargas directas.
- Multi-moneda; el flujo actual es EUR.
- Facturación, contabilidad formal o firmas.
- Hosting público multiusuario con alta autogenerada.

## Requisitos funcionales

- **RF1 — Auth:** login/logout, sesión, panel admin, creación/edición/borrado de usuarios y cuentas.
- **RF2 — Movimientos:** crear, editar, borrar y listar movimientos con filtros por cuenta/fecha/categoría.
- **RF3 — Ingesta CSV:** subir o vigilar CSV, parsear, deduplicar e informar resultados.
- **RF4 — Categorización:** asignar categorías con reglas, corregir manualmente y reclasificar lotes.
- **RF5 — Dashboard:** resúmenes, gráficos y KPIs por rango/categoría, con comparación cuando aplique.
- **RF6 — Operación:** migraciones al arranque, backup/restore y versiones desplegables.

## Requisitos no funcionales

- **Privacidad:** datos locales; la IA solo contacta con Ollama en `host.docker.internal:11434` si se usa.
- **Rendimiento:** usable con cientos/miles de movimientos; paginación y consultas acotadas.
- **Confiabilidad:** backups antes de cambios, migraciones compatibles hacia atrás y rollback de código.
- **UX:** responsive, accesible en lo esencial, sin pérdida de estado al filtrar.
- **Mantenibilidad:** tests de backend, CI y build de imágenes.

## Datos e integraciones

- SQLite en volumen (`/app/data/data.db`), con migraciones.
- CSV: `Fecha`, `Fecha valor`, `Movimiento`, `Mas datos`, `Importe`, `Saldo`; separador `;`, decimal coma, gastos negativos.
- Ollama opcional para categorización de conceptos no resueltos por reglas.

## Despliegue y operación

- Test/prod con imágenes versionadas, volúmenes separados y puertos en `127.0.0.1`.
- `deploy/test.sh` y `deploy/release.sh`; backup/restore/rollback en `deploy/`.
- Migraciones compatibles hacia atrás; si no, rollback + restore.
- Backups programados en prod y copias antes de release.

## Estado

- Prod `v0.1.1`, test `test-167ead4`.
- Pendiente de foco: rediseño UI/UX con shadcn/ui y mejoras operativas.
- Ver Project GitHub para tareas e ideas actuales.