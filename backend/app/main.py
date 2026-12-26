from fastapi import FastAPI

from .intent import router as intent_router
from .projects import router as project_router

app = FastAPI(
    title="IntentLoop API",
    description="Backend for the IntentLoop AI workspace.",
    version="0.1.0",
)


app.include_router(intent_router)
app.include_router(project_router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "intentloop",
    }
