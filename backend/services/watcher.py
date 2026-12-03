"""Monitor de carpeta con Watchdog."""

import os
import time
import logging
from pathlib import Path
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from database import SessionLocal
from services.csv_parser import parse_csv_file
from services.categorizer import ingest_csv

logger = logging.getLogger(__name__)
IMPORT_DIR = Path("/data/imports")

class CSVHandler(FileSystemEventHandler):
    def on_created(self, event):
        if event.is_directory:
            return
        filepath = Path(event.src_path)
        if filepath.suffix != ".csv":
            return
        logger.info(f"New CSV detected: {filepath}")
        self._process_file(filepath)

    def _process_file(self, filepath: Path):
        try:
            db = SessionLocal()
            movements = parse_csv_file(str(filepath))
            if not movements:
                logger.warning(f"No movements parsed from {filepath}")
                return

            result = ingest_csv(db, movements)
            logger.info(f"Ingested: {result}")

            # Rename processed
            processed_path = filepath.with_suffix(".processed")
            filepath.rename(processed_path)
            db.close()
        except Exception as e:
            logger.error(f"Error processing {filepath}: {e}")

def start_watcher():
    """Inicia el watcher en background."""
    IMPORT_DIR.mkdir(parents=True, exist_ok=True)
    event_handler = CSVHandler()
    observer = Observer()
    observer.schedule(event_handler, str(IMPORT_DIR), recursive=False)
    observer.start()
    logger.info(f"Watcher started on {IMPORT_DIR}")
    return observer
