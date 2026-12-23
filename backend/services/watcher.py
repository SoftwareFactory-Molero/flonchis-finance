"""Monitor de carpeta con Watchdog."""

import os
import logging
from pathlib import Path
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from database import SessionLocal
from models.base import AccountModel
from services.csv_parser import parse_csv_file
from services.categorizer import ingest_csv

logger = logging.getLogger(__name__)
IMPORT_DIR = Path(os.getenv("IMPORT_DIR") or "/data/imports")


class CSVHandler(FileSystemEventHandler):
    def on_created(self, event):
        if event.is_directory:
            return
        filepath = Path(event.src_path)
        if filepath.suffix != ".csv":
            return
        logger.info("New CSV detected: %s", filepath)
        self._process_file(filepath)

    def _process_file(self, filepath: Path):
        db = SessionLocal()
        try:
            movements = parse_csv_file(str(filepath))
            if not movements:
                logger.warning("No movements parsed from %s", filepath)
                return

            account_id = os.getenv("DEFAULT_ACCOUNT_ID")
            if account_id:
                account_id = int(account_id)
            else:
                account = db.query(AccountModel).order_by(AccountModel.id).first()
                if not account:
                    logger.warning("Sin cuentas; se omite %s", filepath)
                    return
                account_id = account.id

            result = ingest_csv(db, movements, account_id)
            logger.info("Ingested: %s", result)

            # Rename processed
            processed_path = filepath.with_suffix(".processed")
            filepath.rename(processed_path)
        except Exception as e:
            logger.error("Error processing %s: %s", filepath, e)
        finally:
            db.close()


def start_watcher():
    """Inicia el watcher en background."""
    IMPORT_DIR.mkdir(parents=True, exist_ok=True)
    event_handler = CSVHandler()
    observer = Observer()
    observer.schedule(event_handler, str(IMPORT_DIR), recursive=False)
    observer.start()
    logger.info("Watcher started on %s", IMPORT_DIR)
    return observer
