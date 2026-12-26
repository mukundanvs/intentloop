from fastapi import FastAPI

app = FastAPI(
    title="IntentLoop API",
    description="Backend for the IntentLoop AI workspace.",
    version="0.1.0",
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "intentloop",
    }
