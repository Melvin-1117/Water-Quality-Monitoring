from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import settings
from app.db.database import Base, SessionLocal, engine
from app.services.ingestion import seed_nodes
from app.services.simulator import Simulator


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_nodes(db)

    simulator = Simulator()
    app.state.simulator = simulator
    if settings.sim_autostart:
        await simulator.start()

    try:
        yield
    finally:
        await simulator.stop()


app = FastAPI(
    title="RiverWatch API",
    description=(
        "Intelligent Real-Time River Pollution Monitoring backend: reading ingestion, "
        "rule-based decision engine, alert lifecycle, and a built-in simulator for demos."
    ),
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
