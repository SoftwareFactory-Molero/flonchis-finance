"""Entry point — FastAPI app + Watchdog background thread."""

import os

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import Base, engine
from services.migrate import run_migrations
from services.watcher import start_watcher

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create tables and start watchdog on startup."""
    Base.metadata.create_all(bind=engine)
    run_migrations()

    # Seed default categories
    from database import SessionLocal
    from sqlalchemy import text
    db = SessionLocal()
    try:
        # Ensure color column exists
        result = db.execute(text("PRAGMA table_info(categories)"))
        columns = [row[1] for row in result.fetchall()]
        if 'color' not in columns:
            db.execute(text('ALTER TABLE categories ADD COLUMN color VARCHAR(7) DEFAULT "#6366f1"'))
            db.commit()
            print("Added missing 'color' column to categories table")
    finally:
        db.close()

    from database import SessionLocal
    db = SessionLocal()
    category_colors: dict[str, str] = {
        "Salario/Nómina": "#22c55e", "Freelance": "#10b981", "Intereses": "#34d399",
        "Dividendos": "#6ee7b7", "Supermercado": "#f59e0b", "Restauración": "#f97316",
        "Delivery": "#fb923c", "Cafeterías": "#d97706",
        "Gasolina/Combustible": "#ef4444", "Transporte público": "#f87171",
        "Parking": "#fca5a5", "Peajes": "#fecaca",
        "Alquiler/Hipoteca": "#8b5cf6", "Electricidad": "#a78bfa",
        "Agua": "#60a5fa", "Internet": "#3b82f6",
        "Farmacia": "#2dd4bf", "Gimnasio": "#14b8a6",
        "Cine/Teatro": "#e879f9", "Streaming": "#d946ef",
        "Ropa/Zapatos": "#ec4899", "Electrónica": "#8b5cf6",
        "Educación/Cursos": "#06b6d4",
        "Transferencias (entrada)": "#22c55e", "Transferencias (salida)": "#ef4444",
    }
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
                db.add(CategoryModel(name=name, color=category_colors.get(name, "#6366f1")))
            else:
                existing.color = category_colors.get(name, "#6366f1")
        db.commit()
    finally:
        db.close()

    import threading
    t = threading.Thread(target=start_watcher, daemon=True)
    t.start()
    yield

app = FastAPI(title="FlonchisFinance", lifespan=lifespan)

origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]
if origins:
    # La app se sirve en el mismo origen (nginx/Vite proxy), así que por
    # defecto no se necesita CORS. Solo si se consume desde otro origen.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Import routes AFTER app creation to avoid circular imports
from api.routes.movements import router as movements_router
from api.routes.dashboard import router as dashboard_router
from api.routes.categories import router as categories_router
from api.routes.ingest import router as ingest_router
from api.routes.auth import router as auth_router
from api.routes.admin import router as admin_router

app.include_router(movements_router)
app.include_router(dashboard_router)
app.include_router(categories_router)
app.include_router(ingest_router)
app.include_router(auth_router)
app.include_router(admin_router)

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "flonchis-finance",
        "env": os.getenv("APP_ENV", "dev"),
        "version": os.getenv("APP_VERSION", "dev"),
    }


@app.get("/health")
def health_alias():
    """Alias para el healthcheck/smoke del pipeline (mismo payload)."""
    return health()

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
