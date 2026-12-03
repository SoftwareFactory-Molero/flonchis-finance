"""Constantes del proyecto: categorías, etc."""

# Categorías fijas (RF)
CATEGORIES = [
    "Salario/Nómina", "Freelance", "Intereses", "Dividendos", "Devoluciones",
    "Supermercado", "Restauración", "Delivery", "Cafeterías",
    "Gasolina/Combustible", "Transporte público", "Taxi/VTC", "Parking", "Peajes",
    "Alquiler/Hipoteca", "Electricidad", "Gas", "Agua", "Internet", "Teléfono",
    "Seguros hogar", "Mantenimiento",
    "Farmacia", "Médicos/Dentistas", "Óptica", "Gimnasio", "Seguros salud",
    "Cine/Teatro", "Streaming", "Videojuegos", "Deportes",
    "Viajes/Alojamiento", "Vuelos", "Restaurantes especiales",
    "Ropa/Zapatos", "Electrónica", "Libros", "Regalos", "Decoración",
    "Suscripciones", "Profesionales", "Educación/Cursos",
    "Comisiones bancarias", "Impuestos", "Inversiones", "Retiros ATM",
    "Transferencias (entrada)", "Transferencias (salida)", "No clasificado",
]

OLLAMA_URL = "http://host.docker.internal:11434"

SYSTEM_PROMPT = """Eres un categorizador financiero experto. Clasifica cada movimiento bancario
en EXACTAMENTE UNA de estas categorías. Responde solo con el nombre de la categoría.
"""
