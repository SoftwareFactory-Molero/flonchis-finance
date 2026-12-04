"""Entry point — FastAPI app + Watchdog background thread."""

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import Base, engine
from services.watcher import start_watcher

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create tables and start watchdog on startup."""
    Base.metadata.create_all(bind=engine)

    # Seed default categories
    from database import SessionLocal
    db = SessionLocal()
    default_categories = [
        "Salario/Nómina", "Freelance", "Intereses", "Dividendos",
        "Supermercado", "Restauración", "Delivery", "Cafeterías",
        "Gasolina/Combustible", "Transporte público", "Parking", "Peajes",
        "Alquiler/Hipoteca", "Electricidad", "Agua", "Internet",
        "Farmacia", "Gimnasio", "Cine/Teatro", "Streaming",
        "Ropa/Zapatos", "Electrónica", "Educación/Cursos",
        "Transferencias (entrada)", "Transferencias (salida)",
    ]
    try:
        from models.base import CategoryModel
        for name in default_categories:
            existing = db.query(CategoryModel).filter(CategoryModel.name == name).first()
            if not existing:
                db.add(CategoryModel(name=name))
        db.commit()
    finally:
        db.close()

    import threading
    t = threading.Thread(target=start_watcher, daemon=True)
    t.start()
    yield

app = FastAPI(title="FlonchisFinance", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Import routes AFTER app creation to avoid circular imports
from api.routes.movements import router as movements_router
from api.routes.dashboard import router as dashboard_router
from api.routes.categories import router as categories_router
from api.routes.ingest import router as ingest_router

app.include_router(movements_router)
app.include_router(dashboard_router)
app.include_router(categories_router)
app.include_router(ingest_router)

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "flonchis-finance"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
