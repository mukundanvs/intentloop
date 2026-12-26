from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "intentloop",
    }


def test_unknown_endpoint_returns_404():
    response = client.get("/api/unknown")

    assert response.status_code == 404


def test_health_endpoint_in_openapi():
    response = client.get("/openapi.json")

    assert response.status_code == 200
    assert "/api/health" in response.json()["paths"]
