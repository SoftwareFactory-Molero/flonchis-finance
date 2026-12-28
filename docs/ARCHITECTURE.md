# Arquitectura — Flonchis Finance

Última actualización: 2026-12-28

## Componentes

- **Frontend:** React + Vite + Tailwind/shadcn, consumiendo la API REST.
- **Backend:** FastAPI (Python 3.12), con rutas de auth, movimientos, categorías, ingesta, dashboard y admin.
- **Base de datos:** SQLite en `/app/data/data.db`, con migraciones al arranque.
- **IA opcional:** Ollama en `host.docker.internal:11434` para categorización asistida.
- **Servidor web:** Nginx sirviendo el frontend y proxy/estático según configuración; el backend expone la API.
- **Contenedores:** backend y frontend en Docker Compose; volumen de datos; entornos test/prod separados.

## Flujo principal

1. El usuario entra con usuario/contraseña y sesión.
2. Selecciona cuenta (admin puede ver todas).
3. Consulta/mueve movimientos o sube CSV.
4. La ingesta parsea, deduplica y escribe en SQLite.
5. Las reglas/asignaciones deterministas categorizan; lo que quede puede ir a Ollama.
6. El dashboard consulta agregaciones y devuelve datos al frontend.
7. El watcher detecta nuevos CSV en la carpeta de imports y reprocessa.

## Datos

- Entidades principales: usuarios, cuentas, movimientos, categorías, reglas y tablas de soporte.
- Migraciones: esquema aplicado al arranque; deben ser compatibles hacia atrás para permitir rollback de código.
- Backup: copia del SQLite consistente; restore reemplaza el archivo con la aplicación detenida o con cuidado de bloqueos.
- No guardar secretos en la BD ni en el repositorio.

## API (resumen)

- `/api/auth/*`: login, logout, usuario actual.
- `/api/movements/*`: listado, creación, edición, borrado y categoría.
- `/api/dashboard/*`: resumen, meses y series por categoría.
- `/api/categories/*`: categorías, reglas, no clasificados y reclasificación.
- `/api/ingest/*`: plantilla y carga de CSV.
- `/api/admin/*`: usuarios y cuentas.

Los detalles exactos están en la OpenAPI (`/docs`) y en los controladores.

## Despliegue

- Compose único para test/prod con `ENV_NAME`, `APP_VERSION` y `ENV_FILE`.
- Imágenes `flonchis-<env>-backend/frontend:<version>`; prod sin `latest`.
- Puertos test `8082/8011`, prod `8092/8111` por defecto, solo `127.0.0.1`.
- Volumen `flonchis-<env>_data`; `.env` de prod fuera del repo con `600`.
- Pipeline: test → verificación de contenido → merge/tag → release → smoke; rollback automático si falla.
- Backups antes de release y programados en prod.

## Seguridad y operación

- Contraseñas hasheadas; JWT/sesión; panel admin restringido.
- Secretos en `.env`, nunca en el repo.
- Health check del backend; el frontend espera que esté sano.
- Logs por contenedor; monitorización básica con health y backups.
- Restricción de red: solo loopback; acceso público por proxy/Cloudflare si aplica.