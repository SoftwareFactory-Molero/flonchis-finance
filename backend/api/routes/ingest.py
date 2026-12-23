"""Endpoint de ingest CSV."""

from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends, Form
from sqlalchemy.orm import Session

from database import get_db
from api.schemas import IngestResult
from api.security import get_current_user
from models.base import UserModel
from services.csv_parser import parse_csv_string
from services.categorizer import ingest_csv
from services.access import ensure_account_access

router = APIRouter(prefix="/api/ingest", tags=["ingest"])

# Carpeta para plantillas
TEMPLATE_DIR = Path(__file__).parent.parent / "templates"
TEMPLATE_DIR.mkdir(exist_ok=True)

# Template CSV con headers
CSV_TEMPLATE_HEADER = "Fecha;Fecha valor;Movimiento;Mas datos;Importe;Saldo\n"


@router.get("/template")
def download_template():
    """Devuelve un CSV plantilla con los headers esperados."""
    return CSV_TEMPLATE_HEADER


@router.post("", response_model=IngestResult)
def upload_csv(
    file: UploadFile = File(...),
    account_id: int = Form(...),
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IngestResult:
    """Ingesta un CSV desde upload multipart/form-data en una cuenta del usuario."""
    ensure_account_access(db, current_user, account_id)

    # Validate file
    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(400, "Solo se permiten archivos .csv")

    # Read file content
    try:
        content = file.file.read().decode("utf-8")
    except Exception as e:
        raise HTTPException(400, f"Error leyendo archivo: {e}")

    if not content.strip():
        raise HTTPException(400, "El archivo está vacío")

    # Parse
    try:
        movements = parse_csv_string(content)
    except Exception as e:
        raise HTTPException(400, f"Error parseando CSV: {e}")

    if not movements:
        raise HTTPException(400, "No se encontraron movimientos válidos en el CSV")

    # Ingest
    try:
        result = ingest_csv(db, movements, account_id)
    except Exception as e:
        raise HTTPException(500, f"Error en ingest: {e}")

    db.commit()

    return IngestResult(
        inserted=result["inserted"],
        skipped_duplicates=result["skipped_duplicates"],
        categorized=result["categorized"],
        errors=0,
    )
